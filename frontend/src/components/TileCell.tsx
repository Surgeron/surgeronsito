"use client";

import { GROUP_COLORS, TOKEN_INFO } from "@/lib/board";
import { OkupaStatus, Player, PropertyOwnership, Tile } from "@/lib/types";

interface TileCellProps {
  tile: Tile;
  row: number;
  col: number;
  playersHere: Player[];
  ownership?: PropertyOwnership;
  ownerPlayer?: Player;
  okupa?: OkupaStatus;
  isBlocked: boolean;
  isCurrentHighlight: boolean;
  onSelect: (tile: Tile) => void;
}

function tileEmoji(tile: Tile): string {
  switch (tile.type) {
    case "corner_go":
      return "🏁";
    case "corner_jail":
      return "🚓";
    case "corner_free_parking":
      return "🎉";
    case "corner_go_to_jail":
      return "🚧";
    case "station":
      return "🚆";
    case "utility":
      return "⚡";
    case "tax":
      return "💸";
    case "joke_card":
      return "😂";
    case "special_card":
      return "🃏";
    case "global_event":
      return "🌋";
    case "special_hito":
      return tile.hito_id === "estadio_lobo"
        ? "🏟️"
        : tile.hito_id === "feria_perico"
        ? "🛒"
        : "🌾";
    default:
      return "";
  }
}

export function TileCell({
  tile,
  row,
  col,
  playersHere,
  ownership,
  ownerPlayer,
  okupa,
  isBlocked,
  isCurrentHighlight,
  onSelect,
}: TileCellProps) {
  const barColor = GROUP_COLORS[tile.group];
  const ownerColor = ownerPlayer
    ? TOKEN_INFO[ownerPlayer.token]?.color || "#e09f3e"
    : undefined;
  const isCorner =
    tile.type === "corner_go" ||
    tile.type === "corner_jail" ||
    tile.type === "corner_free_parking" ||
    tile.type === "corner_go_to_jail";

  return (
    <button
      type="button"
      onClick={() => onSelect(tile)}
      style={{
        gridRow: row,
        gridColumn: col,
        borderColor: isCurrentHighlight
          ? "#e09f3e"
          : ownerColor
          ? `${ownerColor}99`
          : "rgba(255,255,255,0.1)",
      }}
      className={`group relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-md border bg-[#211b17] p-1 text-left transition hover:z-20 hover:scale-[1.04] hover:border-[#e09f3e] ${
        isCorner ? "bg-[#2a211b]" : ""
      } ${ownership?.mortgaged ? "opacity-55" : ""}`}
    >
      {/* Franja superior de grupo */}
      {barColor ? (
        <div
          className="h-1.5 w-full shrink-0 rounded-xs"
          style={{ backgroundColor: barColor }}
        />
      ) : (
        <div className="h-1 w-full shrink-0" />
      )}

      {/* Nombre e icono */}
      <div className="my-0.5 flex min-w-0 flex-1 flex-col items-center justify-center px-0.5 text-center">
        {tileEmoji(tile) && (
          <span className="text-[11px] leading-none sm:text-xs">{tileEmoji(tile)}</span>
        )}
        <span className="mt-0.5 line-clamp-2 w-full text-[8px] font-semibold leading-[1.05] text-[#f6efe4] sm:text-[9px]">
          {tile.name}
        </span>
      </div>

      {/* Precio o casas */}
      <div className="flex w-full items-center justify-between gap-0.5 px-0.5">
        {tile.price > 0 ? (
          <span className="text-[8px] font-medium text-[#e09f3e]/90">
            ${tile.price}
          </span>
        ) : tile.tax_amount > 0 ? (
          <span className="text-[8px] font-medium text-[#d62828]">
            -${tile.tax_amount}
          </span>
        ) : (
          <span />
        )}

        {ownership && ownership.houses > 0 && (
          <span className="rounded bg-[#4f772d] px-1 text-[8px] font-bold text-white">
            {ownership.houses === 5 ? "H" : `${ownership.houses}c`}
          </span>
        )}
      </div>

      {/* Borde / punto de dueño */}
      {ownerPlayer && (
        <span
          className="absolute right-1 top-2.5 h-2 w-2 rounded-full ring-1 ring-black/60"
          style={{ backgroundColor: ownerColor }}
          title={`Dueño: ${ownerPlayer.name}`}
        />
      )}

      {/* Insignias de estado especial */}
      {okupa && (
        <span className="absolute left-0.5 top-2 rounded bg-[#d62828] px-1 text-[7px] font-extrabold uppercase text-white shadow">
          OKUPA
        </span>
      )}
      {isBlocked && (
        <span className="absolute right-0.5 bottom-4 rounded bg-[#f77f00] px-1 text-[7px] font-extrabold uppercase text-black shadow">
          CORTE
        </span>
      )}

      {/* Fichas de jugadores parados acá */}
      {playersHere.length > 0 && (
        <div className="absolute inset-x-0.5 bottom-3 flex flex-wrap justify-center gap-0.5 pointer-events-none">
          {playersHere.map((pl) => (
            <span
              key={pl.id}
              title={pl.name}
              className="flex h-4 w-4 items-center justify-center rounded-full border border-white/60 bg-[#161210]/90 text-[10px] shadow"
            >
              {TOKEN_INFO[pl.token]?.emoji || "🎲"}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}
