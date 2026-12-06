from __future__ import annotations

import random

import pytest
from fastapi.testclient import TestClient

from app.data.board import BOARD_SIZE, BOARD_TILES
from app.data.cards import SPECIAL_CARDS, get_card_pool, get_event_pool
from app.engine.game_engine import (
    EVICT_PAY_COST,
    FREE_PARKING_INDEX,
    JAIL_INDEX,
    MEGA_OKUPA_FINE,
    GameEngine,
    GameRuleError,
)
from app.main import app
from app.models import (
    GameState,
    Player,
    PropertyOwnership,
    RoomSettings,
    SpecialCardInstance,
)


def _make_engine(
    chaos_mode: bool = False,
    free_parking_pot: bool = True,
    auctions_enabled: bool = True,
) -> tuple[GameEngine, Player, Player]:
    p1 = Player(id="p1", name="Ana", token="llama")
    p2 = Player(id="p2", name="Beto", token="diablo")
    settings = RoomSettings(
        chaos_mode=chaos_mode,
        free_parking_pot=free_parking_pot,
        auctions_enabled=auctions_enabled,
    )
    state = GameState(
        room_code="TEST1",
        host_id="p1",
        settings=settings,
        players=[p1, p2],
    )
    eng = GameEngine(state, rng=random.Random(42))
    eng.start_game("p1")
    # Fijar orden determinista p1 -> p2 para las pruebas
    eng.state.turn_order = ["p1", "p2"]
    eng.state.current_turn_index = 0
    return eng, p1, p2


def _make_card(card_id: str, chaos: bool = False) -> SpecialCardInstance:
    pool = get_card_pool(chaos)
    meta = pool[card_id]
    return SpecialCardInstance(
        uid=f"uid-{card_id}",
        card_id=card_id,
        name=meta["name"],
        description=meta["description"],
        counterweight=meta["counterweight"],
        rarity=meta["rarity"],
        timing=meta["timing"],
        requires_target_player=meta["requires_target_player"],
        requires_target_tile=meta["requires_target_tile"],
        requires_own_tile=meta["requires_own_tile"],
    )


def test_board_has_44_tiles_and_4_hitos() -> None:
    assert len(BOARD_TILES) == 44 == BOARD_SIZE
    hitos = [t for t in BOARD_TILES if t.type == "special_hito"]
    assert len(hitos) == 4
    assert {h.hito_id for h in hitos} == {
        "estadio_lobo",
        "ingenio_ledesma",
        "ingenio_esperanza",
        "feria_perico",
    }
    assert BOARD_TILES[0].type == "corner_go"
    assert BOARD_TILES[11].type == "corner_jail"
    assert BOARD_TILES[22].type == "corner_free_parking"
    assert BOARD_TILES[33].type == "corner_go_to_jail"


def test_buy_and_rent_flow() -> None:
    eng, p1, p2 = _make_engine()
    # p1 cae en Gorriti (casilla 3, precio 700, alquiler 50)
    eng.roll_dice("p1", forced_dice=(1, 2))
    assert p1.position == 3
    assert eng.state.turn_phase == "awaiting_buy_decision"

    eng.buy_property("p1")
    assert eng.state.ownerships[3].owner_id == "p1"
    assert p1.cash == 15000 - 700
    eng.end_turn("p1")

    # Turno de p2: cae en casilla 3 y paga $50
    eng.roll_dice("p2", forced_dice=(1, 2))
    assert p2.position == 3
    assert p2.cash == 15000 - 50
    assert p1.cash == 15000 - 700 + 50
    assert eng.state.last_rent_payment is not None
    assert eng.state.last_rent_payment.payer_id == "p2"
    assert eng.state.last_rent_payment.receiver_id == "p1"
    assert eng.state.last_rent_payment.tile_index == 3
    assert eng.state.last_rent_payment.amount == 50


def test_free_parking_pot_collects_taxes_and_pays_winner() -> None:
    eng, p1, _ = _make_engine(free_parking_pot=True)
    initial_pot = eng.state.pozo_comunitario
    assert initial_pot == 500

    # p1 cae en Rentas Provinciales (casilla 4, impuesto $1000)
    eng.roll_dice("p1", forced_dice=(2, 2))  # dobles: 4
    assert eng.state.pozo_comunitario == initial_pot + 1000
    assert p1.cash == 15000 - 1000
    eng.end_turn("p1")  # dobles -> turno extra p1

    # Desde casilla 4 hasta 22 (Peña/Pozo) = 18 -> movemos a 16 y luego 6
    p1.position = 16
    eng.roll_dice("p1", forced_dice=(2, 4))
    assert p1.position == FREE_PARKING_INDEX
    assert p1.cash == 15000 - 1000 + initial_pot + 1000
    assert eng.state.pozo_comunitario == 500


def test_auction_flow_when_declined() -> None:
    eng, p1, p2 = _make_engine(auctions_enabled=True)
    eng.roll_dice("p1", forced_dice=(1, 2))  # casilla 3
    eng.decline_property("p1")
    assert eng.state.turn_phase == "auction"
    assert eng.state.auction is not None

    eng.place_bid("p2", 300)
    eng.place_bid("p1", 400)
    eng.pass_auction("p2")

    assert eng.state.turn_phase == "awaiting_end_turn"
    assert eng.state.ownerships[3].owner_id == "p1"
    assert p1.cash == 15000 - 400


def test_okupa_card_blocks_rent_and_eviction_jails_squatter() -> None:
    eng, p1, p2 = _make_engine()
    # p1 dueño de Purmamarca (casilla 41, base rent 360)
    eng.state.ownerships[41] = PropertyOwnership(owner_id="p1")
    p2.hand.append(_make_card("okupa"))

    # Pasar turno a p2
    p1.position = 1
    eng.roll_dice("p1", forced_dice=(1, 2))  # cae en 4 (impuesto)
    eng.end_turn("p1")

    p2.position = 35
    eng.roll_dice("p2", forced_dice=(2, 4))  # cae en 41
    assert eng.state.turn_phase == "awaiting_rent_decision"
    assert eng.state.pending_rent is not None
    assert eng.state.pending_rent.can_okupa is True

    p1_before = p1.cash
    p2_before = p2.cash
    eng.play_card("p2", "uid-okupa")

    # Dueño paga 50% (180), okupa queda atrincherado 2 turnos y casilla ocupada
    assert p1.cash == p1_before - 180
    assert p2.cash == p2_before + 180
    assert p2.okupa_turns == 2
    assert p2.okupa_tile == 41
    assert 41 in eng.state.okupa_occupations

    # p2 termina turno; ahora p1 desaloja pagando $300
    eng.end_turn("p2")
    eng.evict_okupa("p1", 41, method="pay")
    assert 41 not in eng.state.okupa_occupations
    assert p2.okupa_tile is None
    assert p2.in_jail is True
    assert p2.position == JAIL_INDEX
    assert p1.cash == (p1_before - 180) - EVICT_PAY_COST


def test_amparo_counters_okupa_and_forces_rent_decision() -> None:
    eng, p1, p2 = _make_engine()
    eng.state.ownerships[3] = PropertyOwnership(owner_id="p1")
    p1.hand.append(_make_card("amparo"))
    p2.hand.append(_make_card("okupa"))

    eng.roll_dice("p1", forced_dice=(1, 4))  # casilla 5
    eng.decline_property("p1")
    eng.pass_auction("p1")
    eng.pass_auction("p2")
    eng.end_turn("p1")

    eng.roll_dice("p2", forced_dice=(1, 2))  # cae en casilla 3 de p1
    assert eng.state.turn_phase == "awaiting_rent_decision"
    eng.play_card("p2", "uid-okupa")
    assert eng.state.turn_phase == "awaiting_counter_reaction"

    eng.resolve_reaction("p1", "counter")
    assert eng.state.turn_phase == "awaiting_rent_decision"
    assert len(p1.hand) == 0
    assert 3 not in eng.state.okupa_occupations

    eng.pay_rent("p2")
    assert p2.cash == 15000 - 50
    assert eng.state.last_rent_payment is not None
    assert eng.state.last_rent_payment.payer_id == "p2"
    assert eng.state.last_rent_payment.receiver_id == "p1"
    assert eng.state.last_rent_payment.amount == 50


def test_hitos_estadio_ingenios_and_feria_perico() -> None:
    eng, p1, p2 = _make_engine()
    # p1 tiene Estadio del Lobo (7) y ambos Ingenios (17 y 28)
    eng.state.ownerships[7] = PropertyOwnership(owner_id="p1")
    eng.state.ownerships[17] = PropertyOwnership(owner_id="p1")
    eng.state.ownerships[28] = PropertyOwnership(owner_id="p1")
    # p2 tiene Feria de Perico (39) y p1 tiene 3 propiedades => alquiler 3*120 = 360
    eng.state.ownerships[39] = PropertyOwnership(owner_id="p2")

    # p1 saca dobles -> pasiva Estadio del Lobo (+$150), pasa Salida -> 2000 + 2*(350*2) = +3400
    p1.position = 42
    p1_start = p1.cash
    eng.roll_dice("p1", forced_dice=(2, 2))  # llega a 2 (Peña & Chiste)
    # Sacamos al azar un chiste; al menos verificamos que p1 ganó la pasiva + Salida + Ingenios
    assert p1.cash >= p1_start + 150 + 2000 + 1400 - 400  # margen si salió chiste de pago

    # Verificar cálculo de Feria de Perico (3 propiedades de p1 -> 3*120 = 360)
    rent_feria = eng._calculate_rent(BOARD_TILES[39], p2, p1, dice_sum=7, is_doubles=False)
    assert rent_feria == 360

    # Verificar alquiler doble en Estadio del Lobo con dobles (suma 8 * 150 * 2 = 2400)
    rent_lobo = eng._calculate_rent(BOARD_TILES[7], p1, p2, dice_sum=8, is_doubles=True)
    assert rent_lobo == 2400


def test_chaos_mode_unlocks_super_cards_and_events_and_mega_okupa() -> None:
    normal_pool = get_card_pool(chaos_mode=False)
    chaos_pool = get_card_pool(chaos_mode=True)
    assert "mega_okupa" not in normal_pool
    assert "mega_okupa" in chaos_pool
    assert len(get_event_pool(True)) > len(get_event_pool(False))

    eng, p1, p2 = _make_engine(chaos_mode=True)
    eng.state.ownerships[43] = PropertyOwnership(owner_id="p1")
    p2.hand.append(_make_card("mega_okupa", chaos=True))

    eng.roll_dice("p1", forced_dice=(1, 4))
    eng.decline_property("p1")
    eng.pass_auction("p1")
    eng.pass_auction("p2")
    eng.end_turn("p1")

    p2.position = 37
    eng.roll_dice("p2", forced_dice=(2, 4))  # cae en 43 (alquiler 450)
    eng.play_card("p2", "uid-mega_okupa")
    assert p2.okupa_turns == 3
    eng.end_turn("p2")

    p1_before_evict = p1.cash
    p2_before_evict = p2.cash
    eng.evict_okupa("p1", 43, method="pay")
    assert p2.in_jail is True
    assert p2.cash == p2_before_evict - MEGA_OKUPA_FINE
    assert p1.cash == p1_before_evict - EVICT_PAY_COST + MEGA_OKUPA_FINE


def test_http_and_websocket_room_lifecycle() -> None:
    client = TestClient(app)
    res_create = client.post(
        "/api/rooms",
        json={
            "player_name": "HostJujuy",
            "token": "llama",
            "settings": {
                "free_parking_pot": True,
                "auctions_enabled": True,
                "chaos_mode": True,
            },
        },
    )
    assert res_create.status_code == 200
    data1 = res_create.json()
    code = data1["room_code"]

    res_info = client.get(f"/api/rooms/{code}")
    assert res_info.status_code == 200
    assert res_info.json()["settings"]["chaos_mode"] is True

    res_join = client.post(
        f"/api/rooms/{code}/join",
        json={"player_name": "Invitado", "token": "diablo"},
    )
    assert res_join.status_code == 200
    data2 = res_join.json()

    with (
        client.websocket_connect(
            f"/ws/{code}?player_id={data1['player_id']}&token={data1['session_token']}"
        ) as ws1,
        client.websocket_connect(
            f"/ws/{code}?player_id={data2['player_id']}&token={data2['session_token']}"
        ) as ws2,
    ):
        msg1 = ws1.receive_json()
        assert msg1["type"] == "state"
        assert len(msg1["state"]["players"]) == 2
        ws1.send_json({"action": "start_game"})
        started = ws1.receive_json()
        # Puede llegar primero el broadcast de conexión de ws2 y luego el start
        while not started["state"]["started"]:
            started = ws1.receive_json()
        assert started["state"]["turn_phase"] == "awaiting_roll"
        assert ws2.receive_json()["type"] == "state"


def test_propose_and_respond_trade_and_validations() -> None:
    eng, p1, p2 = _make_engine()
    eng.state.ownerships[1] = PropertyOwnership(owner_id="p1")
    eng.state.ownerships[3] = PropertyOwnership(owner_id="p1", houses=1)
    eng.state.ownerships[6] = PropertyOwnership(owner_id="p2")

    # Rechazar intercambio si la propiedad pertenece a un grupo con casas
    with pytest.raises(GameRuleError):
        eng.propose_trade("p1", "p2", offer_tiles=[1], request_tiles=[6])

    # Limpiar casa y proponer intercambio válido: p1 da casilla 1 + $200 por casilla 6
    eng.state.ownerships[3].houses = 0
    trade = eng.propose_trade(
        "p1", "p2", offer_cash=200, offer_tiles=[1], request_tiles=[6]
    )
    assert eng.state.pending_trade is not None
    assert trade.from_player_id == "p1"

    # Rechazo limpia el trade sin transferir nada
    eng.respond_trade("p2", accept=False)
    assert eng.state.pending_trade is None
    assert eng.state.ownerships[1].owner_id == "p1"

    # Nuevo intercambio aceptado
    eng.propose_trade("p1", "p2", offer_cash=300, offer_tiles=[1], request_tiles=[6])
    eng.respond_trade("p2", accept=True)
    assert eng.state.pending_trade is None
    assert eng.state.ownerships[1].owner_id == "p2"
    assert eng.state.ownerships[6].owner_id == "p1"
    assert p1.cash == 15000 - 300
    assert p2.cash == 15000 + 300


def test_last_card_reveal_and_privacy_masking() -> None:
    eng, p1, p2 = _make_engine()
    # p1 cae en casilla 10 (Carta Rota)
    p1.position = 4
    eng.roll_dice("p1", forced_dice=(2, 4))
    assert eng.state.last_card_reveal is not None
    assert eng.state.last_card_reveal.kind == "special_card"

    for_p1 = eng.serialize_for_player("p1")
    for_p2 = eng.serialize_for_player("p2")
    assert for_p1["last_card_reveal"]["card_id"] != "hidden"
    assert for_p2["last_card_reveal"]["card_id"] == "hidden"
    assert for_p2["last_card_reveal"]["title"] == "Carta Especial Secreta"
