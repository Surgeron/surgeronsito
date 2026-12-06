"use client";

import { useState } from "react";
import { MessageSquare, Send, Users } from "lucide-react";
import { TOKEN_INFO } from "@/lib/board";
import { GameState } from "@/lib/types";

interface PlayerSidebarProps {
  gameState: GameState;
  playerId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function PlayerSidebar({ gameState, playerId, onAction }: PlayerSidebarProps) {
  const [chatText, setChatText] = useState("");
  const currentPid = gameState.turn_order[gameState.current_turn_index];

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onAction("chat_message", { text: chatText });
    setChatText("");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Jugadores */}
      <div className="rounded-2xl border border-white/10 bg-[#211b17]/95 p-4 shadow-xl">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e09f3e]">
          <Users className="h-4 w-4" /> Jugadores
        </div>
        <div className="space-y-2">
          {gameState.players.map((p) => {
            const tok = TOKEN_INFO[p.token] || TOKEN_INFO.llama;
            const isTurn = p.id === currentPid && !p.bankrupt;
            const propCount = Object.values(gameState.ownerships).filter(
              (o) => o.owner_id === p.id
            ).length;
            const cardCount = p.id === playerId ? p.hand.length : p.hand_count ?? 0;

            return (
              <div
                key={p.id}
                className={`rounded-xl border p-2.5 transition ${
                  p.bankrupt
                    ? "border-white/5 bg-[#161210]/40 opacity-45"
                    : isTurn
                    ? "border-[#e09f3e] bg-[#e09f3e]/10"
                    : "border-white/10 bg-[#161210]/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl">{tok.emoji}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#f6efe4]">
                        {p.name}
                        {p.id === playerId && (
                          <span className="ml-1 text-[10px] text-[#2a9d8f]">(Vos)</span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#f6efe4]/55">
                        {propCount} prop · 🃏 {cardCount}
                        {p.in_jail && " · 🚓 Preso"}
                        {p.okupa_turns > 0 && " · 🏚️ Okupa"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-[#e09f3e]">
                      {p.bankrupt ? "QUIEBRA" : `$${p.cash}`}
                    </p>
                    {!p.connected && (
                      <span className="text-[9px] text-[#d62828]">offline</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mini Chat */}
      <div className="flex h-64 flex-col rounded-2xl border border-white/10 bg-[#211b17]/95 p-4 shadow-xl">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2a9d8f]">
          <MessageSquare className="h-3.5 w-3.5" /> Chat de la Mesa
        </div>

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

        <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
          <input
            type="text"
            maxLength={220}
            placeholder="Tirar un comentario..."
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#161210] px-3 py-1.5 text-xs text-[#f6efe4] outline-none focus:border-[#2a9d8f]"
          />
          <button
            type="submit"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2a9d8f] text-[#161210] hover:bg-[#38b5a6]"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
