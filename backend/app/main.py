from __future__ import annotations

import os
from typing import Any

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.data.board import BOARD_TILES
from app.engine.game_engine import GameRuleError
from app.engine.room_manager import AVAILABLE_TOKENS, RoomManager
from app.models import RoomSettings

app = FastAPI(title="JujuyPoly API", version="1.0.0")

raw_origins = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = RoomManager()


class CreateRoomRequest(BaseModel):
    player_name: str
    token: str = "llama"
    settings: RoomSettings | None = None


class JoinRoomRequest(BaseModel):
    player_name: str
    token: str = "diablo"


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "game": "JujuyPoly"}


@app.get("/api/board")
def get_board() -> dict[str, Any]:
    return {
        "tiles": [t.model_dump() for t in BOARD_TILES],
        "tokens": AVAILABLE_TOKENS,
    }


@app.post("/api/rooms")
def create_room(req: CreateRoomRequest) -> dict[str, Any]:
    try:
        code, player_id, session_token = manager.create_room(
            player_name=req.player_name,
            token=req.token,
            settings=req.settings,
        )
    except GameRuleError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "room_code": code,
        "player_id": player_id,
        "session_token": session_token,
    }


@app.post("/api/rooms/{code}/join")
def join_room(code: str, req: JoinRoomRequest) -> dict[str, Any]:
    try:
        room_code, player_id, session_token = manager.join_room(
            code=code,
            player_name=req.player_name,
            token=req.token,
        )
    except GameRuleError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "room_code": room_code,
        "player_id": player_id,
        "session_token": session_token,
    }


@app.get("/api/rooms/{code}")
def get_room_info(code: str) -> dict[str, Any]:
    try:
        rec = manager.get_room(code)
    except GameRuleError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    st = rec.engine.state
    return {
        "room_code": st.room_code,
        "started": st.started,
        "player_count": len(st.players),
        "max_players": st.settings.max_players,
        "settings": st.settings.model_dump(),
        "taken_tokens": [p.token for p in st.players],
    }


@app.websocket("/ws/{code}")
async def room_websocket(
    websocket: WebSocket,
    code: str,
    player_id: str = Query(...),
    token: str = Query(...),
) -> None:
    try:
        rec = await manager.connect(code, player_id, token, websocket)
    except GameRuleError as exc:
        await websocket.close(code=4403, reason=str(exc))
        return

    try:
        while True:
            data = await websocket.receive_json()
            try:
                await manager.handle_action(rec, player_id, data)
            except GameRuleError as exc:
                await websocket.send_json({"type": "error", "message": str(exc)})
    except WebSocketDisconnect:
        await manager.disconnect(code, player_id, websocket)
