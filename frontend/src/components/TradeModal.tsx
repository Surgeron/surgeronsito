"use client";

import { useState } from "react";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { BOARD_TILES, GROUP_COLORS, TOKEN_INFO } from "@/lib/board";
import { GameState, Player } from "@/lib/types";

interface TradeModalProps {
  open: boolean;
  gameState: GameState;
  me: Player;
  onClose: () => void;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function TradeModal({
  open,
  gameState,
  me,
  onClose,
  onAction,
}: TradeModalProps) {
  const rivals = gameState.players.filter((p) => p.id !== me.id && !p.bankrupt);
  const [targetId, setTargetId] = useState<string>(rivals[0]?.id || "");
  const [offerCash, setOfferCash] = useState<string>("0");
  const [requestCash, setRequestCash] = useState<string>("0");
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);

  const selectedTarget = rivals.find((r) => r.id === targetId) || rivals[0];

  const myTradable = Object.entries(gameState.ownerships)
    .filter(
      ([idx, own]) =>
        own.owner_id === me.id &&
        own.houses === 0 &&
        !gameState.okupa_occupations[idx]
    )
    .map(([idx]) => BOARD_TILES[Number(idx)]);

  const rivalTradable = selectedTarget
    ? Object.entries(gameState.ownerships)
        .filter(
          ([idx, own]) =>
            own.owner_id === selectedTarget.id &&
            own.houses === 0 &&
            !gameState.okupa_occupations[idx]
        )
        .map(([idx]) => BOARD_TILES[Number(idx)])
    : [];

  const toggleTile = (idx: number, list: number[], setList: (v: number[]) => void) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget) return;
    onAction("propose_trade", {
      to_player_id: selectedTarget.id,
      offer_cash: Math.max(0, Number(offerCash) || 0),
      offer_tiles: offerTiles,
      request_cash: Math.max(0, Number(requestCash) || 0),
      request_tiles: requestTiles,
    });
    setOfferTiles([]);
    setRequestTiles([]);
    setOfferCash("0");
    setRequestCash("0");
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#2a9d8f]/45 bg-[#211b17] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-[#2a9d8f]" />
            <h3 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-[#f6efe4]">
              Proponer Intercambio
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#f6efe4]/60 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
              ¿Con quién querés negociar?
            </label>
            <div className="flex flex-wrap gap-2">
              {rivals.map((r) => {
                const active = selectedTarget?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setTargetId(r.id);
                      setRequestTiles([]);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? "border-[#2a9d8f] bg-[#2a9d8f]/20 text-[#f6efe4]"
                        : "border-white/10 bg-[#161210] text-[#f6efe4]/70"
                    }`}
                  >
                    <span>{TOKEN_INFO[r.token]?.emoji}</span>
                    <span>{r.name}</span>
                    <span className="text-[#e09f3e]">(${r.cash})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {/* Lo que ofrecés */}
            <div className="rounded-2xl border border-[#e09f3e]/30 bg-[#161210]/80 p-3">
              <p className="mb-2 text-xs font-bold text-[#e09f3e]">Vos ofrecés:</p>
              <label className="mb-1 block text-[11px] text-[#f6efe4]/60">
                Efectivo (tenés ${me.cash})
              </label>
              <input
                type="number"
                min={0}
                max={me.cash}
                step={50}
                value={offerCash}
                onChange={(e) => setOfferCash(e.target.value)}
                className="mb-2.5 w-full rounded-xl border border-white/10 bg-[#211b17] px-3 py-1.5 text-xs text-[#f6efe4] outline-none focus:border-[#e09f3e]"
              />
              <p className="mb-1 text-[11px] text-[#f6efe4]/60">Tus propiedades:</p>
              <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                {myTradable.length === 0 ? (
                  <p className="text-[11px] text-[#f6efe4]/40">Sin propiedades negociables.</p>
                ) : (
                  myTradable.map((t) => {
                    const checked = offerTiles.includes(t.index);
                    return (
                      <button
                        key={t.index}
                        type="button"
                        onClick={() => toggleTile(t.index, offerTiles, setOfferTiles)}
                        className={`flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                          checked
                            ? "border-[#e09f3e] bg-[#e09f3e]/15 text-[#f6efe4]"
                            : "border-white/5 bg-[#211b17]/60 text-[#f6efe4]/75"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: GROUP_COLORS[t.group] || "#6c757d" }}
                          />
                          <span className="truncate">{t.name}</span>
                        </span>
                        {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#e09f3e]" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Lo que pedís */}
            <div className="rounded-2xl border border-[#2a9d8f]/30 bg-[#161210]/80 p-3">
              <p className="mb-2 text-xs font-bold text-[#2a9d8f]">
                Le pedís a {selectedTarget?.name || "rival"}:
              </p>
              <label className="mb-1 block text-[11px] text-[#f6efe4]/60">
                Efectivo (tiene ${selectedTarget?.cash || 0})
              </label>
              <input
                type="number"
                min={0}
                max={selectedTarget?.cash || 0}
                step={50}
                value={requestCash}
                onChange={(e) => setRequestCash(e.target.value)}
                className="mb-2.5 w-full rounded-xl border border-white/10 bg-[#211b17] px-3 py-1.5 text-xs text-[#f6efe4] outline-none focus:border-[#2a9d8f]"
              />
              <p className="mb-1 text-[11px] text-[#f6efe4]/60">Sus propiedades:</p>
              <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                {rivalTradable.length === 0 ? (
                  <p className="text-[11px] text-[#f6efe4]/40">Sin propiedades negociables.</p>
                ) : (
                  rivalTradable.map((t) => {
                    const checked = requestTiles.includes(t.index);
                    return (
                      <button
                        key={t.index}
                        type="button"
                        onClick={() => toggleTile(t.index, requestTiles, setRequestTiles)}
                        className={`flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                          checked
                            ? "border-[#2a9d8f] bg-[#2a9d8f]/15 text-[#f6efe4]"
                            : "border-white/5 bg-[#211b17]/60 text-[#f6efe4]/75"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: GROUP_COLORS[t.group] || "#6c757d" }}
                          />
                          <span className="truncate">{t.name}</span>
                        </span>
                        {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#2a9d8f]" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-white/10 p-4">
          <button
            type="submit"
            disabled={!selectedTarget}
            className="min-h-[44px] w-full rounded-2xl bg-[#2a9d8f] py-2.5 text-sm font-bold text-[#161210] transition hover:bg-[#38b5a6] disabled:opacity-40"
          >
            Enviar Propuesta de Intercambio
          </button>
        </div>
      </form>
    </div>
  );
}

export function IncomingTradeModal({
  gameState,
  me,
  onAction,
}: {
  gameState: GameState;
  me: Player;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}) {
  const trade = gameState.pending_trade;
  if (!trade) return null;

  const isTarget = trade.to_player_id === me.id;
  const isSender = trade.from_player_id === me.id;
  if (!isTarget && !isSender) return null;

  const sender = gameState.players.find((p) => p.id === trade.from_player_id);
  const receiver = gameState.players.find((p) => p.id === trade.to_player_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="animate-card-flip w-full max-w-md rounded-3xl border border-[#2a9d8f]/55 bg-[#211b17] p-5 shadow-2xl">
        <div className="flex items-center gap-2 text-[#2a9d8f]">
          <ArrowLeftRight className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-widest">
            Propuesta de Intercambio
          </span>
        </div>

        <h3 className="mt-2 text-lg font-bold text-[#f6efe4]">
          {isTarget
            ? `${sender?.name || "Un jugador"} te propone un trato`
            : `Esperando respuesta de ${receiver?.name || "rival"}`}
        </h3>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl border border-[#e09f3e]/30 bg-[#161210] p-3">
            <p className="mb-1.5 font-bold text-[#e09f3e]">
              {sender?.name} da:
            </p>
            {trade.offer_cash > 0 && <p>💵 ${trade.offer_cash}</p>}
            {trade.offer_tiles.map((idx) => (
              <p key={idx} className="truncate">
                🏠 {BOARD_TILES[idx]?.name}
              </p>
            ))}
            {trade.offer_cash === 0 && trade.offer_tiles.length === 0 && (
              <p className="text-[#f6efe4]/45">Nada</p>
            )}
          </div>

          <div className="rounded-2xl border border-[#2a9d8f]/30 bg-[#161210] p-3">
            <p className="mb-1.5 font-bold text-[#2a9d8f]">
              {receiver?.name} da:
            </p>
            {trade.request_cash > 0 && <p>💵 ${trade.request_cash}</p>}
            {trade.request_tiles.map((idx) => (
              <p key={idx} className="truncate">
                🏠 {BOARD_TILES[idx]?.name}
              </p>
            ))}
            {trade.request_cash === 0 && trade.request_tiles.length === 0 && (
              <p className="text-[#f6efe4]/45">Nada</p>
            )}
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          {isTarget ? (
            <>
              <button
                type="button"
                onClick={() => onAction("respond_trade", { accept: true })}
                className="min-h-[44px] flex-1 rounded-2xl bg-[#2a9d8f] py-2.5 text-xs font-bold text-[#161210] hover:bg-[#38b5a6]"
              >
                ✅ Aceptar Trato
              </button>
              <button
                type="button"
                onClick={() => onAction("respond_trade", { accept: false })}
                className="min-h-[44px] flex-1 rounded-2xl border border-white/15 bg-[#161210] py-2.5 text-xs font-bold text-[#ff8b8b] hover:border-[#d62828]"
              >
                ❌ Rechazar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onAction("respond_trade", { accept: false })}
              className="min-h-[42px] w-full rounded-2xl border border-white/15 bg-[#161210] py-2 text-xs font-bold text-[#f6efe4]/80 hover:border-[#d62828]"
            >
              Cancelar Propuesta
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
