"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { GameState, Player } from "@/lib/types";

interface ReactionModalProps {
  gameState: GameState;
  me: Player;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function ReactionModal({ gameState, me, onAction }: ReactionModalProps) {
  const pr = gameState.pending_reaction;
  const [secondsLeft, setSecondsLeft] = useState(8);

  useEffect(() => {
    if (!pr) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil(pr.expires_at - Date.now() / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [pr]);

  if (gameState.turn_phase !== "awaiting_counter_reaction" || !pr) return null;

  const isTarget = pr.target_id === me.id;
  const targetPlayer = gameState.players.find((p) => p.id === pr.target_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="animate-card-flip w-full max-w-md rounded-3xl border border-[#d62828]/60 bg-[#211b17] p-6 shadow-2xl">
        <div className="flex items-center justify-between text-[#ff7b7b]">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
            <ShieldAlert className="h-4 w-4" /> ¡Ventana de Contraataque!
          </span>
          <span className="rounded-full bg-[#d62828]/25 px-2.5 py-0.5 font-mono text-xs font-bold">
            {secondsLeft}s
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-[#f6efe4]">{pr.card_name}</h3>
        <p className="mt-1 text-sm text-[#f6efe4]/80">{pr.summary}</p>

        {isTarget ? (
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={() => onAction("resolve_reaction", { decision: "counter" })}
              className="flex-1 rounded-xl bg-[#2a9d8f] py-3 text-xs font-bold text-[#161210] hover:bg-[#38b5a6]"
            >
              🛡️ Usar Amparo (Anular)
            </button>
            <button
              type="button"
              onClick={() => onAction("resolve_reaction", { decision: "accept" })}
              className="flex-1 rounded-xl border border-white/15 bg-[#161210] py-3 text-xs font-bold text-[#f6efe4]/80 hover:border-white/35"
            >
              Aceptar efecto
            </button>
          </div>
        ) : (
          <p className="mt-5 text-center text-xs text-[#f6efe4]/60">
            Esperando respuesta de {targetPlayer?.name || "objetivo"}...
          </p>
        )}
      </div>
    </div>
  );
}
