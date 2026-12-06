"use client";

import { Dices, Gavel, Home, KeyRound, ShieldAlert, SkipForward, Trophy } from "lucide-react";
import { BOARD_TILES } from "@/lib/board";
import { GameState, Player } from "@/lib/types";

interface ActionPanelProps {
  gameState: GameState;
  me: Player;
  compact?: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function ActionPanel({
  gameState,
  me,
  compact = false,
  onAction,
}: ActionPanelProps) {
  const currentPid = gameState.turn_order[gameState.current_turn_index];
  const isMyTurn = currentPid === me.id;
  const currentPlayer = gameState.players.find((p) => p.id === currentPid);
  const phase = gameState.turn_phase;
  const myTile = BOARD_TILES[me.position];

  if (phase === "game_over") {
    const winner = gameState.players.find((p) => p.id === gameState.winner_id);
    return (
      <div className="rounded-2xl border border-[#e09f3e]/50 bg-[#211b17] p-3 text-center">
        <Trophy className="mx-auto h-7 w-7 text-[#e09f3e]" />
        <h3 className="mt-1 text-base font-bold text-[#f6efe4]">
          ¡{winner?.name || "Ganador"} conquistó Jujuy!
        </h3>
        <p className="text-[11px] text-[#f6efe4]/65">Partida finalizada.</p>
      </div>
    );
  }

  const pendingTile =
    gameState.pending_buy_tile !== null ? BOARD_TILES[gameState.pending_buy_tile] : null;
  const priceMult =
    gameState.active_global_event?.event_id === "inflacion" ? 1.3 : 1.0;
  const effectiveBuyPrice = pendingTile
    ? Math.round(pendingTile.price * priceMult)
    : 0;

  const myOccupiedTiles = Object.values(gameState.okupa_occupations).filter(
    (occ) => gameState.ownerships[String(occ.tile_index)]?.owner_id === me.id
  );

  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#211b17]/95 shadow-xl ${
        compact ? "p-2.5" : "p-3"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="truncate text-[#f6efe4]/75">
          📍 <strong className="text-[#f6efe4]">{myTile?.name}</strong>
        </span>
        <span
          className={`shrink-0 font-bold ${
            isMyTurn ? "text-[#2a9d8f]" : "text-[#f6efe4]/55"
          }`}
        >
          {isMyTurn ? "🟢 Tu turno" : `⏳ ${currentPlayer?.name || "—"}`}
        </span>
      </div>

      {/* Decisión de alquiler */}
      {phase === "awaiting_rent_decision" &&
        gameState.pending_rent?.payer_id === me.id && (
          <div className="space-y-2 rounded-xl border border-[#d62828]/40 bg-[#d62828]/10 p-2.5">
            <p className="text-xs text-[#f6efe4]">
              Caíste en{" "}
              <strong>{BOARD_TILES[gameState.pending_rent.tile_index]?.name}</strong> ·
              Alquiler:{" "}
              <strong className="text-[#e09f3e]">${gameState.pending_rent.amount}</strong>
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onAction("pay_rent")}
                className="min-h-[42px] flex-1 rounded-xl bg-[#e09f3e] px-3 py-2 text-xs font-bold text-[#161210] hover:bg-[#eab157]"
              >
                Pagar ${gameState.pending_rent.amount}
              </button>

              {gameState.pending_rent.can_okupa && (
                <button
                  type="button"
                  onClick={() => {
                    const card = me.hand.find((c) => c.card_id === "okupa");
                    if (card) onAction("play_card", { card_uid: card.uid });
                  }}
                  className="min-h-[42px] flex-1 rounded-xl bg-[#d62828] px-3 py-2 text-xs font-bold text-white hover:bg-[#e63946]"
                >
                  🏚️ Okupa
                </button>
              )}

              {gameState.pending_rent.can_mega_okupa && (
                <button
                  type="button"
                  onClick={() => {
                    const card = me.hand.find((c) => c.card_id === "mega_okupa");
                    if (card) onAction("play_card", { card_uid: card.uid });
                  }}
                  className="min-h-[42px] flex-1 rounded-xl bg-[#9b2226] px-3 py-2 text-xs font-bold text-white hover:bg-[#ae2012]"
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
                  className="min-h-[42px] flex-1 rounded-xl bg-[#2a9d8f] px-3 py-2 text-xs font-bold text-[#161210] hover:bg-[#38b5a6]"
                >
                  🛡️ Amparo
                </button>
              )}
            </div>
          </div>
        )}

      {/* Decisión de compra */}
      {isMyTurn && phase === "awaiting_buy_decision" && pendingTile && (
        <div className="space-y-2 rounded-xl border border-[#e09f3e]/40 bg-[#e09f3e]/10 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-bold text-[#f6efe4]">
              {pendingTile.name}
            </p>
            <span className="shrink-0 rounded-lg bg-[#161210] px-2 py-0.5 text-xs font-bold text-[#e09f3e]">
              ${effectiveBuyPrice}
            </span>
          </div>
          {!compact && pendingTile.description && (
            <p className="text-[11px] leading-snug text-[#f6efe4]/70">
              {pendingTile.description}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={me.cash < effectiveBuyPrice}
              onClick={() => onAction("buy_property")}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2a9d8f] py-2 text-xs font-bold text-[#161210] hover:bg-[#38b5a6] disabled:opacity-40"
            >
              <Home className="h-4 w-4" /> Comprar (${effectiveBuyPrice})
            </button>
            <button
              type="button"
              onClick={() => onAction("decline_property")}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#161210] py-2 text-xs font-bold text-[#f6efe4] hover:border-[#e09f3e]"
            >
              <Gavel className="h-4 w-4" />
              {gameState.settings.auctions_enabled ? "Subastar" : "Pasar"}
            </button>
          </div>
        </div>
      )}

      {/* Acciones principales de turno */}
      {isMyTurn && phase === "awaiting_roll" && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onAction("roll_dice")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#e09f3e] py-2.5 text-sm font-bold text-[#161210] transition hover:bg-[#f0b457] active:scale-[0.99]"
          >
            <Dices className="h-5 w-5" />
            {me.okupa_turns > 0
              ? `Pasar turno Okupa (${me.okupa_turns})`
              : "Tirar Dados"}
          </button>

          {me.in_jail && (
            <button
              type="button"
              disabled={me.cash < 500}
              onClick={() => onAction("pay_jail_bail")}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#2a9d8f]/60 bg-[#2a9d8f]/15 px-3 py-2.5 text-xs font-bold text-[#2a9d8f] hover:bg-[#2a9d8f]/25 disabled:opacity-40"
            >
              <KeyRound className="h-4 w-4" /> Fianza ($500)
            </button>
          )}
        </div>
      )}

      {isMyTurn && phase === "awaiting_end_turn" && (
        <button
          type="button"
          onClick={() => onAction("end_turn")}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2a9d8f] py-2.5 text-sm font-bold text-[#161210] transition hover:bg-[#38b5a6] active:scale-[0.99]"
        >
          <SkipForward className="h-4 w-4" />
          {gameState.doubles_streak > 0 && !me.in_jail && me.okupa_tile === null
            ? "Tirar de nuevo (¡Dobles!)"
            : "Terminar Turno"}
        </button>
      )}

      {!isMyTurn &&
        phase !== "awaiting_rent_decision" &&
        phase !== "auction" &&
        phase !== "awaiting_counter_reaction" && (
          <p className="py-1 text-center text-[11px] text-[#f6efe4]/55">
            Tocá una casilla para inspeccionar o arrastrá el tablero.
          </p>
        )}

      {/* Alerta rápida si tenés propiedades tomadas por un Okupa */}
      {isMyTurn &&
        (phase === "awaiting_roll" || phase === "awaiting_end_turn") &&
        myOccupiedTiles.length > 0 && (
          <div className="mt-2 space-y-1.5 rounded-xl border border-[#d62828]/40 bg-[#d62828]/10 p-2.5">
            {myOccupiedTiles.map((occ) => {
              const t = BOARD_TILES[occ.tile_index];
              const squatter = gameState.players.find((p) => p.id === occ.squatter_id);
              return (
                <div key={occ.tile_index} className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#ff8b8b]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    {squatter?.name} okupa {t.name} ({occ.turns_remaining}t)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={me.cash < 300}
                      onClick={() =>
                        onAction("evict_okupa", { tile_index: occ.tile_index, method: "pay" })
                      }
                      className="flex-1 rounded-lg bg-[#d62828] py-1.5 text-[11px] font-bold text-white hover:bg-[#e63946] disabled:opacity-40"
                    >
                      Desalojar ($300)
                    </button>
                    <button
                      type="button"
                      disabled={me.eviction_attempted_this_turn}
                      onClick={() =>
                        onAction("evict_okupa", { tile_index: occ.tile_index, method: "roll" })
                      }
                      className="flex-1 rounded-lg border border-white/20 bg-[#161210] py-1.5 text-[11px] font-bold text-[#f6efe4] hover:border-[#e09f3e] disabled:opacity-40"
                    >
                      Dados (8+)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
