"use client";

import { Gavel } from "lucide-react";
import { BOARD_TILES } from "@/lib/board";
import { GameState, Player } from "@/lib/types";

interface AuctionModalProps {
  gameState: GameState;
  me: Player;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function AuctionModal({ gameState, me, onAction }: AuctionModalProps) {
  const auction = gameState.auction;
  if (gameState.turn_phase !== "auction" || !auction) return null;

  const tile = BOARD_TILES[auction.tile_index];
  const leader = gameState.players.find((p) => p.id === auction.highest_bidder_id);
  const amActive = auction.active_bidders.includes(me.id);
  const baseStep = auction.highest_bidder_id ? auction.current_bid : 50;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="animate-modal-pop w-full max-w-md rounded-3xl border border-[#2a9d8f]/50 bg-[#211b17] p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-[#2a9d8f]">
          <Gavel className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-widest">
            Subasta en Vivo
          </span>
        </div>

        <h3 className="mt-2 font-[family-name:var(--font-playfair)] text-2xl font-bold text-[#f6efe4]">
          {tile.name}
        </h3>
        <p className="text-xs text-[#f6efe4]/65">Valor de lista: ${tile.price}</p>

        <div className="my-5 rounded-2xl border border-white/10 bg-[#161210] p-4 text-center">
          <span className="text-[11px] uppercase tracking-wider text-[#f6efe4]/55">
            Oferta Actual
          </span>
          <p className="mt-1 text-3xl font-extrabold text-[#e09f3e]">
            ${auction.current_bid}
          </p>
          <p className="mt-1 text-xs text-[#f6efe4]/75">
            {leader ? `Lidera: ${leader.name}` : "Sin ofertas todavía (mínimo $100)"}
          </p>
        </div>

        {amActive ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {[50, 100, 250].map((inc) => {
                const bid = auction.highest_bidder_id
                  ? auction.current_bid + inc
                  : Math.max(100, baseStep + inc);
                return (
                  <button
                    key={inc}
                    type="button"
                    disabled={me.cash < bid}
                    onClick={() => onAction("place_bid", { amount: bid })}
                    className="rounded-xl bg-[#2a9d8f] py-2.5 text-xs font-bold text-[#161210] hover:bg-[#38b5a6] disabled:opacity-40"
                  >
                    ${bid}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onAction("pass_auction")}
              className="w-full rounded-xl border border-white/15 bg-[#161210] py-2.5 text-xs font-bold text-[#f6efe4]/80 hover:border-[#d62828] hover:text-[#ff7b7b]"
            >
              Pasar / Retirarme
            </button>
          </div>
        ) : (
          <p className="text-center text-xs text-[#f6efe4]/60">
            Ya te retiraste de esta subasta. Esperando que resuelvan los demás...
          </p>
        )}
      </div>
    </div>
  );
}
