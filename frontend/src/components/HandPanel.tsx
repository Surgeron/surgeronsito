"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { BOARD_TILES } from "@/lib/board";
import { GameState, Player, SpecialCardInstance } from "@/lib/types";

interface HandPanelProps {
  gameState: GameState;
  me: Player;
  embedded?: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const RARITY_BADGE: Record<string, string> = {
  normal: "bg-white/10 text-[#f6efe4]",
  epic: "bg-[#2a9d8f]/25 text-[#52d6c7]",
  mythic: "bg-[#e09f3e]/25 text-[#e09f3e]",
  chaos: "bg-[#d62828]/30 text-[#ff7b7b]",
};

export function HandPanel({
  gameState,
  me,
  embedded = false,
  onAction,
}: HandPanelProps) {
  const [selectedCard, setSelectedCard] = useState<SpecialCardInstance | null>(null);
  const [targetPlayerId, setTargetPlayerId] = useState<string>("");
  const [targetTileIdx, setTargetTileIdx] = useState<string>("");
  const [ownTileIdx, setOwnTileIdx] = useState<string>("");

  const isMyTurn = gameState.turn_order[gameState.current_turn_index] === me.id;
  const canPlayTurnCard =
    isMyTurn &&
    !me.played_card_this_turn &&
    (gameState.turn_phase === "awaiting_roll" ||
      gameState.turn_phase === "awaiting_end_turn");

  const rivals = gameState.players.filter((p) => p.id !== me.id && !p.bankrupt);
  const myProperties = Object.entries(gameState.ownerships)
    .filter(([, own]) => own.owner_id === me.id)
    .map(([idx]) => BOARD_TILES[Number(idx)]);

  const rivalProperties = Object.entries(gameState.ownerships)
    .filter(([, own]) => own.owner_id !== me.id)
    .map(([idx]) => BOARD_TILES[Number(idx)]);

  const handleTriggerCard = (card: SpecialCardInstance) => {
    if (
      card.requires_target_player ||
      card.requires_target_tile ||
      card.requires_own_tile
    ) {
      setSelectedCard(card);
      setTargetPlayerId(rivals[0]?.id || "");
      setOwnTileIdx(myProperties[0] ? String(myProperties[0].index) : "");
      if (card.card_id === "corte_rn9") {
        setTargetTileIdx("4");
      } else {
        setTargetTileIdx(rivalProperties[0] ? String(rivalProperties[0].index) : "");
      }
      return;
    }
    onAction("play_card", { card_uid: card.uid });
  };

  const confirmTargetedCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard) return;
    onAction("play_card", {
      card_uid: selectedCard.uid,
      target_player_id: selectedCard.requires_target_player ? targetPlayerId : undefined,
      target_tile_index: selectedCard.requires_target_tile
        ? Number(targetTileIdx)
        : undefined,
      own_tile_index: selectedCard.requires_own_tile ? Number(ownTileIdx) : undefined,
    });
    setSelectedCard(null);
  };

  return (
    <div
      className={
        embedded
          ? "flex flex-col"
          : "rounded-2xl border border-white/10 bg-[#211b17]/95 p-4 shadow-xl"
      }
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#e09f3e]">
          <Sparkles className="h-3.5 w-3.5" /> Mano Táctica ({me.hand.length}/2)
        </span>
        {me.played_card_this_turn && (
          <span className="text-[10px] text-[#f6efe4]/50">Ya jugaste 1 este turno</span>
        )}
      </div>

      {me.hand.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 py-4 text-center text-xs text-[#f6efe4]/45">
          Sin cartas especiales. Caé en casillas &ldquo;Carta Rota&rdquo; para robar.
        </p>
      ) : (
        <div className="space-y-2.5">
          {me.hand.map((card) => {
            const playable = card.timing === "turn" && canPlayTurnCard;
            return (
              <div
                key={card.uid}
                className="rounded-xl border border-white/10 bg-[#161210]/80 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        RARITY_BADGE[card.rarity] || RARITY_BADGE.normal
                      }`}
                    >
                      {card.rarity}
                    </span>
                    <h4 className="mt-1 text-sm font-bold text-[#f6efe4]">{card.name}</h4>
                  </div>
                  {card.timing === "turn" ? (
                    <button
                      type="button"
                      disabled={!playable}
                      onClick={() => handleTriggerCard(card)}
                      className="shrink-0 rounded-lg bg-[#e09f3e] px-3 py-1.5 text-[11px] font-bold text-[#161210] hover:bg-[#f0b457] disabled:opacity-35"
                    >
                      Jugar
                    </button>
                  ) : (
                    <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-[#f6efe4]/60">
                      {card.timing === "rent_decision" ? "Al caer en rival" : "Reacción"}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-[#f6efe4]/80">{card.description}</p>
                <p className="mt-1 text-[10px] text-[#c8553d]">
                  ⚖️ Contrapeso: {card.counterweight}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal para elegir objetivo de carta */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={confirmTargetedCard}
            className="w-full max-w-md rounded-2xl border border-[#e09f3e]/40 bg-[#211b17] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#f6efe4]">{selectedCard.name}</h3>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="text-[#f6efe4]/60 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedCard.requires_target_player && (
              <div className="mb-3">
                <label className="mb-1 block text-xs font-semibold text-[#f6efe4]/75">
                  Jugador Objetivo
                </label>
                <select
                  value={targetPlayerId}
                  onChange={(e) => setTargetPlayerId(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#161210] px-3 py-2 text-sm text-[#f6efe4]"
                >
                  {rivals.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (casilla {r.position})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedCard.requires_own_tile && (
              <div className="mb-3">
                <label className="mb-1 block text-xs font-semibold text-[#f6efe4]/75">
                  Tu Propiedad a Entregar
                </label>
                <select
                  value={ownTileIdx}
                  onChange={(e) => setOwnTileIdx(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#161210] px-3 py-2 text-sm text-[#f6efe4]"
                >
                  {myProperties.map((t) => (
                    <option key={t.index} value={t.index}>
                      {t.name} (${t.price})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedCard.requires_target_tile && (
              <div className="mb-4">
                <label className="mb-1 block text-xs font-semibold text-[#f6efe4]/75">
                  {selectedCard.card_id === "corte_rn9"
                    ? "Casilla a Bloquear"
                    : "Propiedad Rival Objetivo"}
                </label>
                <select
                  value={targetTileIdx}
                  onChange={(e) => setTargetTileIdx(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#161210] px-3 py-2 text-sm text-[#f6efe4]"
                >
                  {(selectedCard.card_id === "corte_rn9"
                    ? BOARD_TILES.filter((t) => t.index !== 0 && t.index !== 11)
                    : rivalProperties
                  ).map((t) => (
                    <option key={t.index} value={t.index}>
                      #{t.index} · {t.name} {t.price > 0 ? `($${t.price})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#e09f3e] py-2.5 text-sm font-bold text-[#161210] hover:bg-[#f0b457]"
            >
              Confirmar Jugada
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
