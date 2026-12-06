"use client";

import { Dices, Flame, Sparkles } from "lucide-react";
import { BOARD_TILES, getTileGridPosition } from "@/lib/board";
import { GameState, Tile } from "@/lib/types";
import { TileCell } from "./TileCell";

interface BoardProps {
  gameState: GameState;
  onSelectTile: (tile: Tile) => void;
}

const LOG_COLORS: Record<string, string> = {
  info: "text-[#f6efe4]/80",
  card: "text-[#e09f3e]",
  event: "text-[#48cae4] font-semibold",
  auction: "text-[#2a9d8f]",
  okupa: "text-[#ff6b6b] font-semibold",
  joke: "text-[#e9c46a] italic",
  danger: "text-[#d62828]",
};

export function Board({ gameState, onSelectTile }: BoardProps) {
  const playerMap = new Map(gameState.players.map((p) => [p.id, p]));
  const currentPid = gameState.turn_order[gameState.current_turn_index];
  const currentPlayer = currentPid ? playerMap.get(currentPid) : undefined;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[820px] rounded-2xl border border-[#e09f3e]/25 bg-[#161210] p-1.5 shadow-2xl">
      <div
        className="grid h-full w-full gap-1"
        style={{
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          gridTemplateRows: "repeat(12, minmax(0, 1fr))",
        }}
      >
        {BOARD_TILES.map((tile) => {
          const { row, col } = getTileGridPosition(tile.index);
          const playersHere = gameState.players.filter(
            (p) => !p.bankrupt && p.position === tile.index
          );
          const own = gameState.ownerships[String(tile.index)];
          const ownerPlayer = own ? playerMap.get(own.owner_id) : undefined;
          const okupa = gameState.okupa_occupations[String(tile.index)];
          const isBlocked = Boolean(gameState.blocked_tiles[String(tile.index)]);
          const isCurrentHighlight =
            currentPlayer?.position === tile.index && !currentPlayer.bankrupt;

          return (
            <TileCell
              key={tile.index}
              tile={tile}
              row={row}
              col={col}
              playersHere={playersHere}
              ownership={own}
              ownerPlayer={ownerPlayer}
              okupa={okupa}
              isBlocked={isBlocked}
              isCurrentHighlight={isCurrentHighlight}
              onSelect={onSelectTile}
            />
          );
        })}

        {/* Centro del tablero (cols 2..11, rows 2..11) */}
        <div
          style={{ gridColumn: "2 / 12", gridRow: "2 / 12" }}
          className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#211b17] via-[#1a1512] to-[#231b16] p-3 sm:p-4"
        >
          {/* Header del centro */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h2 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-[#f6efe4] sm:text-2xl">
                Jujuy<span className="text-[#e09f3e]">Poly</span>
              </h2>
              <p className="text-[11px] text-[#f6efe4]/60">
                Ronda {gameState.round_number} · Turno de{" "}
                <span className="font-semibold text-[#e09f3e]">
                  {currentPlayer?.name || "—"}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              {gameState.settings.chaos_mode && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#d62828]/20 px-2.5 py-1 text-[10px] font-bold text-[#ff7b7b]">
                  <Flame className="h-3 w-3" /> MODO CAOS
                </span>
              )}
              {gameState.settings.free_parking_pot && (
                <div className="flex items-center gap-1.5 rounded-xl border border-[#e09f3e]/35 bg-[#161210]/80 px-3 py-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#e09f3e]" />
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-[#f6efe4]/55">
                      Pozo Peña
                    </span>
                    <span className="text-xs font-bold text-[#e09f3e]">
                      ${gameState.pozo_comunitario}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Evento Global Activo */}
          {gameState.active_global_event && (
            <div className="my-2 rounded-xl border border-[#48cae4]/40 bg-[#48cae4]/10 px-3 py-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#48cae4]">
                <span>⚡ {gameState.active_global_event.name}</span>
                <span>{gameState.active_global_event.rounds_remaining} ronda/s</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#f6efe4]/80">
                {gameState.active_global_event.description}
              </p>
            </div>
          )}

          {/* Dados */}
          <div className="my-2 flex items-center justify-center gap-3">
            <Dices className="h-5 w-5 text-[#e09f3e]/75" />
            <div className="flex gap-2">
              {gameState.last_dice.map((val, idx) => (
                <div
                  key={idx}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e09f3e]/40 bg-[#161210] font-mono text-base font-bold text-[#f6efe4] shadow"
                >
                  {val}
                </div>
              ))}
            </div>
            <span className="text-xs text-[#f6efe4]/60">
              Total: {gameState.last_dice[0] + gameState.last_dice[1]}
            </span>
          </div>

          {/* Feed de Logs en vivo */}
          <div className="flex-1 overflow-y-auto rounded-xl border border-white/10 bg-[#161210]/75 p-2.5">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#f6efe4]/45">
              Bitácora de la Provincia
            </p>
            <div className="space-y-1 text-[11px] leading-snug">
              {[...gameState.logs].reverse().map((log) => (
                <div key={log.id} className={LOG_COLORS[log.kind] || "text-[#f6efe4]/80"}>
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
