from __future__ import annotations

import random
import time
import uuid
from typing import Any

from app.data.board import BOARD_SIZE, BOARD_TILES, COLOR_GROUPS
from app.data.cards import get_card_pool, get_event_pool, load_jokes
from app.models import (
    ActiveGlobalEvent,
    AuctionState,
    CardReveal,
    ChatMessage,
    GameState,
    LogEntry,
    LogKind,
    OkupaStatus,
    PendingReaction,
    PendingRentDecision,
    Player,
    PropertyOwnership,
    RentPaymentNotice,
    RoomSettings,
    SpecialCardInstance,
    Tile,
    TradeOffer,
)

GO_INDEX = 0
JAIL_INDEX = 11
FREE_PARKING_INDEX = 22
GO_TO_JAIL_INDEX = 33

GO_SALARY = 2000
JAIL_BAIL = 500
EVICT_PAY_COST = 300
EVICT_ROLL_TARGET = 8
MEGA_OKUPA_FINE = 600
MAX_HAND_SIZE = 2
REACTION_TIMEOUT_SEC = 8.0
INITIAL_POT = 500


class GameRuleError(ValueError):
    """Error de regla o acción inválida en JujuyPoly."""


class GameEngine:
    def __init__(self, state: GameState, rng: random.Random | None = None) -> None:
        self.state = state
        self.rng = rng or random.Random()
        self.jokes = load_jokes()

    # ── Helpers generales ──────────────────────────────────────────────

    def _tile(self, index: int) -> Tile:
        return BOARD_TILES[index % BOARD_SIZE]

    def _player(self, player_id: str) -> Player:
        for p in self.state.players:
            if p.id == player_id:
                return p
        raise GameRuleError("Jugador no encontrado.")

    def _active_players(self) -> list[Player]:
        return [p for p in self.state.players if not p.bankrupt]

    def current_player(self) -> Player:
        if not self.state.turn_order:
            raise GameRuleError("La partida aún no comenzó.")
        pid = self.state.turn_order[self.state.current_turn_index]
        return self._player(pid)

    def _assert_turn(self, player_id: str) -> Player:
        if not self.state.started:
            raise GameRuleError("La partida todavía no inició.")
        if self.state.turn_phase == "game_over":
            raise GameRuleError("La partida ya terminó.")
        cp = self.current_player()
        if cp.id != player_id:
            raise GameRuleError("No es tu turno.")
        return cp

    def _log(self, text: str, kind: LogKind = "info") -> None:
        entry = LogEntry(
            id=uuid.uuid4().hex[:10],
            timestamp=time.time(),
            text=text,
            kind=kind,
        )
        self.state.logs.append(entry)
        if len(self.state.logs) > 80:
            self.state.logs = self.state.logs[-80:]

    def _add_to_pot(self, amount: int) -> None:
        if amount > 0 and self.state.settings.free_parking_pot:
            self.state.pozo_comunitario += amount

    def _charge_to_bank_or_pot(self, player: Player, amount: int, reason: str) -> None:
        if amount <= 0:
            return
        paid = min(player.cash, amount) if player.cash > 0 else 0
        player.cash -= amount
        self._add_to_pot(paid)
        if player.cash < 0:
            self._handle_insolvency(player, creditor_id=None, reason=reason)

    def _transfer_cash(
        self, payer: Player, receiver: Player, amount: int, reason: str
    ) -> int:
        if amount <= 0:
            return 0
        if payer.cash >= amount:
            payer.cash -= amount
            receiver.cash += amount
            return amount
        # Pago parcial y posible bancarrota
        available = max(0, payer.cash)
        payer.cash -= amount
        receiver.cash += available
        self._handle_insolvency(payer, creditor_id=receiver.id, reason=reason)
        return available

    def _handle_insolvency(
        self, player: Player, creditor_id: str | None, reason: str
    ) -> None:
        if player.cash >= 0 or player.bankrupt:
            return
        # Intentar liquidar casas e hipotecar automáticamente si el saldo es negativo
        # Primero vendemos casas al 50%
        owned_tiles = [
            idx
            for idx, own in self.state.ownerships.items()
            if own.owner_id == player.id
        ]
        for idx in owned_tiles:
            own = self.state.ownerships[idx]
            tile = self._tile(idx)
            while own.houses > 0 and player.cash < 0:
                own.houses -= 1
                refund = tile.house_cost // 2
                player.cash += refund
                if creditor_id:
                    self._player(creditor_id).cash += min(refund, max(0, -player.cash + refund))
                self._log(
                    f"{player.name} vendió una construcción en {tile.name} por ${refund} para cubrir deuda.",
                    "danger",
                )
        # Luego hipotecamos propiedades libres de casas
        for idx in owned_tiles:
            if player.cash >= 0:
                break
            own = self.state.ownerships[idx]
            if not own.mortgaged and own.houses == 0:
                tile = self._tile(idx)
                val = tile.price // 2
                shortfall = -player.cash
                own.mortgaged = True
                player.cash += val
                if creditor_id:
                    self._player(creditor_id).cash += min(val, shortfall)
                self._log(
                    f"{player.name} hipotecó automáticamente {tile.name} por ${val}.",
                    "danger",
                )

        if player.cash >= 0:
            return

        # Bancarrota definitiva
        player.bankrupt = True
        player.cash = 0
        if player.okupa_tile is not None:
            self.state.okupa_occupations.pop(player.okupa_tile, None)
            player.okupa_tile = None
            player.okupa_turns = 0

        for idx in list(self.state.ownerships.keys()):
            own = self.state.ownerships[idx]
            if own.owner_id == player.id:
                self.state.okupa_occupations.pop(idx, None)
                if creditor_id:
                    own.owner_id = creditor_id
                    own.houses = 0
                else:
                    del self.state.ownerships[idx]

        self._log(f"💀 {player.name} quedó en BANCARROTA ({reason}).", "danger")
        self._check_victory()

    def _check_victory(self) -> None:
        active = self._active_players()
        if len(active) <= 1 and self.state.started:
            self.state.turn_phase = "game_over"
            self.state.winner_id = active[0].id if active else None
            if active:
                self._log(
                    f"🏆 ¡{active[0].name} ganó JujuyPoly y es dueño de la provincia!",
                    "event",
                )

    def _player_net_worth(self, player: Player) -> int:
        worth = max(0, player.cash)
        for idx, own in self.state.ownerships.items():
            if own.owner_id == player.id:
                tile = self._tile(idx)
                worth += tile.price // 2 if own.mortgaged else tile.price
                worth += own.houses * tile.house_cost
        return worth

    def _owns_full_group(self, player_id: str, group: str) -> bool:
        indices = COLOR_GROUPS.get(group, [])
        if not indices:
            return False
        for idx in indices:
            own = self.state.ownerships.get(idx)
            if not own or own.owner_id != player_id or own.mortgaged:
                return False
        return True

    def _count_owned_type(self, player_id: str, tile_type: str) -> int:
        count = 0
        for idx, own in self.state.ownerships.items():
            if own.owner_id == player_id and not own.mortgaged:
                if self._tile(idx).type == tile_type:
                    count += 1
        return count

    def _count_total_properties(self, player_id: str) -> int:
        return sum(
            1 for own in self.state.ownerships.values() if own.owner_id == player_id
        )

    def _has_both_ingenios(self, player_id: str) -> bool:
        own_17 = self.state.ownerships.get(17)
        own_28 = self.state.ownerships.get(28)
        return bool(
            own_17
            and own_28
            and own_17.owner_id == player_id
            and own_28.owner_id == player_id
            and not own_17.mortgaged
            and not own_28.mortgaged
        )

    def _price_multiplier(self) -> float:
        if (
            self.state.active_global_event
            and self.state.active_global_event.event_id == "inflacion"
        ):
            return 1.30
        return 1.0

    def _effective_price(self, base_price: int) -> int:
        return int(round(base_price * self._price_multiplier()))

    def _calculate_rent(
        self, tile: Tile, owner: Player, payer: Player, dice_sum: int, is_doubles: bool
    ) -> int:
        own = self.state.ownerships[tile.index]
        if own.mortgaged:
            return 0
        if tile.index in self.state.okupa_occupations:
            return 0

        event_id = (
            self.state.active_global_event.event_id
            if self.state.active_global_event
            else None
        )
        if event_id == "paro_general" and (
            tile.type == "station"
            or tile.hito_id in ("ingenio_ledesma", "ingenio_esperanza")
        ):
            return 0

        rent = 0
        if tile.type == "property":
            if own.houses == 0:
                rent = tile.rent_levels[0]
                if self._owns_full_group(owner.id, tile.group):
                    rent *= 2
            else:
                lvl = min(own.houses, len(tile.rent_levels) - 1)
                rent = tile.rent_levels[lvl]
        elif tile.type == "station":
            cnt = max(1, self._count_owned_type(owner.id, "station"))
            rent = 250 * (2 ** (cnt - 1))
        elif tile.type == "utility":
            cnt = max(1, self._count_owned_type(owner.id, "utility"))
            factor = 140 if cnt >= 2 else 60
            rent = dice_sum * factor
        elif tile.type == "special_hito":
            if tile.hito_id == "estadio_lobo":
                rent = max(300, dice_sum * 150)
                if is_doubles:
                    rent *= 2
            elif tile.hito_id in ("ingenio_ledesma", "ingenio_esperanza"):
                rent = tile.base_rent * (2 if self._has_both_ingenios(owner.id) else 1)
            elif tile.hito_id == "feria_perico":
                prop_count = self._count_total_properties(payer.id)
                rent = max(200, 120 * prop_count)

        # Modificadores de carta o evento
        if owner.double_rent_rounds > 0:
            rent *= 2
        if event_id == "carnaval_humahuaca":
            rent = max(10, int(round(rent * 0.5)))
        elif event_id == "inflacion":
            rent = int(round(rent * 1.25))

        return rent

    # ── Cartas Especiales & Anti-Snowball ──────────────────────────────

    def _draw_special_card_for(
        self, player: Player, force: bool = False
    ) -> SpecialCardInstance | None:
        if len(player.hand) >= MAX_HAND_SIZE and not force:
            self._log(
                f"{player.name} ya tiene {MAX_HAND_SIZE} cartas especiales en mano y descartó la nueva.",
                "card",
            )
            return None

        pool = get_card_pool(self.state.settings.chaos_mode)
        active = self._active_players()
        avg_worth = (
            sum(self._player_net_worth(p) for p in active) / len(active)
            if active
            else 15000
        )
        my_worth = self._player_net_worth(player)
        is_leader = len(active) >= 2 and my_worth > avg_worth * 1.25
        is_underdog = len(active) >= 2 and my_worth < avg_worth * 0.85

        candidates: list[str] = []
        weights: list[float] = []
        for cid, meta in pool.items():
            rarity = meta["rarity"]
            if is_leader and rarity in ("mythic", "chaos"):
                continue
            w = float(meta.get("weight", 2))
            if is_underdog and rarity in ("epic", "mythic", "chaos"):
                w *= 1.8
            candidates.append(cid)
            weights.append(w)

        if not candidates:
            candidates = list(pool.keys())
            weights = [1.0] * len(candidates)

        chosen_id = self.rng.choices(candidates, weights=weights, k=1)[0]
        meta = pool[chosen_id]
        inst = SpecialCardInstance(
            uid=uuid.uuid4().hex[:8],
            card_id=chosen_id,
            name=meta["name"],
            description=meta["description"],
            counterweight=meta["counterweight"],
            rarity=meta["rarity"],
            timing=meta["timing"],
            requires_target_player=meta["requires_target_player"],
            requires_target_tile=meta["requires_target_tile"],
            requires_own_tile=meta["requires_own_tile"],
        )
        if len(player.hand) >= MAX_HAND_SIZE:
            player.hand.pop(0)
        player.hand.append(inst)
        self.state.last_card_reveal = CardReveal(
            id=uuid.uuid4().hex[:10],
            kind="special_card",
            card_id=inst.card_id,
            title=inst.name,
            subtitle="Carta Especial",
            description=inst.description,
            counterweight=inst.counterweight,
            rarity=inst.rarity,
            player_id=player.id,
        )
        self._log(
            f"🃏 {player.name} obtuvo una Carta Especial: [{inst.name}].",
            "card",
        )
        return inst

    # ── Eventos Globales ───────────────────────────────────────────────

    def trigger_global_event(
        self, event_id: str | None = None, actor: Player | None = None
    ) -> dict[str, Any]:
        pool = get_event_pool(self.state.settings.chaos_mode)
        if event_id:
            chosen = next((e for e in pool if e["event_id"] == event_id), pool[0])
        else:
            chosen = self.rng.choice(pool)

        eid = chosen["event_id"]
        self.state.last_card_reveal = CardReveal(
            id=uuid.uuid4().hex[:10],
            kind="global_event",
            card_id=eid,
            title=chosen["name"],
            subtitle="Evento Global",
            description=chosen["description"],
            rarity="chaos" if chosen["is_chaos"] else "epic",
            player_id=actor.id if actor else None,
        )
        self._log(
            f"⚡ EVENTO GLOBAL: {chosen['name']} — {chosen['description']}",
            "event",
        )

        if chosen["rounds"] > 0:
            self.state.active_global_event = ActiveGlobalEvent(
                event_id=eid,
                name=chosen["name"],
                description=chosen["description"],
                rounds_remaining=chosen["rounds"],
                is_chaos=chosen["is_chaos"],
            )
            return chosen

        # Eventos instantáneos
        if eid == "viento_norte_global":
            for p in self._active_players():
                if p.in_jail or p.okupa_tile is not None:
                    continue
                p.position = (p.position - 2) % BOARD_SIZE
            self._log("💨 Todos retrocedieron 2 casillas por el Viento Norte.", "event")
        elif eid == "clasico_lobo":
            lobo_own = self.state.ownerships.get(7)
            lobo_owner = (
                self._player(lobo_own.owner_id)
                if lobo_own and not lobo_own.mortgaged
                else None
            )
            for p in self._active_players():
                if lobo_owner and p.id == lobo_owner.id:
                    continue
                if lobo_owner:
                    self._transfer_cash(p, lobo_owner, 150, "Entrada Clásico del Lobo")
                else:
                    self._charge_to_bank_or_pot(p, 150, "Entrada Clásico del Lobo")
        elif eid == "dia_pachamama":
            for p in self._active_players():
                p.cash += 400
        elif eid == "bajada_diablos":
            active = self._active_players()
            if len(active) >= 2:
                extracted: list[SpecialCardInstance | None] = []
                for p in active:
                    extracted.append(p.hand.pop(0) if p.hand else None)
                for idx, p in enumerate(active):
                    prev_card = extracted[(idx - 1) % len(active)]
                    if prev_card:
                        if len(p.hand) >= MAX_HAND_SIZE:
                            p.hand.pop(0)
                        p.hand.append(prev_card)
        elif eid == "lluvia_de_empanadas":
            for p in self._active_players():
                self._draw_special_card_for(p, force=False)

        return chosen

    # ── Lobby y Configuración ──────────────────────────────────────────

    def update_settings(self, player_id: str, settings: RoomSettings) -> None:
        if self.state.started:
            raise GameRuleError("No se pueden cambiar las reglas con la partida iniciada.")
        if player_id != self.state.host_id:
            raise GameRuleError("Solo el anfitrión puede cambiar las reglas de la sala.")
        self.state.settings = settings
        self._log("⚙️ El anfitrión actualizó las reglas de casa de la sala.", "info")

    def start_game(self, player_id: str) -> None:
        if self.state.started:
            raise GameRuleError("La partida ya está en curso.")
        if player_id != self.state.host_id:
            raise GameRuleError("Solo el anfitrión puede iniciar la partida.")
        if len(self.state.players) < 2:
            raise GameRuleError("Se necesitan al menos 2 jugadores para empezar.")

        for p in self.state.players:
            p.cash = self.state.settings.starting_cash
            p.position = 0
            p.hand = []

        order = [p.id for p in self.state.players]
        self.rng.shuffle(order)
        self.state.turn_order = order
        self.state.current_turn_index = 0
        self.state.started = True
        self.state.turn_phase = "awaiting_roll"
        self.state.pozo_comunitario = INITIAL_POT if self.state.settings.free_parking_pot else 0

        first = self.current_player()
        self._log(f"🎲 ¡Comienza JujuyPoly! Primer turno: {first.name}.", "event")

    # ── Tirada de dados y movimiento ───────────────────────────────────

    def roll_dice(
        self, player_id: str, forced_dice: tuple[int, int] | None = None
    ) -> dict[str, Any]:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase != "awaiting_roll":
            raise GameRuleError("No podés tirar los dados en esta fase del turno.")

        # Si el jugador está atrincherado como Okupa
        if cp.okupa_turns > 0 and cp.okupa_tile is not None:
            cp.okupa_turns -= 1
            occ = self.state.okupa_occupations.get(cp.okupa_tile)
            if occ:
                occ.turns_remaining = cp.okupa_turns
            tile_name = self._tile(cp.okupa_tile).name
            if cp.okupa_turns == 0:
                self.state.okupa_occupations.pop(cp.okupa_tile, None)
                cp.okupa_tile = None
                self._log(
                    f"🏚️ {cp.name} terminó su ocupación en {tile_name}. ¡En el próximo turno vuelve a moverse!",
                    "okupa",
                )
            else:
                self._log(
                    f"🏚️ {cp.name} sigue atrincherado en {tile_name} ({cp.okupa_turns} turno/s restante/s).",
                    "okupa",
                )
            self.state.rolled_this_turn = True
            self.state.turn_phase = "awaiting_end_turn"
            return {"okupa_stayed": True}

        d1, d2 = forced_dice if forced_dice else (self.rng.randint(1, 6), self.rng.randint(1, 6))
        dice_sum = d1 + d2
        is_doubles = d1 == d2
        self.state.last_dice = [d1, d2]
        self.state.rolled_this_turn = True

        self._log(
            f"🎲 {cp.name} sacó {d1} + {d2} = {dice_sum}{' (¡DOBLES!)' if is_doubles else ''}.",
            "info",
        )

        # Pasiva Estadio 23 de Agosto "El Lobo" (casilla 7): cualquier doble paga $150 al dueño
        if is_doubles:
            lobo_own = self.state.ownerships.get(7)
            if lobo_own and not lobo_own.mortgaged and 7 not in self.state.okupa_occupations:
                lobo_owner = self._player(lobo_own.owner_id)
                if not lobo_owner.bankrupt:
                    lobo_owner.cash += 150
                    self._log(
                        f"🏟️ Día de Partido en El Lobo: {lobo_owner.name} cobra $150 del banco por dobles.",
                        "info",
                    )

        # Manejo de Comisaría 1ª
        if cp.in_jail:
            if is_doubles:
                cp.in_jail = False
                cp.jail_turns = 0
                self.state.doubles_streak = 0
                self._log(
                    f"🔓 {cp.name} sacó dobles y salió libre de Comisaría 1ª.",
                    "info",
                )
            else:
                cp.jail_turns += 1
                if cp.jail_turns >= 3:
                    cp.in_jail = False
                    cp.jail_turns = 0
                    self._charge_to_bank_or_pot(cp, JAIL_BAIL, "Fianza obligatoria Comisaría 1ª")
                    if cp.bankrupt:
                        self._advance_after_bankruptcy()
                        return {"dice": [d1, d2], "jail_forced_out": True}
                    self._log(
                        f"👮 {cp.name} cumplió 3 turnos, pagó ${JAIL_BAIL} de fianza y salió de Comisaría.",
                        "info",
                    )
                else:
                    self._log(
                        f"🔒 {cp.name} sigue en Comisaría 1ª (intento {cp.jail_turns}/3).",
                        "info",
                    )
                    self.state.turn_phase = "awaiting_end_turn"
                    return {"dice": [d1, d2], "stayed_in_jail": True}
        else:
            if is_doubles:
                self.state.doubles_streak += 1
                if self.state.doubles_streak >= 3:
                    self._send_to_jail(cp, "3 dobles seguidos")
                    self.state.turn_phase = "awaiting_end_turn"
                    return {"dice": [d1, d2], "three_doubles_jail": True}
            else:
                self.state.doubles_streak = 0

        # Tope por Corte Total RN9
        steps = dice_sum
        if (
            self.state.active_global_event
            and self.state.active_global_event.event_id == "corte_total_rn9"
            and steps > 6
        ):
            steps = 6
            self._log(
                "🚧 Corte Total en la RN9: el avance se redujo al máximo de 6 casillas.",
                "event",
            )

        self._move_player_steps(cp, steps, dice_sum=dice_sum, is_doubles=is_doubles)
        return {"dice": [d1, d2], "is_doubles": is_doubles, "position": cp.position}

    def pay_jail_bail(self, player_id: str) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase != "awaiting_roll":
            raise GameRuleError("Solo podés pagar fianza antes de tirar los dados.")
        if not cp.in_jail:
            raise GameRuleError("No estás en Comisaría 1ª.")
        if cp.cash < JAIL_BAIL:
            raise GameRuleError(f"Necesitás ${JAIL_BAIL} para pagar la fianza.")
        cp.cash -= JAIL_BAIL
        self._add_to_pot(JAIL_BAIL)
        cp.in_jail = False
        cp.jail_turns = 0
        self._log(f"🔓 {cp.name} pagó ${JAIL_BAIL} de fianza y quedó libre.", "info")

    def _send_to_jail(self, player: Player, reason: str) -> None:
        player.position = JAIL_INDEX
        player.in_jail = True
        player.jail_turns = 0
        self.state.doubles_streak = 0
        self._log(f"🚓 {player.name} fue enviado a Comisaría 1ª ({reason}).", "danger")

    def _on_pass_go(self, player: Player) -> None:
        event_id = (
            self.state.active_global_event.event_id
            if self.state.active_global_event
            else None
        )
        salary = GO_SALARY * (2 if event_id == "carnaval_humahuaca" else 1)
        player.cash += salary
        msg = f"💵 {player.name} pasó por Salida y cobró ${salary} de aguinaldo."

        # Dividendos de Ingenios (casillas 17 y 28)
        if event_id != "paro_general":
            div = 0
            both = self._has_both_ingenios(player.id)
            for idx in (17, 28):
                own = self.state.ownerships.get(idx)
                if own and own.owner_id == player.id and not own.mortgaged:
                    div += 350 * (2 if both else 1)
            if div > 0:
                player.cash += div
                msg += f" (+${div} de dividendo de zafra)."
        self._log(msg, "info")

    def _move_player_steps(
        self,
        player: Player,
        steps: int,
        dice_sum: int,
        is_doubles: bool,
        allow_corte_stop: bool = True,
    ) -> None:
        start = player.position
        stopped_by_corte = False

        if steps > 0:
            for s in range(1, steps + 1):
                pos = (start + s) % BOARD_SIZE
                if pos == GO_INDEX:
                    self._on_pass_go(player)
                if (
                    allow_corte_stop
                    and pos in self.state.blocked_tiles
                    and self.state.corte_immunity_players.get(player.id, 0) <= 0
                ):
                    player.position = pos
                    stopped_by_corte = True
                    self.state.corte_immunity_players[player.id] = 2
                    self._log(
                        f"🚧 ¡{player.name} frenó obligado en {self._tile(pos).name} por el Corte de Ruta RN9!",
                        "card",
                    )
                    break
            if not stopped_by_corte:
                player.position = (start + steps) % BOARD_SIZE

        self._resolve_landing(player, dice_sum=dice_sum, is_doubles=is_doubles)

    def _resolve_landing(
        self, player: Player, dice_sum: int, is_doubles: bool
    ) -> None:
        tile = self._tile(player.position)
        self._log(f"📍 {player.name} cayó en {tile.name}.", "info")

        if tile.type == "corner_go":
            # Ya cobró al pasar en _move_player_steps; si llegó por carta directa sin pasar:
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "corner_jail":
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "corner_free_parking":
            if self.state.settings.free_parking_pot and self.state.pozo_comunitario > 0:
                pot = self.state.pozo_comunitario
                player.cash += pot
                self.state.pozo_comunitario = INITIAL_POT
                self._log(
                    f"🎉 ¡{player.name} cayó en la Peña y se llevó el Pozo Comunitario de ${pot}!",
                    "event",
                )
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "corner_go_to_jail":
            self._send_to_jail(player, "Corte en la RN9")
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "tax":
            mult = (
                2
                if self.state.active_global_event
                and self.state.active_global_event.event_id == "paro_general"
                else 1
            )
            amount = tile.tax_amount * mult
            self._log(f"💸 {player.name} pagó ${amount} en {tile.name}.", "danger")
            self._charge_to_bank_or_pot(player, amount, tile.name)
            if player.bankrupt:
                self._advance_after_bankruptcy()
                return
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "joke_card":
            self._resolve_joke_card(player)
            return

        if tile.type == "special_card":
            self._draw_special_card_for(player)
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.type == "global_event":
            self.trigger_global_event(actor=player)
            if self.state.turn_phase != "game_over":
                self.state.turn_phase = "awaiting_end_turn"
            return

        # Casillas comprables: property, station, utility, special_hito
        own = self.state.ownerships.get(tile.index)
        if own is None:
            self.state.pending_buy_tile = tile.index
            self.state.turn_phase = "awaiting_buy_decision"
            return

        if own.owner_id == player.id:
            self._log(f"🏠 {player.name} está en su propia casilla ({tile.name}).", "info")
            self.state.turn_phase = "awaiting_end_turn"
            return

        owner = self._player(own.owner_id)
        if own.mortgaged:
            self._log(f"🏦 {tile.name} está hipotecada. No se cobra alquiler.", "info")
            self.state.turn_phase = "awaiting_end_turn"
            return

        if tile.index in self.state.okupa_occupations:
            self._log(
                f"🏚️ {tile.name} está tomada por un Okupa. No cobra alquiler a nadie.",
                "okupa",
            )
            self.state.turn_phase = "awaiting_end_turn"
            return

        if owner.skip_next_rent_income:
            owner.skip_next_rent_income = False
            self._log(
                f"⚖️ {owner.name} perdió este cobro de alquiler por su Expropiación previa.",
                "card",
            )
            self.state.turn_phase = "awaiting_end_turn"
            return

        rent = self._calculate_rent(tile, owner, player, dice_sum, is_doubles)
        if rent <= 0:
            self.state.turn_phase = "awaiting_end_turn"
            return

        can_okupa = any(c.card_id == "okupa" for c in player.hand)
        can_mega = any(c.card_id == "mega_okupa" for c in player.hand)
        can_amparo = any(c.card_id == "amparo" for c in player.hand)

        if can_okupa or can_mega or can_amparo:
            self.state.pending_rent = PendingRentDecision(
                payer_id=player.id,
                owner_id=owner.id,
                tile_index=tile.index,
                amount=rent,
                can_okupa=can_okupa,
                can_mega_okupa=can_mega,
                can_amparo=can_amparo,
            )
            self.state.turn_phase = "awaiting_rent_decision"
        else:
            paid = self._transfer_cash(player, owner, rent, f"Alquiler en {tile.name}")
            if paid > 0:
                self.state.last_rent_payment = RentPaymentNotice(
                    id=uuid.uuid4().hex[:10],
                    payer_id=player.id,
                    receiver_id=owner.id,
                    tile_index=tile.index,
                    amount=paid,
                    label=f"Alquiler en {tile.name}",
                )
            self._log(
                f"💰 {player.name} pagó ${rent} de alquiler a {owner.name} por {tile.name}.",
                "info",
            )
            if player.bankrupt:
                self._advance_after_bankruptcy()
            else:
                self.state.turn_phase = "awaiting_end_turn"

    def _resolve_joke_card(self, player: Player) -> None:
        if not self.jokes:
            self.state.turn_phase = "awaiting_end_turn"
            return
        joke = self.rng.choice(self.jokes)
        self.state.last_card_reveal = CardReveal(
            id=uuid.uuid4().hex[:10],
            kind="joke",
            card_id=str(joke.get("id", "")),
            title=joke["title"],
            subtitle="Peña & Chiste",
            description=joke["text"],
            rarity="normal",
            player_id=player.id,
        )
        self._log(f"😂 [{joke['title']}]: {joke['text']}", "joke")
        eff = joke.get("effect", "gain_cash")
        amount = int(joke.get("amount", 0))

        if eff == "gain_cash":
            player.cash += amount
        elif eff == "pay_pot":
            self._charge_to_bank_or_pot(player, amount, joke["title"])
        elif eff == "collect_from_all":
            for rival in self._active_players():
                if rival.id != player.id:
                    self._transfer_cash(rival, player, amount, joke["title"])
        elif eff == "pay_each_player":
            for rival in self._active_players():
                if rival.id != player.id:
                    self._transfer_cash(player, rival, amount, joke["title"])
        elif eff == "draw_special":
            self._draw_special_card_for(player)
        elif eff == "move_to":
            target_tile = int(joke.get("target_tile", FREE_PARKING_INDEX))
            steps = (target_tile - player.position) % BOARD_SIZE
            if steps > 0:
                self._move_player_steps(
                    player, steps, dice_sum=0, is_doubles=False, allow_corte_stop=False
                )
                return

        if player.bankrupt:
            self._advance_after_bankruptcy()
        elif self.state.turn_phase != "game_over":
            self.state.turn_phase = "awaiting_end_turn"

    # ── Compra y Subastas ──────────────────────────────────────────────

    def buy_property(self, player_id: str) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase != "awaiting_buy_decision" or self.state.pending_buy_tile is None:
            raise GameRuleError("No hay una propiedad pendiente de compra.")
        tile = self._tile(self.state.pending_buy_tile)
        price = self._effective_price(tile.price)
        if cp.cash < price:
            raise GameRuleError(f"No te alcanza la plata (cuesta ${price}). Podés declinar para subastar.")
        cp.cash -= price
        self.state.ownerships[tile.index] = PropertyOwnership(owner_id=cp.id)
        self.state.pending_buy_tile = None
        self.state.turn_phase = "awaiting_end_turn"
        self._log(f"🏷️ {cp.name} compró {tile.name} por ${price}.", "info")

    def decline_property(self, player_id: str) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase != "awaiting_buy_decision" or self.state.pending_buy_tile is None:
            raise GameRuleError("No hay una propiedad pendiente para declinar.")
        tile_idx = self.state.pending_buy_tile
        tile = self._tile(tile_idx)
        self.state.pending_buy_tile = None

        if not self.state.settings.auctions_enabled:
            self._log(f"🚪 {cp.name} decidió no comprar {tile.name}.", "info")
            self.state.turn_phase = "awaiting_end_turn"
            return

        bidders = [p.id for p in self._active_players() if p.cash >= 100]
        if not bidders:
            self._log(f"🔨 Nadie tiene saldo para subastar {tile.name}. Queda libre.", "auction")
            self.state.turn_phase = "awaiting_end_turn"
            return

        self.state.auction = AuctionState(
            tile_index=tile_idx,
            current_bid=0,
            highest_bidder_id=None,
            active_bidders=bidders,
            passed_players=[],
        )
        self.state.turn_phase = "auction"
        self._log(f"🔨 ¡Comienza SUBASTA por {tile.name} (valor base ${tile.price})!", "auction")

    def place_bid(self, player_id: str, amount: int) -> None:
        if self.state.turn_phase != "auction" or self.state.auction is None:
            raise GameRuleError("No hay una subasta activa.")
        auction = self.state.auction
        if player_id not in auction.active_bidders:
            raise GameRuleError("Ya pasaste o no participás de esta subasta.")
        player = self._player(player_id)
        min_bid = 100 if auction.highest_bidder_id is None else auction.current_bid + 50
        if amount < min_bid:
            raise GameRuleError(f"La puja mínima actual es ${min_bid}.")
        if player.cash < amount:
            raise GameRuleError("No tenés suficiente efectivo para esa puja.")

        auction.current_bid = amount
        auction.highest_bidder_id = player_id
        self._log(f"🔨 {player.name} ofertó ${amount}.", "auction")

        # Si solo queda 1 postor activo, gana automáticamente
        if len(auction.active_bidders) == 1:
            self._finalize_auction()

    def pass_auction(self, player_id: str) -> None:
        if self.state.turn_phase != "auction" or self.state.auction is None:
            raise GameRuleError("No hay una subasta activa.")
        auction = self.state.auction
        if player_id not in auction.active_bidders:
            raise GameRuleError("Ya pasaste en esta subasta.")
        player = self._player(player_id)
        auction.active_bidders.remove(player_id)
        auction.passed_players.append(player_id)
        self._log(f"✋ {player.name} se bajó de la subasta.", "auction")

        if auction.highest_bidder_id is not None and len(auction.active_bidders) == 1:
            self._finalize_auction()
        elif len(auction.active_bidders) == 0:
            self._finalize_auction()

    def _finalize_auction(self) -> None:
        auction = self.state.auction
        if auction is None:
            return
        tile = self._tile(auction.tile_index)
        if auction.highest_bidder_id is not None:
            winner = self._player(auction.highest_bidder_id)
            winner.cash -= auction.current_bid
            self.state.ownerships[tile.index] = PropertyOwnership(owner_id=winner.id)
            self._log(
                f"🔨 ¡Vendido! {winner.name} ganó {tile.name} en subasta por ${auction.current_bid}.",
                "auction",
            )
        else:
            self._log(f"🔨 Subasta desierta: {tile.name} queda libre.", "auction")
        self.state.auction = None
        self.state.turn_phase = "awaiting_end_turn"

    # ── Pago de alquiler, Okupa y Reacciones ───────────────────────────

    def pay_rent(self, player_id: str) -> None:
        if self.state.turn_phase != "awaiting_rent_decision" or self.state.pending_rent is None:
            raise GameRuleError("No hay un alquiler pendiente.")
        pr = self.state.pending_rent
        if pr.payer_id != player_id:
            raise GameRuleError("No sos el pagador de este alquiler.")
        payer = self._player(pr.payer_id)
        owner = self._player(pr.owner_id)
        tile = self._tile(pr.tile_index)

        self.state.pending_rent = None
        paid = self._transfer_cash(payer, owner, pr.amount, f"Alquiler en {tile.name}")
        if paid > 0:
            self.state.last_rent_payment = RentPaymentNotice(
                id=uuid.uuid4().hex[:10],
                payer_id=payer.id,
                receiver_id=owner.id,
                tile_index=tile.index,
                amount=paid,
                label=f"Alquiler en {tile.name}",
            )
        self._log(
            f"💰 {payer.name} pagó ${pr.amount} de alquiler a {owner.name} por {tile.name}.",
            "info",
        )
        if payer.bankrupt:
            self._advance_after_bankruptcy()
        else:
            self.state.turn_phase = "awaiting_end_turn"

    def play_card(
        self,
        player_id: str,
        card_uid: str,
        target_player_id: str | None = None,
        target_tile_index: int | None = None,
        own_tile_index: int | None = None,
    ) -> dict[str, Any]:
        player = self._player(player_id)
        card = next((c for c in player.hand if c.uid == card_uid), None)
        if card is None:
            raise GameRuleError("No tenés esa carta en tu mano.")

        # Cartas durante decisión de alquiler (Okupa / Mega Okupa / Amparo)
        if self.state.turn_phase == "awaiting_rent_decision":
            pr = self.state.pending_rent
            if pr is None or pr.payer_id != player_id:
                raise GameRuleError("No podés jugar esa carta ahora.")
            if card.card_id == "amparo":
                player.hand.remove(card)
                self.state.pending_rent = None
                self.state.turn_phase = "awaiting_end_turn"
                self._log(
                    f"🛡️ {player.name} presentó un Amparo Judicial y esquivó el alquiler de ${pr.amount}.",
                    "card",
                )
                return {"status": "resolved"}

            if card.card_id in ("okupa", "mega_okupa"):
                owner = self._player(pr.owner_id)
                owner_has_amparo = any(c.card_id == "amparo" for c in owner.hand)
                player.hand.remove(card)
                payload = {
                    "tile_index": pr.tile_index,
                    "rent_amount": pr.amount,
                    "is_mega": card.card_id == "mega_okupa",
                }
                if owner_has_amparo:
                    self.state.pending_reaction = PendingReaction(
                        reaction_id=uuid.uuid4().hex[:8],
                        attacker_id=player.id,
                        target_id=owner.id,
                        card_uid=card.uid,
                        card_id=card.card_id,
                        card_name=card.name,
                        summary=f"{player.name} quiere meter {card.name} en {self._tile(pr.tile_index).name}!",
                        payload=payload,
                        expires_at=time.time() + REACTION_TIMEOUT_SEC,
                        previous_phase="awaiting_rent_decision",
                    )
                    self.state.turn_phase = "awaiting_counter_reaction"
                    return {"status": "awaiting_reaction"}

                self.state.pending_rent = None
                self._apply_okupa(player, owner, pr.tile_index, pr.amount, payload["is_mega"])
                return {"status": "resolved"}

            raise GameRuleError("Durante un alquiler solo podés usar Okupa o Amparo.")

        # Cartas de turno normal
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("No podés jugar cartas de turno en esta fase.")
        if cp.played_card_this_turn:
            raise GameRuleError("Solo podés jugar 1 Carta Especial por turno.")
        if card.timing != "turn":
            raise GameRuleError("Esa carta solo se activa al pagar alquiler o como contraataque.")

        if card.card_id == "corte_rn9":
            if target_tile_index is None or not (0 <= target_tile_index < BOARD_SIZE):
                raise GameRuleError("Elegí una casilla válida para el Corte de Ruta.")
            if target_tile_index in (GO_INDEX, JAIL_INDEX):
                raise GameRuleError("No podés bloquear Salida ni Comisaría.")
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            self.state.blocked_tiles[target_tile_index] = 1
            self._log(
                f"🚧 {cp.name} cortó la ruta en {self._tile(target_tile_index).name} por 1 ronda.",
                "card",
            )
            return {"status": "resolved"}

        if card.card_id == "temporada_alta":
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            cp.double_rent_rounds = 2
            self._log(
                f"⛰️ {cp.name} activó Temporada Alta en la Quebrada: alquileres ×2 por 2 rondas.",
                "card",
            )
            return {"status": "resolved"}

        if card.card_id == "ofrenda_pachamama":
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            rivals = [r for r in self._active_players() if r.id != cp.id]
            for r in rivals:
                self._transfer_cash(cp, r, 200, "Ofrenda a la Pachamama")
            if cp.bankrupt:
                self._advance_after_bankruptcy()
                return {"status": "resolved"}
            built_group = None
            for grp, indices in COLOR_GROUPS.items():
                if self._owns_full_group(cp.id, grp):
                    if any(self.state.ownerships[i].houses < 5 for i in indices):
                        built_group = grp
                        for i in indices:
                            if self.state.ownerships[i].houses < 5:
                                self.state.ownerships[i].houses += 1
                        break
            if built_group:
                self._log(
                    f"🌿 {cp.name} hizo Ofrenda a la Pachamama: +1 casa gratis en grupo {built_group} y repartió $200 por rival.",
                    "card",
                )
            else:
                cp.cash += 600
                self._log(
                    f"🌿 {cp.name} hizo Ofrenda a la Pachamama (sin monopolio, cobró $600 y repartió $200 por rival).",
                    "card",
                )
            return {"status": "resolved"}

        if card.card_id == "terremoto_quebrada":
            if cp.cash < 500:
                raise GameRuleError("Necesitás $500 para activar Alud en el Volcán.")
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            self._charge_to_bank_or_pot(cp, 500, "Alud en el Volcán")
            demolished = 0
            for idx, own in self.state.ownerships.items():
                if own.owner_id != cp.id and own.houses > 0:
                    own.houses -= 1
                    demolished += 1
            self._log(
                f"🌋 {cp.name} desató Alud en el Volcán: demolió {demolished} construcciones rivales.",
                "card",
            )
            return {"status": "resolved"}

        if card.card_id == "dolarizacion":
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            if cp.hand:
                cp.hand.pop(0)
            else:
                self._charge_to_bank_or_pot(cp, 200, "Comisión Dolarización")
            for r in self._active_players():
                if r.id != cp.id:
                    self._transfer_cash(r, cp, 500, "Dolarización Express")
            if not cp.bankrupt and not cp.in_jail and cp.okupa_tile is None:
                steps = (GO_INDEX - cp.position) % BOARD_SIZE
                if steps == 0:
                    self._on_pass_go(cp)
                else:
                    self._move_player_steps(
                        cp, steps, dice_sum=0, is_doubles=False, allow_corte_stop=False
                    )
            self._log(f"💵 {cp.name} ejecutó Dolarización Express!", "card")
            return {"status": "resolved"}

        # Cartas dirigidas con posible Amparo del rival
        if card.card_id == "viento_norte":
            if not target_player_id or target_player_id == cp.id:
                raise GameRuleError("Elegí un rival como objetivo de Viento Norte.")
            target = self._player(target_player_id)
            if target.bankrupt or target.in_jail or target.okupa_tile is not None:
                raise GameRuleError("Ese jugador no puede ser movido ahora.")
            if cp.cash < 250:
                raise GameRuleError("Necesitás $250 para jugar Viento Norte.")
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            self._charge_to_bank_or_pot(cp, 250, "Costo Viento Norte")
            if self._maybe_start_reaction(
                cp,
                target,
                card,
                f"{cp.name} te tiró Viento Norte (+3 casillas)!",
                {"delta": 3},
            ):
                return {"status": "awaiting_reaction"}
            self._apply_viento_norte(target, 3)
            return {"status": "resolved"}

        if card.card_id == "expropiacion":
            if target_tile_index is None or own_tile_index is None:
                raise GameRuleError("Debés elegir una propiedad tuya y una propiedad rival.")
            own_mine = self.state.ownerships.get(own_tile_index)
            own_theirs = self.state.ownerships.get(target_tile_index)
            if not own_mine or own_mine.owner_id != cp.id:
                raise GameRuleError("La propiedad propia seleccionada no te pertenece.")
            if not own_theirs or own_theirs.owner_id == cp.id:
                raise GameRuleError("La propiedad objetivo debe ser de un rival.")
            if own_mine.houses > 0 or own_theirs.houses > 0:
                raise GameRuleError("Ninguna de las dos propiedades puede tener casas.")
            their_tile = self._tile(target_tile_index)
            fee = their_tile.price // 2
            if cp.cash < fee:
                raise GameRuleError(f"Necesitás ${fee} (50% del valor rival) para expropiar.")

            target = self._player(own_theirs.owner_id)
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            payload = {
                "own_tile": own_tile_index,
                "target_tile": target_tile_index,
                "fee": fee,
            }
            if self._maybe_start_reaction(
                cp,
                target,
                card,
                f"{cp.name} quiere expropiar {their_tile.name} a cambio de {self._tile(own_tile_index).name}!",
                payload,
            ):
                return {"status": "awaiting_reaction"}
            self._apply_expropiacion(cp, target, own_tile_index, target_tile_index, fee)
            return {"status": "resolved"}

        if card.card_id == "robo_hito":
            if target_tile_index is None:
                raise GameRuleError("Elegí una propiedad rival para intervenir.")
            own_theirs = self.state.ownerships.get(target_tile_index)
            if not own_theirs or own_theirs.owner_id == cp.id:
                raise GameRuleError("La propiedad objetivo debe pertenecer a un rival.")
            if own_theirs.houses >= 2:
                raise GameRuleError("No podés intervenir propiedades con 2 o más casas.")
            their_tile = self._tile(target_tile_index)
            fee = int(their_tile.price * 0.65)
            if cp.cash < fee:
                raise GameRuleError(f"Necesitás ${fee} para ejecutar Intervención Provincial.")

            target = self._player(own_theirs.owner_id)
            cp.hand.remove(card)
            cp.played_card_this_turn = True
            payload = {"target_tile": target_tile_index, "fee": fee}
            if self._maybe_start_reaction(
                cp,
                target,
                card,
                f"{cp.name} intenta confiscar {their_tile.name} con Intervención Provincial!",
                payload,
            ):
                return {"status": "awaiting_reaction"}
            self._apply_robo_hito(cp, target, target_tile_index, fee)
            return {"status": "resolved"}

        raise GameRuleError("Carta desconocida.")

    def _maybe_start_reaction(
        self,
        attacker: Player,
        target: Player,
        card: SpecialCardInstance,
        summary: str,
        payload: dict[str, Any],
    ) -> bool:
        if not any(c.card_id == "amparo" for c in target.hand):
            return False
        self.state.pending_reaction = PendingReaction(
            reaction_id=uuid.uuid4().hex[:8],
            attacker_id=attacker.id,
            target_id=target.id,
            card_uid=card.uid,
            card_id=card.card_id,
            card_name=card.name,
            summary=summary,
            payload=payload,
            expires_at=time.time() + REACTION_TIMEOUT_SEC,
            previous_phase=self.state.turn_phase,
        )
        self.state.turn_phase = "awaiting_counter_reaction"
        self._log(
            f"⚡ ¡Ventana de reacción! {target.name} puede usar Amparo contra {card.name}.",
            "card",
        )
        return True

    def resolve_reaction(
        self, player_id: str, action: str, force_timeout: bool = False
    ) -> None:
        if (
            self.state.turn_phase != "awaiting_counter_reaction"
            or self.state.pending_reaction is None
        ):
            raise GameRuleError("No hay ninguna reacción pendiente.")
        pr = self.state.pending_reaction
        if not force_timeout and player_id != pr.target_id:
            raise GameRuleError("Solo el jugador objetivo puede responder a esta carta.")

        attacker = self._player(pr.attacker_id)
        target = self._player(pr.target_id)
        self.state.pending_reaction = None

        if action == "counter":
            amparo = next((c for c in target.hand if c.card_id == "amparo"), None)
            if amparo is None:
                raise GameRuleError("No tenés Amparo Judicial en mano.")
            target.hand.remove(amparo)
            self._log(
                f"🛡️ ¡AMPARO! {target.name} bloqueó {pr.card_name} de {attacker.name}.",
                "card",
            )
            if pr.previous_phase == "awaiting_rent_decision" and self.state.pending_rent:
                # Al fallar el Okupa, vuelve a decidir pago de alquiler sin Okupa
                self.state.pending_rent.can_okupa = any(
                    c.card_id == "okupa" for c in attacker.hand
                )
                self.state.pending_rent.can_mega_okupa = any(
                    c.card_id == "mega_okupa" for c in attacker.hand
                )
                self.state.pending_rent.can_amparo = any(
                    c.card_id == "amparo" for c in attacker.hand
                )
                self.state.turn_phase = "awaiting_rent_decision"
            else:
                self.state.turn_phase = pr.previous_phase
            return

        # Aceptado o expirado por tiempo → aplicar efecto
        if pr.card_id in ("okupa", "mega_okupa"):
            self.state.pending_rent = None
            self._apply_okupa(
                attacker,
                target,
                int(pr.payload["tile_index"]),
                int(pr.payload["rent_amount"]),
                bool(pr.payload["is_mega"]),
            )
        elif pr.card_id == "viento_norte":
            self.state.turn_phase = pr.previous_phase
            self._apply_viento_norte(target, int(pr.payload["delta"]))
        elif pr.card_id == "expropiacion":
            self.state.turn_phase = pr.previous_phase
            self._apply_expropiacion(
                attacker,
                target,
                int(pr.payload["own_tile"]),
                int(pr.payload["target_tile"]),
                int(pr.payload["fee"]),
            )
        elif pr.card_id == "robo_hito":
            self.state.turn_phase = pr.previous_phase
            self._apply_robo_hito(
                attacker,
                target,
                int(pr.payload["target_tile"]),
                int(pr.payload["fee"]),
            )

    def _apply_okupa(
        self,
        squatter: Player,
        owner: Player,
        tile_index: int,
        rent_amount: int,
        is_mega: bool,
    ) -> None:
        tile = self._tile(tile_index)
        payout = (
            min(2000, rent_amount)
            if is_mega
            else min(1000, int(round(rent_amount * 0.5)))
        )
        turns = 3 if is_mega else 2

        paid = self._transfer_cash(owner, squatter, payout, f"Indemnización Okupa en {tile.name}")
        if paid > 0:
            self.state.last_rent_payment = RentPaymentNotice(
                id=uuid.uuid4().hex[:10],
                payer_id=owner.id,
                receiver_id=squatter.id,
                tile_index=tile.index,
                amount=paid,
                label=f"Indemnización Okupa en {tile.name}",
            )
        squatter.okupa_tile = tile_index
        squatter.okupa_turns = turns
        self.state.doubles_streak = 0
        self.state.okupa_occupations[tile_index] = OkupaStatus(
            tile_index=tile_index,
            squatter_id=squatter.id,
            turns_remaining=turns,
            is_mega=is_mega,
        )
        self._log(
            f"🏚️ ¡{'MEGA ' if is_mega else ''}OKUPA! {squatter.name} tomó {tile.name} por {turns} turnos y {owner.name} le pagó ${payout}.",
            "okupa",
        )
        if owner.bankrupt:
            self._check_victory()
        if self.state.turn_phase != "game_over":
            self.state.turn_phase = "awaiting_end_turn"

    def _apply_viento_norte(self, target: Player, delta: int) -> None:
        target.position = (target.position + delta) % BOARD_SIZE
        self._log(
            f"💨 Viento Norte empujó a {target.name} hasta {self._tile(target.position).name}.",
            "card",
        )

    def _apply_expropiacion(
        self,
        attacker: Player,
        target: Player,
        own_tile: int,
        target_tile: int,
        fee: int,
    ) -> None:
        self._charge_to_bank_or_pot(attacker, fee, "Tasa de Expropiación Express")
        attacker.skip_next_rent_income = True
        self.state.ownerships[own_tile].owner_id = target.id
        self.state.ownerships[target_tile].owner_id = attacker.id
        self._log(
            f"⚖️ Expropiación Express: {attacker.name} se quedó con {self._tile(target_tile).name} y {target.name} recibió {self._tile(own_tile).name}.",
            "card",
        )

    def _apply_robo_hito(
        self, attacker: Player, target: Player, target_tile: int, fee: int
    ) -> None:
        self._charge_to_bank_or_pot(attacker, fee, "Intervención Provincial")
        self.state.ownerships[target_tile].owner_id = attacker.id
        self.state.ownerships[target_tile].houses = 0
        self._log(
            f"🚨 Intervención Provincial: {attacker.name} confiscó {self._tile(target_tile).name} de {target.name}!",
            "card",
        )

    # ── Desalojo de Okupa ──────────────────────────────────────────────

    def evict_okupa(
        self,
        player_id: str,
        tile_index: int,
        method: str = "pay",
        forced_dice: tuple[int, int] | None = None,
    ) -> dict[str, Any]:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("Solo podés intentar desalojar durante tu turno.")
        own = self.state.ownerships.get(tile_index)
        if not own or own.owner_id != cp.id:
            raise GameRuleError("Esa propiedad no es tuya.")
        occ = self.state.okupa_occupations.get(tile_index)
        if occ is None:
            raise GameRuleError("Esa propiedad no está ocupada.")

        squatter = self._player(occ.squatter_id)
        tile = self._tile(tile_index)

        if method == "pay":
            if cp.cash < EVICT_PAY_COST:
                raise GameRuleError(f"Necesitás ${EVICT_PAY_COST} para la Orden de Desalojo.")
            cp.cash -= EVICT_PAY_COST
            self._add_to_pot(EVICT_PAY_COST)
            success = True
            dice = None
        elif method == "roll":
            if cp.eviction_attempted_this_turn:
                raise GameRuleError("Ya intentaste desalojar por dados en este turno.")
            cp.eviction_attempted_this_turn = True
            d1, d2 = forced_dice if forced_dice else (self.rng.randint(1, 6), self.rng.randint(1, 6))
            dice = [d1, d2]
            success = (d1 + d2) >= EVICT_ROLL_TARGET
        else:
            raise GameRuleError("Método de desalojo inválido ('pay' o 'roll').")

        if success:
            self.state.okupa_occupations.pop(tile_index, None)
            squatter.okupa_tile = None
            squatter.okupa_turns = 0
            self._send_to_jail(squatter, f"Desalojado de {tile.name}")
            if occ.is_mega:
                self._transfer_cash(squatter, cp, MEGA_OKUPA_FINE, "Multa Mega Okupa")
            self._log(
                f"🚓 ¡Desalojo exitoso en {tile.name}! {squatter.name} fue directo a Comisaría 1ª.",
                "okupa",
            )
            return {"success": True, "dice": dice}

        self._log(
            f"😤 Falló el intento de desalojo en {tile.name} (sacó {dice[0]}+{dice[1]}={sum(dice)}, necesitaba {EVICT_ROLL_TARGET}+).",
            "okupa",
        )
        return {"success": False, "dice": dice}

    # ── Construcción e Hipoteca ────────────────────────────────────────

    def build_house(self, player_id: str, tile_index: int) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("No podés construir en esta fase.")
        tile = self._tile(tile_index)
        if tile.type != "property":
            raise GameRuleError("Solo se construyen casas en barrios/propiedades de color.")
        own = self.state.ownerships.get(tile_index)
        if not own or own.owner_id != cp.id:
            raise GameRuleError("No sos dueño de esa propiedad.")
        if not self._owns_full_group(cp.id, tile.group):
            raise GameRuleError("Necesitás todo el grupo de color (sin hipotecas) para construir.")
        if tile_index in self.state.okupa_occupations:
            raise GameRuleError("No podés construir mientras haya un Okupa adentro.")
        if own.houses >= 5:
            raise GameRuleError("Ya tiene hotel (nivel máximo).")

        # Construcción pareja
        group_indices = COLOR_GROUPS[tile.group]
        min_houses = min(self.state.ownerships[i].houses for i in group_indices)
        if own.houses > min_houses:
            raise GameRuleError("Tenés que construir parejo entre las propiedades del mismo color.")

        cost = self._effective_price(tile.house_cost)
        if cp.cash < cost:
            raise GameRuleError(f"Necesitás ${cost} para construir.")
        cp.cash -= cost
        own.houses += 1
        label = "un Hotel" if own.houses == 5 else f"casa #{own.houses}"
        self._log(f"🏗️ {cp.name} construyó {label} en {tile.name} por ${cost}.", "info")

    def mortgage_property(self, player_id: str, tile_index: int) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("No podés hipotecar en esta fase.")
        own = self.state.ownerships.get(tile_index)
        if not own or own.owner_id != cp.id:
            raise GameRuleError("No sos dueño de esa propiedad.")
        if own.mortgaged:
            raise GameRuleError("Ya está hipotecada.")
        if own.houses > 0:
            raise GameRuleError("Primero debés vender las casas del grupo.")
        tile = self._tile(tile_index)
        payout = tile.price // 2
        own.mortgaged = True
        cp.cash += payout
        self._log(f"🏦 {cp.name} hipotecó {tile.name} y recibió ${payout}.", "info")

    def unmortgage_property(self, player_id: str, tile_index: int) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("No podés levantar hipotecas en esta fase.")
        own = self.state.ownerships.get(tile_index)
        if not own or own.owner_id != cp.id:
            raise GameRuleError("No sos dueño de esa propiedad.")
        if not own.mortgaged:
            raise GameRuleError("Esa propiedad no está hipotecada.")
        tile = self._tile(tile_index)
        cost = int(round((tile.price // 2) * 1.1))
        if cp.cash < cost:
            raise GameRuleError(f"Necesitás ${cost} para levantar la hipoteca.")
        cp.cash -= cost
        own.mortgaged = False
        self._log(f"🏦 {cp.name} levantó la hipoteca de {tile.name} por ${cost}.", "info")

    # ── Intercambios entre jugadores ───────────────────────────────────

    def _group_has_houses(self, tile_index: int) -> bool:
        tile = self._tile(tile_index)
        if tile.type != "property" or not tile.group:
            own = self.state.ownerships.get(tile_index)
            return bool(own and own.houses > 0)
        for idx in COLOR_GROUPS.get(tile.group, []):
            own = self.state.ownerships.get(idx)
            if own and own.houses > 0:
                return True
        return False

    def propose_trade(
        self,
        player_id: str,
        to_player_id: str,
        offer_cash: int = 0,
        offer_tiles: list[int] | None = None,
        request_cash: int = 0,
        request_tiles: list[int] | None = None,
    ) -> TradeOffer:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase not in ("awaiting_roll", "awaiting_end_turn"):
            raise GameRuleError("No podés proponer un intercambio en esta fase.")
        if self.state.pending_trade is not None:
            raise GameRuleError("Ya hay un intercambio pendiente de respuesta.")
        if to_player_id == cp.id:
            raise GameRuleError("No podés intercambiar con vos mismo.")

        target = self._player(to_player_id)
        if target.bankrupt:
            raise GameRuleError("Ese jugador está en bancarrota.")

        offer_cash = max(0, int(offer_cash))
        request_cash = max(0, int(request_cash))
        clean_offer_tiles = list(dict.fromkeys(int(i) for i in (offer_tiles or [])))
        clean_request_tiles = list(dict.fromkeys(int(i) for i in (request_tiles or [])))

        if (
            offer_cash == 0
            and request_cash == 0
            and not clean_offer_tiles
            and not clean_request_tiles
        ):
            raise GameRuleError("El intercambio no puede estar vacío.")

        if cp.cash < offer_cash:
            raise GameRuleError("No tenés suficiente efectivo para esa oferta.")
        if target.cash < request_cash:
            raise GameRuleError(f"{target.name} no tiene suficiente efectivo.")

        for idx in clean_offer_tiles:
            own = self.state.ownerships.get(idx)
            if not own or own.owner_id != cp.id:
                raise GameRuleError("Una de las propiedades ofrecidas no te pertenece.")
            if self._group_has_houses(idx):
                raise GameRuleError("No podés intercambiar propiedades de un grupo con casas.")
            if idx in self.state.okupa_occupations:
                raise GameRuleError("No podés intercambiar una propiedad tomada por un Okupa.")

        for idx in clean_request_tiles:
            own = self.state.ownerships.get(idx)
            if not own or own.owner_id != target.id:
                raise GameRuleError(f"Una de las propiedades pedidas no pertenece a {target.name}.")
            if self._group_has_houses(idx):
                raise GameRuleError("No podés pedir propiedades de un grupo con casas.")
            if idx in self.state.okupa_occupations:
                raise GameRuleError("No podés pedir una propiedad tomada por un Okupa.")

        trade = TradeOffer(
            id=uuid.uuid4().hex[:8],
            from_player_id=cp.id,
            to_player_id=target.id,
            offer_cash=offer_cash,
            offer_tiles=clean_offer_tiles,
            request_cash=request_cash,
            request_tiles=clean_request_tiles,
        )
        self.state.pending_trade = trade
        self._log(
            f"🤝 {cp.name} le propuso un intercambio a {target.name}.",
            "info",
        )
        return trade

    def respond_trade(self, player_id: str, accept: bool) -> None:
        trade = self.state.pending_trade
        if trade is None:
            raise GameRuleError("No hay ningún intercambio pendiente.")

        sender = self._player(trade.from_player_id)
        receiver = self._player(trade.to_player_id)

        if player_id == sender.id and not accept:
            self.state.pending_trade = None
            self._log(f"🤝 {sender.name} canceló su propuesta de intercambio.", "info")
            return

        if player_id != receiver.id:
            raise GameRuleError("Solo el destinatario puede aceptar o rechazar este intercambio.")

        self.state.pending_trade = None
        if not accept:
            self._log(
                f"🤝 {receiver.name} rechazó el intercambio de {sender.name}.",
                "info",
            )
            return

        # Re-validar vigencia antes de ejecutar
        if sender.cash < trade.offer_cash or receiver.cash < trade.request_cash:
            raise GameRuleError("Alguno de los jugadores ya no tiene el efectivo acordado.")
        for idx in trade.offer_tiles:
            own = self.state.ownerships.get(idx)
            if not own or own.owner_id != sender.id or self._group_has_houses(idx) or idx in self.state.okupa_occupations:
                raise GameRuleError("Una propiedad ofrecida ya no está disponible para intercambio.")
        for idx in trade.request_tiles:
            own = self.state.ownerships.get(idx)
            if not own or own.owner_id != receiver.id or self._group_has_houses(idx) or idx in self.state.okupa_occupations:
                raise GameRuleError("Una propiedad pedida ya no está disponible para intercambio.")

        sender.cash = sender.cash - trade.offer_cash + trade.request_cash
        receiver.cash = receiver.cash - trade.request_cash + trade.offer_cash

        for idx in trade.offer_tiles:
            self.state.ownerships[idx].owner_id = receiver.id
        for idx in trade.request_tiles:
            self.state.ownerships[idx].owner_id = sender.id

        self._log(
            f"🤝 ¡Trato cerrado! {sender.name} y {receiver.name} completaron un intercambio.",
            "event",
        )

    # ── Fin de turno y avance de ronda ─────────────────────────────────

    def end_turn(self, player_id: str) -> None:
        cp = self._assert_turn(player_id)
        if self.state.turn_phase != "awaiting_end_turn":
            raise GameRuleError("Todavía tenés una acción pendiente antes de terminar el turno.")
        self.state.pending_trade = None

        # Si sacó dobles (y no está preso ni okupa), tiene turno extra
        if (
            self.state.doubles_streak > 0
            and not cp.in_jail
            and cp.okupa_tile is None
            and not cp.bankrupt
        ):
            self.state.turn_phase = "awaiting_roll"
            self.state.rolled_this_turn = False
            cp.eviction_attempted_this_turn = False
            self._log(f"🎲 ¡Turno extra para {cp.name} por sacar dobles!", "info")
            return

        self._advance_to_next_player()

    def _advance_after_bankruptcy(self) -> None:
        if self.state.turn_phase == "game_over":
            return
        self.state.doubles_streak = 0
        self._advance_to_next_player()

    def _advance_to_next_player(self) -> None:
        n = len(self.state.turn_order)
        if n == 0:
            return

        prev_idx = self.state.current_turn_index
        for step in range(1, n + 1):
            nxt_idx = (prev_idx + step) % n
            if nxt_idx <= prev_idx:
                self._on_new_round()
            nxt_player = self._player(self.state.turn_order[nxt_idx])
            if not nxt_player.bankrupt:
                self.state.current_turn_index = nxt_idx
                nxt_player.played_card_this_turn = False
                nxt_player.eviction_attempted_this_turn = False
                self.state.rolled_this_turn = False
                self.state.doubles_streak = 0
                self.state.turn_phase = "awaiting_roll"
                self._log(f"👉 Turno de {nxt_player.name}.", "info")
                return

        self._check_victory()

    def _on_new_round(self) -> None:
        self.state.round_number += 1

        # Reducir bloqueos de Corte RN9
        for tile_idx in list(self.state.blocked_tiles.keys()):
            self.state.blocked_tiles[tile_idx] -= 1
            if self.state.blocked_tiles[tile_idx] <= 0:
                del self.state.blocked_tiles[tile_idx]

        # Reducir inmunidad a cortes
        for pid in list(self.state.corte_immunity_players.keys()):
            self.state.corte_immunity_players[pid] -= 1
            if self.state.corte_immunity_players[pid] <= 0:
                del self.state.corte_immunity_players[pid]

        # Reducir duración de Temporada Alta y cobrar mantenimiento al expirar
        for p in self._active_players():
            if p.double_rent_rounds > 0:
                p.double_rent_rounds -= 1
                if p.double_rent_rounds == 0:
                    total_houses = sum(
                        own.houses
                        for own in self.state.ownerships.values()
                        if own.owner_id == p.id
                    )
                    if total_houses > 0:
                        maint = total_houses * 150
                        self._charge_to_bank_or_pot(
                            p, maint, "Mantenimiento Temporada Alta"
                        )
                        self._log(
                            f"🧾 Terminó Temporada Alta de {p.name}: pagó ${maint} de mantenimiento por {total_houses} construcciones.",
                            "card",
                        )

        # Reducir duración del Evento Global activo
        if self.state.active_global_event is not None:
            self.state.active_global_event.rounds_remaining -= 1
            if self.state.active_global_event.rounds_remaining <= 0:
                self._log(
                    f"🌤️ Finalizó el evento global '{self.state.active_global_event.name}'.",
                    "event",
                )
                self.state.active_global_event = None

        # En Modo Caos, evento global automático cada 3 rondas
        if self.state.settings.chaos_mode and self.state.round_number % 3 == 0:
            self._log("🔥 ¡Ronda Caos! Evento Global automático:", "event")
            self.trigger_global_event()

    # ── Chat & Serialización ───────────────────────────────────────────

    def add_chat(self, player_id: str, text: str) -> ChatMessage:
        clean = text.strip()[:220]
        if not clean:
            raise GameRuleError("Mensaje vacío.")
        p = self._player(player_id)
        msg = ChatMessage(
            id=uuid.uuid4().hex[:8],
            player_id=p.id,
            player_name=p.name,
            token=p.token,
            text=clean,
            timestamp=time.time(),
        )
        self.state.chat.append(msg)
        if len(self.state.chat) > 60:
            self.state.chat = self.state.chat[-60:]
        return msg

    def serialize_for_player(self, viewer_id: str) -> dict[str, Any]:
        data = self.state.model_dump()
        for p_dict in data["players"]:
            p_dict["hand_count"] = len(p_dict["hand"])
            if p_dict["id"] != viewer_id:
                p_dict["hand"] = []
        reveal = data.get("last_card_reveal")
        if (
            reveal
            and reveal.get("kind") == "special_card"
            and reveal.get("player_id") != viewer_id
        ):
            reveal["card_id"] = "hidden"
            reveal["title"] = "Carta Especial Secreta"
            reveal["description"] = "Un rival robó una Carta Especial y la guardó en su mano."
            reveal["counterweight"] = ""
        # Convertir claves int de dicts a str de manera explícita para JSON limpio
        data["ownerships"] = {str(k): v for k, v in data["ownerships"].items()}
        data["okupa_occupations"] = {
            str(k): v for k, v in data["okupa_occupations"].items()
        }
        data["blocked_tiles"] = {str(k): v for k, v in data["blocked_tiles"].items()}
        return data
