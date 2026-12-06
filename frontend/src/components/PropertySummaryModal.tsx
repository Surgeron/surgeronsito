"use client";

import { MapPin, X } from "lucide-react";
import { BOARD_TILES, GROUP_COLORS, TOKEN_INFO } from "@/lib/board";
import { GameState, Tile } from "@/lib/types";

interface PropertySummaryModalProps {
  open: boolean;
  gameState: GameState;
  onClose: () => void;
  onJumpToTile: (tile: Tile) => void;
}

const GROUP_ORDER = [
  { key: "hito", label: "Hitos Jujeños" },
  { key: "estacion", label: "Estaciones" },
  { key: "servicio", label: "Servicios" },
  { key: "marron", label: "Marrón" },
  { key: "celeste", label: "Celeste" },
  { key: "rosa", label: "Rosa (Yungas)" },
  { key: "naranja", label: "Naranja (Puna)" },
  { key: "rojo", label: "Rojo (Capital)" },
  { key: "amarillo", label: "Amarillo (Valles)" },
  { key: "verde", label: "Verde (Quebrada)" },
  { key: "azul", label: "Azul (Top)" },
];

export function PropertySummaryModal({
  open,
  gameState,
  onClose,
  onJumpToTile,
}: PropertySummaryModalProps) {
  if (!open) return null;

  const playerMap = new Map(gameState.players.map((p) => [p.id, p]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#e09f3e]/35 bg-[#211b17] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-[#f6efe4]">
              Resumen de Propiedades
            </h3>
            <p className="text-[11px] text-[#f6efe4]/60">
              Tocá cualquier lugar para enfocarlo en el tablero
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#f6efe4]/60 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 grid gap-3 overflow-y-auto p-4 sm:grid-cols-2">
          {GROUP_ORDER.map((grp) => {
            const tiles = BOARD_TILES.filter((t) => t.group === grp.key);
            if (tiles.length === 0) return null;
            const color = GROUP_COLORS[grp.key] || "#6c757d";

            return (
              <div
                key={grp.key}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#161210]/85"
              >
                <div
                  className="flex items-center justify-between px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: color }}
                >
                  <span>{grp.label}</span>
                  <span>{tiles.length}</span>
                </div>
                <div className="divide-y divide-white/5 p-2">
                  {tiles.map((t) => {
                    const own = gameState.ownerships[String(t.index)];
                    const owner = own ? playerMap.get(own.owner_id) : undefined;
                    const occ = gameState.okupa_occupations[String(t.index)];
                    return (
                      <button
                        key={t.index}
                        type="button"
                        onClick={() => {
                          onJumpToTile(t);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-white/5"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <MapPin className="h-3 w-3 shrink-0 text-[#f6efe4]/40" />
                          <span className="truncate font-medium text-[#f6efe4]">
                            {t.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px]">
                          {occ ? (
                            <span className="rounded bg-[#d62828]/30 px-1.5 py-0.5 font-bold text-[#ff8b8b]">
                              OKUPA
                            </span>
                          ) : owner ? (
                            <span className="font-semibold text-[#e09f3e]">
                              {TOKEN_INFO[owner.token]?.emoji} {owner.name}
                              {own.houses > 0
                                ? ` (${own.houses === 5 ? "H" : `${own.houses}c`})`
                                : ""}
                              {own.mortgaged ? " [Hip.]" : ""}
                            </span>
                          ) : (
                            <span className="text-[#f6efe4]/45">${t.price}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
