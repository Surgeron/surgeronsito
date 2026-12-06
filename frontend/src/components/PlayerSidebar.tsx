"use client";

import { useState } from "react";
import { Crosshair, Send } from "lucide-react";
import { BOARD_TILES, TOKEN_INFO } from "@/lib/board";
import { GameState } from "@/lib/types";

const LOG_COLORS: Record<string, string> = {
  info: "text-[#f6efe4]/80",
  card: "text-[#e09f3e]",
  event: "text-[#48cae4] font-semibold",
  auction: "text-[#2a9d8f]",
  okupa: "text-[#ff6b6b] font-semibold",
  joke: "text-[#e9c46a] italic",
  danger: "text-[#d62828]",
};

interface PlayersListProps {
  gameState: GameState;
  playerId: string;
  onFocusPlayer?: (tileIndex: number) => void;
}

export function PlayersList({
  gameState,
  playerId,
  onFocusPlayer,
}: PlayersListProps) {
  const currentPid = gameState.turn_order[gameState.current_turn_index];

  return (
    <div className="space-y-2">
      {gameState.players.map((p) => {
        const tok = TOKEN_INFO[p.token] || TOKEN_INFO.llama;
        const isTurn = p.id === currentPid && !p.bankrupt;
        const propCount = Object.values(gameState.ownerships).filter(
          (o) => o.owner_id === p.id
        ).length;
        const cardCount = p.id === playerId ? p.hand.length : p.hand_count ?? 0;
        const tileName = BOARD_TILES[p.position]?.name || `Casilla ${p.position}`;

        return (
          <button
            key={p.id}
            type="button"
            disabled={p.bankrupt}
            onClick={() => onFocusPlayer?.(p.position)}
            className={`w-full rounded-xl border p-2.5 text-left transition ${
              p.bankrupt
                ? "border-white/5 bg-[#161210]/40 opacity-45"
                : isTurn
                ? "border-[#e09f3e] bg-[#e09f3e]/10 hover:bg-[#e09f3e]/15"
                : "border-white/10 bg-[#161210]/70 hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-xl">{tok.emoji}</span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#f6efe4]">
                    {p.name}
                    {p.id === playerId && (
                      <span className="ml-1 text-[10px] text-[#2a9d8f]">(Vos)</span>
                    )}
                  </p>
                  <p className="truncate text-[10px] text-[#f6efe4]/55">
                    {propCount} prop · 🃏 {cardCount}
                    {p.in_jail && " · 🚓 Preso"}
                    {p.okupa_turns > 0 && " · 🏚️ Okupa"}
                  </p>
                  {!p.bankrupt && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[#e09f3e]/75">
                      <Crosshair className="h-2.5 w-2.5 shrink-0" />
                      {tileName}
                    </p>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-extrabold text-[#e09f3e]">
                  {p.bankrupt ? "QUIEBRA" : `$${p.cash}`}
                </p>
                {!p.connected && (
                  <span className="text-[9px] text-[#d62828]">offline</span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function LogFeed({ gameState }: { gameState: GameState }) {
  return (
    <div className="space-y-1.5 text-xs leading-snug">
      {gameState.logs.length === 0 ? (
        <p className="py-6 text-center text-[11px] text-[#f6efe4]/45">
          Todavía no hay movimientos registrados.
        </p>
      ) : (
        [...gameState.logs].reverse().map((log) => (
          <div
            key={log.id}
            className={`rounded-lg bg-[#161210]/65 px-2.5 py-1.5 ${
              LOG_COLORS[log.kind] || "text-[#f6efe4]/80"
            }`}
          >
            {log.text}
          </div>
        ))
      )}
    </div>
  );
}

interface ChatPanelProps {
  gameState: GameState;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function ChatPanel({ gameState, onAction }: ChatPanelProps) {
  const [chatText, setChatText] = useState("");

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onAction("chat_message", { text: chatText });
    setChatText("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
        {gameState.chat.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-[#f6efe4]/40">
            Todavía no hay mensajes.
          </p>
        ) : (
          gameState.chat.map((m) => (
            <div key={m.id} className="rounded-lg bg-[#161210]/70 px-2.5 py-1.5">
              <span className="font-bold text-[#e09f3e]">
                {TOKEN_INFO[m.token]?.emoji || ""} {m.player_name}:{" "}
              </span>
              <span className="text-[#f6efe4]/85">{m.text}</span>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSendChat} className="mt-2 flex shrink-0 gap-1.5">
        <input
          type="text"
          maxLength={220}
          placeholder="Tirar un comentario..."
          value={chatText}
          onChange={(e) => setChatText(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#161210] px-3 py-2 text-xs text-[#f6efe4] outline-none focus:border-[#2a9d8f]"
        />
        <button
          type="submit"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2a9d8f] text-[#161210] hover:bg-[#38b5a6]"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
