"use client";

import { useEffect, useState } from "react";
import { Flame, Laugh, Sparkles, Zap } from "lucide-react";
import { GameState } from "@/lib/types";

interface CardRevealModalProps {
  gameState: GameState;
  playerId: string;
}

export function CardRevealModal({ gameState, playerId }: CardRevealModalProps) {
  const reveal = gameState.last_card_reveal;
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  // Evitar tapar modales críticos de decisión
  const blockedByDecision =
    gameState.turn_phase === "awaiting_buy_decision" ||
    gameState.turn_phase === "awaiting_rent_decision" ||
    gameState.turn_phase === "auction" ||
    gameState.turn_phase === "awaiting_counter_reaction";

  useEffect(() => {
    if (!reveal) return;
    // Si es carta secreta de otro jugador, auto-descartar el aviso rápido en 3.2s
    if (reveal.kind === "special_card" && reveal.player_id !== playerId) {
      const t = setTimeout(() => setDismissedId(reveal.id), 3200);
      return () => clearTimeout(t);
    }
  }, [reveal, playerId]);

  if (!reveal || reveal.id === dismissedId || blockedByDecision) return null;

  // Para carta secreta de un rival, mostrar solo un toast sutil arriba para no interrumpir
  if (reveal.kind === "special_card" && reveal.player_id !== playerId) {
    const drawer = gameState.players.find((p) => p.id === reveal.player_id);
    return (
      <div className="pointer-events-none fixed left-1/2 top-16 z-30 -translate-x-1/2">
        <div className="animate-modal-pop rounded-full border border-[#e09f3e]/45 bg-[#211b17]/95 px-4 py-1.5 text-xs font-semibold text-[#e09f3e] shadow-xl backdrop-blur">
          🃏 {drawer?.name || "Un rival"} robó una Carta Especial secreta
        </div>
      </div>
    );
  }

  const isChaos = reveal.rarity === "chaos";
  const isEvent = reveal.kind === "global_event";
  const isJoke = reveal.kind === "joke";

  const borderClass = isChaos
    ? "border-[#d62828]/70"
    : isEvent
    ? "border-[#48cae4]/65"
    : isJoke
    ? "border-[#e9c46a]/60"
    : "border-[#e09f3e]/65";

  const headerBg = isChaos
    ? "from-[#9b2226] via-[#d62828] to-[#211b17]"
    : isEvent
    ? "from-[#1d3557] via-[#2a9d8f] to-[#211b17]"
    : isJoke
    ? "from-[#bc6c25] via-[#e9c46a]/80 to-[#211b17]"
    : "from-[#c8553d] via-[#e09f3e]/80 to-[#211b17]";

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={() => setDismissedId(reveal.id)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-card-flip relative w-full max-w-sm overflow-hidden rounded-3xl border bg-[#211b17] shadow-[0_24px_70px_rgba(0,0,0,0.9)] ${borderClass}`}
      >
        {/* Cabecera ilustrada */}
        <div
          className={`relative flex h-32 flex-col items-center justify-center overflow-hidden bg-gradient-to-br p-4 text-center ${headerBg}`}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="animate-shimmer h-full w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </div>

          <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-[#161210]/55 text-white shadow-lg">
            {isChaos ? (
              <Flame className="h-8 w-8 text-[#ff8b8b]" />
            ) : isEvent ? (
              <Zap className="h-8 w-8 text-[#48cae4]" />
            ) : isJoke ? (
              <Laugh className="h-8 w-8 text-[#e9c46a]" />
            ) : (
              <Sparkles className="h-8 w-8 text-[#e09f3e]" />
            )}
          </div>
          <span className="relative z-10 mt-2 rounded-full bg-[#161210]/70 px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#f6efe4]">
            {reveal.subtitle} · {reveal.rarity}
          </span>
        </div>

        <div className="p-5 text-center">
          <h3 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-[#f6efe4]">
            {reveal.title}
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#f6efe4]/85">
            {reveal.description}
          </p>

          {reveal.counterweight && (
            <div className="mt-3 rounded-xl border border-[#c8553d]/40 bg-[#c8553d]/10 p-2.5 text-left text-[11px] text-[#ffb5a7]">
              ⚖️ <strong>Contrapeso:</strong> {reveal.counterweight}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDismissedId(reveal.id)}
            className="mt-5 min-h-[44px] w-full rounded-2xl bg-[#e09f3e] py-2.5 text-sm font-bold text-[#161210] transition hover:bg-[#f0b457] active:scale-95"
          >
            ¡Entendido!
          </button>
        </div>
      </div>
    </div>
  );
}
