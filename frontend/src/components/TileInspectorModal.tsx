"use client";

import { Building2, Landmark, X } from "lucide-react";
import { GROUP_COLORS } from "@/lib/board";
import { GameState, Player, Tile } from "@/lib/types";

interface TileInspectorModalProps {
  tile: Tile | null;
  gameState: GameState;
  me: Player;
  onClose: () => void;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function TileInspectorModal({
  tile,
  gameState,
  me,
  onClose,
  onAction,
}: TileInspectorModalProps) {
  if (!tile) return null;

  const own = gameState.ownerships[String(tile.index)];
  const owner = own ? gameState.players.find((p) => p.id === own.owner_id) : undefined;
  const okupa = gameState.okupa_occupations[String(tile.index)];
  const isMine = own?.owner_id === me.id;
  const isMyTurn = gameState.turn_order[gameState.current_turn_index] === me.id;
  const canManage =
    isMine &&
    isMyTurn &&
    (gameState.turn_phase === "awaiting_roll" ||
      gameState.turn_phase === "awaiting_end_turn");

  const barColor = GROUP_COLORS[tile.group] || "#4a4e69";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#211b17] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-3 w-full" style={{ backgroundColor: barColor }} />

        <div className="p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#e09f3e]">
                Casilla #{tile.index}
              </span>
              <h3 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-[#f6efe4]">
                {tile.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[#f6efe4]/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {tile.description && (
            <p className="mt-2 text-xs text-[#f6efe4]/80">{tile.description}</p>
          )}

          {tile.price > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#161210]/75 p-3 text-xs">
              <div>
                <span className="text-[#f6efe4]/55">Precio:</span>{" "}
                <strong className="text-[#e09f3e]">${tile.price}</strong>
              </div>
              <div>
                <span className="text-[#f6efe4]/55">Dueño:</span>{" "}
                <strong className="text-[#f6efe4]">
                  {owner ? owner.name : "Libre"}
                </strong>
              </div>
              {tile.house_cost > 0 && (
                <div>
                  <span className="text-[#f6efe4]/55">Casa:</span>{" "}
                  <strong>${tile.house_cost}</strong>
                </div>
              )}
              {own && (
                <div>
                  <span className="text-[#f6efe4]/55">Estado:</span>{" "}
                  <strong>
                    {own.mortgaged
                      ? "Hipotecada"
                      : own.houses === 5
                      ? "Hotel"
                      : `${own.houses} casa/s`}
                  </strong>
                </div>
              )}
            </div>
          )}

          {tile.rent_levels.length > 0 && (
            <div className="mt-3 rounded-xl border border-white/10 bg-[#161210]/60 p-3 text-[11px]">
              <p className="mb-1.5 font-semibold text-[#e09f3e]">Tabla de Alquileres</p>
              <div className="grid grid-cols-3 gap-1.5 text-[#f6efe4]/80">
                <span>Base: ${tile.rent_levels[0]}</span>
                <span>1 Casa: ${tile.rent_levels[1]}</span>
                <span>2 Casas: ${tile.rent_levels[2]}</span>
                <span>3 Casas: ${tile.rent_levels[3]}</span>
                <span>4 Casas: ${tile.rent_levels[4]}</span>
                <span className="font-bold text-[#e09f3e]">
                  Hotel: ${tile.rent_levels[5]}
                </span>
              </div>
            </div>
          )}

          {okupa && (
            <div className="mt-3 rounded-xl border border-[#d62828]/50 bg-[#d62828]/15 p-3 text-xs text-[#ff8b8b]">
              🏚️ Propiedad tomada por un Okupa ({okupa.turns_remaining} turno/s restante/s). No
              cobra alquiler.
            </div>
          )}

          {canManage && (
            <div className="mt-4 flex flex-wrap gap-2">
              {tile.type === "property" && !own.mortgaged && own.houses < 5 && (
                <button
                  type="button"
                  onClick={() => onAction("build_house", { tile_index: tile.index })}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4f772d] py-2.5 text-xs font-bold text-white hover:bg-[#5f8d38]"
                >
                  <Building2 className="h-4 w-4" /> Construir Casa
                </button>
              )}

              {!own.mortgaged && own.houses === 0 && (
                <button
                  type="button"
                  onClick={() => onAction("mortgage_property", { tile_index: tile.index })}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#161210] py-2.5 text-xs font-bold text-[#f6efe4] hover:border-[#e09f3e]"
                >
                  <Landmark className="h-4 w-4" /> Hipotecar (+${tile.price / 2})
                </button>
              )}

              {own.mortgaged && (
                <button
                  type="button"
                  onClick={() => onAction("unmortgage_property", { tile_index: tile.index })}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2a9d8f] py-2.5 text-xs font-bold text-[#161210] hover:bg-[#38b5a6]"
                >
                  Levantar Hipoteca (${Math.round((tile.price / 2) * 1.1)})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
