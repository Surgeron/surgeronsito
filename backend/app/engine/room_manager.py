from __future__ import annotations

import asyncio
import secrets
import time
from dataclasses import dataclass, field
from typing import Any

from fastapi import WebSocket

from app.engine.game_engine import GameEngine, GameRuleError
from app.models import GameState, Player, RoomSettings

ALLOWED_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
AVAILABLE_TOKENS = ["llama", "diablo", "empanada", "cardon", "poncho", "tren"]


@dataclass
class RoomRecord:
    engine: GameEngine
    session_tokens: dict[str, str] = field(default_factory=dict)  # player_id -> token
    connections: dict[str, WebSocket] = field(default_factory=dict)  # player_id -> ws
    reaction_task: asyncio.Task[Any] | None = None


class RoomManager:
    def __init__(self) -> None:
        self.rooms: dict[str, RoomRecord] = {}

    def _generate_code(self) -> str:
        for _ in range(30):
            code = "".join(secrets.choice(ALLOWED_CODE_CHARS) for _ in range(5))
            if code not in self.rooms:
                return code
        return secrets.token_hex(3).upper()

    def create_room(
        self,
        player_name: str,
        token: str = "llama",
        settings: RoomSettings | None = None,
    ) -> tuple[str, str, str]:
        clean_name = player_name.strip()[:24]
        if not clean_name:
            raise GameRuleError("Ingresá un nombre para crear la sala.")
        chosen_token = token if token in AVAILABLE_TOKENS else AVAILABLE_TOKENS[0]
        code = self._generate_code()
        player_id = secrets.token_hex(6)
        session_token = secrets.token_hex(12)

        host = Player(
            id=player_id,
            name=clean_name,
            token=chosen_token,
            cash=(settings.starting_cash if settings else 15000),
        )
        state = GameState(
            room_code=code,
            host_id=player_id,
            settings=settings or RoomSettings(),
            players=[host],
        )
        engine = GameEngine(state)
        engine._log(f"🏠 {clean_name} creó la sala {code}.", "info")
        self.rooms[code] = RoomRecord(
            engine=engine,
            session_tokens={player_id: session_token},
        )
        return code, player_id, session_token

    def get_room(self, code: str) -> RoomRecord:
        norm = code.strip().upper()
        rec = self.rooms.get(norm)
        if not rec:
            raise GameRuleError("La sala no existe o expiró.")
        return rec

    def join_room(
        self, code: str, player_name: str, token: str = "diablo"
    ) -> tuple[str, str, str]:
        rec = self.get_room(code)
        state = rec.engine.state
        if state.started:
            raise GameRuleError("La partida ya comenzó en esta sala.")
        if len(state.players) >= state.settings.max_players:
            raise GameRuleError("La sala está llena.")

        clean_name = player_name.strip()[:24]
        if not clean_name:
            raise GameRuleError("Ingresá un nombre para unirte.")
        if any(p.name.lower() == clean_name.lower() for p in state.players):
            raise GameRuleError("Ya hay alguien con ese nombre en la sala.")

        used_tokens = {p.token for p in state.players}
        chosen_token = token if token in AVAILABLE_TOKENS and token not in used_tokens else next(
            (t for t in AVAILABLE_TOKENS if t not in used_tokens),
            AVAILABLE_TOKENS[len(state.players) % len(AVAILABLE_TOKENS)],
        )

        player_id = secrets.token_hex(6)
        session_token = secrets.token_hex(12)
        player = Player(
            id=player_id,
            name=clean_name,
            token=chosen_token,
            cash=state.settings.starting_cash,
        )
        state.players.append(player)
        rec.session_tokens[player_id] = session_token
        rec.engine._log(f"👋 {clean_name} se unió a la sala.", "info")
        return state.room_code, player_id, session_token

    def verify_session(self, code: str, player_id: str, token: str) -> RoomRecord:
        rec = self.get_room(code)
        expected = rec.session_tokens.get(player_id)
        if not expected or expected != token:
            raise GameRuleError("Sesión inválida para esta sala.")
        return rec

    async def connect(
        self, code: str, player_id: str, token: str, ws: WebSocket
    ) -> RoomRecord:
        rec = self.verify_session(code, player_id, token)
        await ws.accept()
        rec.connections[player_id] = ws
        player = rec.engine._player(player_id)
        player.connected = True
        await self.broadcast_state(rec)
        return rec

    async def disconnect(self, code: str, player_id: str, ws: WebSocket) -> None:
        rec = self.rooms.get(code.upper())
        if not rec:
            return
        if rec.connections.get(player_id) is ws:
            rec.connections.pop(player_id, None)
            try:
                p = rec.engine._player(player_id)
                p.connected = False
            except GameRuleError:
                pass
            await self.broadcast_state(rec)

    async def broadcast_state(self, rec: RoomRecord) -> None:
        dead_ids: list[str] = []
        for pid, ws in list(rec.connections.items()):
            try:
                payload = {
                    "type": "state",
                    "state": rec.engine.serialize_for_player(pid),
                }
                await ws.send_json(payload)
            except Exception:
                dead_ids.append(pid)
        for pid in dead_ids:
            rec.connections.pop(pid, None)

    def schedule_reaction_timeout(self, rec: RoomRecord) -> None:
        if rec.reaction_task and not rec.reaction_task.done():
            rec.reaction_task.cancel()
        pr = rec.engine.state.pending_reaction
        if pr is None:
            return

        delay = max(0.2, pr.expires_at - time.time())
        reaction_id = pr.reaction_id

        async def _timeout() -> None:
            await asyncio.sleep(delay)
            cur = rec.engine.state.pending_reaction
            if cur is not None and cur.reaction_id == reaction_id:
                rec.engine.resolve_reaction(
                    cur.target_id, action="accept", force_timeout=True
                )
                await self.broadcast_state(rec)

        rec.reaction_task = asyncio.create_task(_timeout())

    async def handle_action(
        self, rec: RoomRecord, player_id: str, data: dict[str, Any]
    ) -> None:
        action = data.get("action")
        eng = rec.engine

        if action == "update_settings":
            settings = RoomSettings(**(data.get("settings") or {}))
            eng.update_settings(player_id, settings)
        elif action == "start_game":
            eng.start_game(player_id)
        elif action == "roll_dice":
            eng.roll_dice(player_id)
        elif action == "pay_jail_bail":
            eng.pay_jail_bail(player_id)
        elif action == "buy_property":
            eng.buy_property(player_id)
        elif action == "decline_property":
            eng.decline_property(player_id)
        elif action == "place_bid":
            eng.place_bid(player_id, int(data.get("amount", 0)))
        elif action == "pass_auction":
            eng.pass_auction(player_id)
        elif action == "pay_rent":
            eng.pay_rent(player_id)
        elif action == "play_card":
            res = eng.play_card(
                player_id=player_id,
                card_uid=str(data.get("card_uid", "")),
                target_player_id=data.get("target_player_id"),
                target_tile_index=data.get("target_tile_index"),
                own_tile_index=data.get("own_tile_index"),
            )
            if res.get("status") == "awaiting_reaction":
                self.schedule_reaction_timeout(rec)
        elif action == "resolve_reaction":
            if rec.reaction_task and not rec.reaction_task.done():
                rec.reaction_task.cancel()
            eng.resolve_reaction(player_id, str(data.get("decision", "accept")))
        elif action == "evict_okupa":
            eng.evict_okupa(
                player_id=player_id,
                tile_index=int(data.get("tile_index", -1)),
                method=str(data.get("method", "pay")),
            )
        elif action == "build_house":
            eng.build_house(player_id, int(data.get("tile_index", -1)))
        elif action == "mortgage_property":
            eng.mortgage_property(player_id, int(data.get("tile_index", -1)))
        elif action == "unmortgage_property":
            eng.unmortgage_property(player_id, int(data.get("tile_index", -1)))
        elif action == "propose_trade":
            eng.propose_trade(
                player_id=player_id,
                to_player_id=str(data.get("to_player_id", "")),
                offer_cash=int(data.get("offer_cash", 0)),
                offer_tiles=list(data.get("offer_tiles") or []),
                request_cash=int(data.get("request_cash", 0)),
                request_tiles=list(data.get("request_tiles") or []),
            )
        elif action == "respond_trade":
            eng.respond_trade(player_id, bool(data.get("accept", False)))
        elif action == "end_turn":
            eng.end_turn(player_id)
        elif action == "chat_message":
            eng.add_chat(player_id, str(data.get("text", "")))
        else:
            raise GameRuleError(f"Acción no reconocida: {action}")

        await self.broadcast_state(rec)
