"use client";

import { Gavel, Home } from "lucide-react";
import { BOARD_TILES, GROUP_COLORS, TOKEN_INFO } from "@/lib/board";
import { GameState, Player, Tile } from "@/lib/types";

interface PropertyCardModalProps {
  gameState: GameState;
  me: Player;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

function PropertyIllustration({ tile, accent }: { tile: Tile; accent: string }) {
  if (tile.type === "special_hito" && tile.hito_id === "estadio_lobo") {
    return (
      <svg viewBox="0 0 240 90" className="h-24 w-full">
        <defs>
          <linearGradient id="skyLobo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b263b" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect width="240" height="90" fill="url(#skyLobo)" />
        <ellipse cx="120" cy="68" rx="88" ry="18" fill="#2a9d8f" stroke="#f6efe4" strokeWidth="1.5" />
        <path d="M40 58 Q120 26 200 58" fill="none" stroke="#f6efe4" strokeWidth="2.5" opacity="0.8" />
        <circle cx="52" cy="24" r="4" fill="#e9c46a" />
        <circle cx="188" cy="24" r="4" fill="#e9c46a" />
        <text x="120" y="72" textAnchor="middle" fill="#f6efe4" fontSize="11" fontWeight="bold">
          23 DE AGOSTO
        </text>
      </svg>
    );
  }
  if (tile.type === "station") {
    return (
      <svg viewBox="0 0 240 90" className="h-24 w-full">
        <rect width="240" height="90" fill="#1c2541" />
        <path d="M0 72 L60 44 L115 62 L180 34 L240 72 Z" fill="#3a506b" opacity="0.7" />
        <rect x="20" y="72" width="200" height="4" fill="#e09f3e" />
        <rect x="70" y="48" width="100" height="22" rx="6" fill="#f6efe4" />
        <rect x="80" y="54" width="22" height="10" rx="2" fill="#2a9d8f" />
        <rect x="109" y="54" width="22" height="10" rx="2" fill="#2a9d8f" />
        <rect x="138" y="54" width="22" height="10" rx="2" fill="#2a9d8f" />
      </svg>
    );
  }
  if (tile.type === "utility") {
    return (
      <svg viewBox="0 0 240 90" className="h-24 w-full">
        <rect width="240" height="90" fill="#1b262c" />
        <circle cx="120" cy="45" r="28" fill={accent} opacity="0.25" />
        <path d="M126 16 L104 48 L120 48 L112 74 L138 42 L122 42 Z" fill="#e9c46a" />
      </svg>
    );
  }
  // Cerros andinos de los 7 colores
  return (
    <svg viewBox="0 0 240 90" className="h-24 w-full">
      <defs>
        <linearGradient id="skyProp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b1512" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width="240" height="90" fill="url(#skyProp)" />
      <circle cx="195" cy="24" r="12" fill="#e9c46a" opacity="0.85" />
      <path d="M0 90 L48 40 L98 70 L150 28 L202 64 L240 42 L240 90 Z" fill="#8d5524" opacity="0.65" />
      <path d="M0 90 L32 56 L82 82 L132 45 L186 78 L240 54 L240 90 Z" fill={accent} opacity="0.85" />
      <path d="M0 90 L70 68 L140 84 L210 66 L240 80 L240 90 Z" fill="#211b17" opacity="0.85" />
    </svg>
  );
}

export function PropertyCardModal({
  gameState,
  me,
  onAction,
}: PropertyCardModalProps) {
  const isMyTurn = gameState.turn_order[gameState.current_turn_index] === me.id;
  const phase = gameState.turn_phase;

  const isBuyMode =
    isMyTurn && phase === "awaiting_buy_decision" && gameState.pending_buy_tile !== null;
  const isRentMode =
    phase === "awaiting_rent_decision" && gameState.pending_rent?.payer_id === me.id;

  if (!isBuyMode && !isRentMode) return null;

  const tileIndex = isBuyMode
    ? (gameState.pending_buy_tile as number)
    : (gameState.pending_rent?.tile_index as number);
  const tile = BOARD_TILES[tileIndex];
  if (!tile) return null;

  const accent = GROUP_COLORS[tile.group] || "#e09f3e";
  const priceMult = gameState.active_global_event?.event_id === "inflacion" ? 1.3 : 1.0;
  const effectiveBuyPrice = Math.round(tile.price * priceMult);
  const owner = isRentMode
    ? gameState.players.find((p) => p.id === gameState.pending_rent?.owner_id)
    : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div className="animate-card-flip relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#e09f3e]/45 bg-[#211b17] shadow-[0_24px_65px_rgba(0,0,0,0.85)]">
        {/* Arte de la carta */}
        <div className="relative overflow-hidden border-b border-white/10">
          <PropertyIllustration tile={tile} accent={accent} />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="animate-shimmer h-full w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          </div>
          <span
            className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow"
            style={{ backgroundColor: accent }}
          >
            {tile.type === "special_hito"
              ? "Hito Jujeño"
              : tile.type === "station"
              ? "Estación"
              : tile.type === "utility"
              ? "Servicio"
              : tile.group || "Propiedad"}
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-[#161210]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#e09f3e]">
            Casilla #{tile.index}
          </span>
        </div>

        <div className="p-5">
          <h3 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-[#f6efe4]">
            {tile.name}
          </h3>

          {tile.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#f6efe4]/75">
              {tile.description}
            </p>
          )}

          {isBuyMode && (
            <>
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#161210]/80 px-4 py-2.5">
                <span className="text-xs text-[#f6efe4]/65">Precio de escritura</span>
                <span className="text-xl font-extrabold text-[#e09f3e]">
                  ${effectiveBuyPrice}
                </span>
              </div>

              {tile.rent_levels.length > 0 && (
                <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#161210]/55 p-2 text-[10px] text-[#f6efe4]/75">
                  <span>Base: ${tile.rent_levels[0]}</span>
                  <span>1c: ${tile.rent_levels[1]}</span>
                  <span>2c: ${tile.rent_levels[2]}</span>
                  <span>3c: ${tile.rent_levels[3]}</span>
                  <span>4c: ${tile.rent_levels[4]}</span>
                  <span className="font-bold text-[#e09f3e]">
                    Hotel: ${tile.rent_levels[5]}
                  </span>
                </div>
              )}

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  disabled={me.cash < effectiveBuyPrice}
                  onClick={() => onAction("buy_property")}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#2a9d8f] px-3 py-2.5 text-xs font-bold text-[#161210] shadow-lg transition hover:bg-[#38b5a6] active:scale-95 disabled:opacity-40"
                >
                  <Home className="h-4 w-4" /> Comprar (${effectiveBuyPrice})
                </button>
                <button
                  type="button"
                  onClick={() => onAction("decline_property")}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#161210] px-3 py-2.5 text-xs font-bold text-[#f6efe4] transition hover:border-[#e09f3e] active:scale-95"
                >
                  <Gavel className="h-4 w-4" />
                  {gameState.settings.auctions_enabled ? "Subastar" : "Pasar"}
                </button>
              </div>
            </>
          )}

          {isRentMode && gameState.pending_rent && (
            <>
              <div className="mt-3 rounded-2xl border border-[#d62828]/45 bg-[#d62828]/12 p-3.5 text-center">
                <span className="text-[11px] uppercase tracking-wider text-[#ff9b9b]">
                  Propiedad de {TOKEN_INFO[owner?.token || "llama"]?.emoji}{" "}
                  {owner?.name || "Rival"}
                </span>
                <p className="mt-0.5 text-2xl font-extrabold text-[#e09f3e]">
                  Alquiler: ${gameState.pending_rent.amount}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onAction("pay_rent")}
                  className="min-h-[46px] flex-1 rounded-2xl bg-[#e09f3e] px-3 py-2.5 text-xs font-bold text-[#161210] transition hover:bg-[#f0b457] active:scale-95"
                >
                  💰 Pagar ${gameState.pending_rent.amount}
                </button>

                {gameState.pending_rent.can_okupa && (
                  <button
                    type="button"
                    onClick={() => {
                      const card = me.hand.find((c) => c.card_id === "okupa");
                      if (card) onAction("play_card", { card_uid: card.uid });
                    }}
                    className="min-h-[46px] flex-1 rounded-2xl bg-[#d62828] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#e63946] active:scale-95"
                  >
                    🏚️ Usar Okupa
                  </button>
                )}

                {gameState.pending_rent.can_mega_okupa && (
                  <button
                    type="button"
                    onClick={() => {
                      const card = me.hand.find((c) => c.card_id === "mega_okupa");
                      if (card) onAction("play_card", { card_uid: card.uid });
                    }}
                    className="min-h-[46px] flex-1 rounded-2xl bg-[#9b2226] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#ae2012] active:scale-95"
                  >
                    🔥 MEGA OKUPA
                  </button>
                )}

                {gameState.pending_rent.can_amparo && (
                  <button
                    type="button"
                    onClick={() => {
                      const card = me.hand.find((c) => c.card_id === "amparo");
                      if (card) onAction("play_card", { card_uid: card.uid });
                    }}
                    className="min-h-[46px] flex-1 rounded-2xl bg-[#2a9d8f] px-3 py-2.5 text-xs font-bold text-[#161210] transition hover:bg-[#38b5a6] active:scale-95"
                  >
                    🛡️ Usar Amparo
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
