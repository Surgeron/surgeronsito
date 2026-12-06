"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { GROUP_COLORS, TOKEN_INFO } from "@/lib/board";
import { GameState, RentPaymentNotice } from "@/lib/types";
import { BOARD_TILES } from "@/lib/board";

interface RentPaymentOverlayProps {
  gameState: GameState;
  playerId: string;
}

export function RentPaymentOverlay({
  gameState,
  playerId,
}: RentPaymentOverlayProps) {
  const notice = gameState.last_rent_payment;
  const lastShownIdRef = useRef<string | null>(notice?.id ?? null);
  const [activeNotice, setActiveNotice] = useState<RentPaymentNotice | null>(null);

  useEffect(() => {
    if (!notice) return;
    if (notice.id === lastShownIdRef.current) return;
    lastShownIdRef.current = notice.id;

    // Solo mostrar a los 2 jugadores involucrados
    if (playerId !== notice.payer_id && playerId !== notice.receiver_id) {
      return;
    }

    setActiveNotice(notice);
    const timer = setTimeout(() => {
      setActiveNotice((cur) => (cur?.id === notice.id ? null : cur));
    }, 1250);

    return () => clearTimeout(timer);
  }, [notice, playerId]);

  if (!activeNotice) return null;

  const payer = gameState.players.find((p) => p.id === activeNotice.payer_id);
  const receiver = gameState.players.find((p) => p.id === activeNotice.receiver_id);
  const tile = BOARD_TILES[activeNotice.tile_index];
  const barColor = GROUP_COLORS[tile?.group || ""] || "#e09f3e";
  const amReceiver = playerId === activeNotice.receiver_id;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="animate-modal-pop w-full max-w-sm overflow-hidden rounded-3xl border border-[#e09f3e]/55 bg-[#211b17]/95 shadow-[0_24px_65px_rgba(0,0,0,0.88)] backdrop-blur">
        <div className="h-2 w-full" style={{ backgroundColor: barColor }} />

        <div className="p-4 text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#e09f3e]">
            {activeNotice.label}
          </span>

          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-white/10 bg-[#161210]/85 p-3">
            {/* Pagador */}
            <div className="min-w-0 text-center">
              <span className="text-2xl">
                {TOKEN_INFO[payer?.token || "llama"]?.emoji || "🎲"}
              </span>
              <p className="mt-0.5 truncate text-[11px] font-semibold text-[#f6efe4]/80">
                {payer?.name || "Pagador"}
              </p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-[#ff7b7b]">
                -${activeNotice.amount}
              </p>
            </div>

            <ArrowRight className="h-5 w-5 text-[#e09f3e]" />

            {/* Receptor */}
            <div className="min-w-0 text-center">
              <span className="text-2xl">
                {TOKEN_INFO[receiver?.token || "diablo"]?.emoji || "🎲"}
              </span>
              <p className="mt-0.5 truncate text-[11px] font-semibold text-[#f6efe4]/80">
                {receiver?.name || "Dueño"}
              </p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-[#52d6c7]">
                +${activeNotice.amount}
              </p>
            </div>
          </div>

          <p
            className={`mt-2.5 text-xs font-extrabold ${
              amReceiver ? "text-[#52d6c7]" : "text-[#ff8b8b]"
            }`}
          >
            {amReceiver
              ? `¡Cobraste +$${activeNotice.amount}!`
              : `Pagaste -$${activeNotice.amount}`}
          </p>
        </div>
      </div>
    </div>
  );
}
