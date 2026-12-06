"use client";

import { useState } from "react";
import { Building2, Landmark, ShieldAlert, Sparkles, X } from "lucide-react";
import { BOARD_TILES, GROUP_COLORS } from "@/lib/board";
import { GameState, Player } from "@/lib/types";
import { HandPanel } from "./HandPanel";

interface ManageModalProps {
  open: boolean;
  gameState: GameState;
  me: Player;
  onClose: () => void;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function ManageModal({
  open,
  gameState,
  me,
  onClose,
  onAction,
}: ManageModalProps) {
  const [tab, setTab] = useState<"props" | "powers">("props");

  if (!open) return null;

  const isMyTurn = gameState.turn_order[gameState.current_turn_index] === me.id;
  const canManage =
    isMyTurn &&
    (gameState.turn_phase === "awaiting_roll" ||
      gameState.turn_phase === "awaiting_end_turn");

  const myProps = Object.entries(gameState.ownerships)
    .filter(([, own]) => own.owner_id === me.id)
    .map(([idx, own]) => ({ tile: BOARD_TILES[Number(idx)], own }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop flex max-h-[84dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#e09f3e]/35 bg-[#211b17] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <h3 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-[#f6efe4]">
            Administrar Propiedades y Poderes
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#f6efe4]/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-white/10 bg-[#1a1512] p-2">
          <button
            type="button"
            onClick={() => setTab("props")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              tab === "props"
                ? "bg-[#e09f3e] text-[#161210]"
                : "text-[#f6efe4]/70 hover:bg-white/5"
            }`}
          >
            <Building2 className="h-4 w-4" /> Propiedades ({myProps.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("powers")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              tab === "powers"
                ? "bg-[#2a9d8f] text-[#161210]"
                : "text-[#f6efe4]/70 hover:bg-white/5"
            }`}
          >
            <Sparkles className="h-4 w-4" /> Poderes ({me.hand.length}/2)
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === "props" ? (
            myProps.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 py-10 text-center text-xs text-[#f6efe4]/50">
                Todavía no tenés propiedades. ¡Comprá o ganá una subasta!
              </p>
            ) : (
              <div className="space-y-2.5">
                {myProps.map(({ tile, own }) => {
                  const occ = gameState.okupa_occupations[String(tile.index)];
                  const color = GROUP_COLORS[tile.group] || "#4a4e69";
                  return (
                    <div
                      key={tile.index}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-[#161210]/85"
                    >
                      <div className="h-1.5 w-full" style={{ backgroundColor: color }} />
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#f6efe4]">{tile.name}</p>
                            <p className="text-[11px] text-[#f6efe4]/60">
                              {own.mortgaged
                                ? "Hipotecada"
                                : own.houses === 5
                                ? "Hotel"
                                : own.houses > 0
                                ? `${own.houses} casa/s`
                                : "Sin construcciones"}{" "}
                              · Valor ${tile.price}
                            </p>
                          </div>
                          {occ && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#d62828]/25 px-2 py-0.5 text-[10px] font-bold text-[#ff8b8b]">
                              <ShieldAlert className="h-3 w-3" /> OKUPA ({occ.turns_remaining}t)
                            </span>
                          )}
                        </div>

                        {canManage && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {tile.type === "property" &&
                              !own.mortgaged &&
                              !occ &&
                              own.houses < 5 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAction("build_house", { tile_index: tile.index })
                                  }
                                  className="flex items-center gap-1 rounded-lg bg-[#4f772d] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#5f8d38]"
                                >
                                  <Building2 className="h-3.5 w-3.5" /> +Casa (${tile.house_cost})
                                </button>
                              )}

                            {!own.mortgaged && own.houses === 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAction("mortgage_property", { tile_index: tile.index })
                                }
                                className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#211b17] px-2.5 py-1.5 text-[11px] font-bold text-[#f6efe4] hover:border-[#e09f3e]"
                              >
                                <Landmark className="h-3.5 w-3.5" /> Hipotecar (+${tile.price / 2})
                              </button>
                            )}

                            {own.mortgaged && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAction("unmortgage_property", { tile_index: tile.index })
                                }
                                className="rounded-lg bg-[#2a9d8f] px-2.5 py-1.5 text-[11px] font-bold text-[#161210] hover:bg-[#38b5a6]"
                              >
                                Levantar (${Math.round((tile.price / 2) * 1.1)})
                              </button>
                            )}

                            {occ && (
                              <>
                                <button
                                  type="button"
                                  disabled={me.cash < 300}
                                  onClick={() =>
                                    onAction("evict_okupa", {
                                      tile_index: tile.index,
                                      method: "pay",
                                    })
                                  }
                                  className="rounded-lg bg-[#d62828] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                                >
                                  Desalojar ($300)
                                </button>
                                <button
                                  type="button"
                                  disabled={me.eviction_attempted_this_turn}
                                  onClick={() =>
                                    onAction("evict_okupa", {
                                      tile_index: tile.index,
                                      method: "roll",
                                    })
                                  }
                                  className="rounded-lg border border-white/20 bg-[#211b17] px-2.5 py-1.5 text-[11px] font-bold text-[#f6efe4] disabled:opacity-40"
                                >
                                  Dados (8+)
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <HandPanel gameState={gameState} me={me} embedded onAction={onAction} />
          )}
        </div>
      </div>
    </div>
  );
}
