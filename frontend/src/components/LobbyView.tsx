"use client";

import { useState } from "react";
import { Check, Copy, Flame, Gavel, Play, Sparkles } from "lucide-react";
import { TOKEN_INFO } from "@/lib/board";
import { GameState, RoomSettings } from "@/lib/types";

interface LobbyViewProps {
  gameState: GameState;
  playerId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function LobbyView({ gameState, playerId, onAction }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const isHost = gameState.host_id === playerId;
  const { settings } = gameState;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(gameState.room_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failures
    }
  };

  const toggleSetting = (key: keyof RoomSettings, value: boolean) => {
    if (!isHost) return;
    onAction("update_settings", {
      settings: { ...settings, [key]: value },
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="rounded-3xl border border-[#e09f3e]/30 bg-[#211b17]/95 p-6 shadow-2xl sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#e09f3e]">
              Sala de espera · JujuyPoly
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-3xl font-bold text-[#f6efe4]">
              Esperando a la banda
            </h1>
          </div>

          <button
            type="button"
            onClick={copyCode}
            className="flex items-center gap-3 rounded-2xl border border-[#e09f3e]/40 bg-[#161210] px-5 py-3 transition hover:border-[#e09f3e]"
          >
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#f6efe4]/55">
                Código de Sala
              </span>
              <span className="font-mono text-2xl font-bold tracking-[0.22em] text-[#e09f3e]">
                {gameState.room_code}
              </span>
            </div>
            {copied ? (
              <Check className="h-5 w-5 text-[#2a9d8f]" />
            ) : (
              <Copy className="h-5 w-5 text-[#f6efe4]/70" />
            )}
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {/* Jugadores */}
          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/65">
              Jugadores ({gameState.players.length}/{settings.max_players})
            </h2>
            <div className="space-y-2.5">
              {gameState.players.map((p) => {
                const tok = TOKEN_INFO[p.token] || TOKEN_INFO.llama;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#161210]/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{tok.emoji}</span>
                      <div>
                        <p className="text-sm font-semibold text-[#f6efe4]">
                          {p.name}
                          {p.id === playerId && (
                            <span className="ml-2 text-xs text-[#2a9d8f]">(Vos)</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#f6efe4]/55">{tok.label}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.id === gameState.host_id && (
                        <span className="rounded-full bg-[#e09f3e]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#e09f3e]">
                          HOST
                        </span>
                      )}
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          p.connected ? "bg-[#2a9d8f]" : "bg-[#d62828]"
                        }`}
                        title={p.connected ? "Conectado" : "Desconectado"}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reglas de Casa */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#161210]/70 p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#e09f3e]">
                  Reglas de Casa
                </h2>
                {!isHost && (
                  <span className="text-[11px] text-[#f6efe4]/50">Solo edita el host</span>
                )}
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#211b17]/60 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#e09f3e]" />
                  <span>
                    <strong className="block text-xs text-[#f6efe4]">Pozo Comunitario</strong>
                    <span className="text-[11px] text-[#f6efe4]/60">
                      Impuestos y multas van a la Peña (casilla 22)
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.free_parking_pot}
                  onChange={(e) => toggleSetting("free_parking_pot", e.target.checked)}
                  className="h-4 w-4 accent-[#e09f3e]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#211b17]/60 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <Gavel className="h-4 w-4 text-[#2a9d8f]" />
                  <span>
                    <strong className="block text-xs text-[#f6efe4]">Subastas</strong>
                    <span className="text-[11px] text-[#f6efe4]/60">
                      Si declinás comprar, toda la mesa puja
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.auctions_enabled}
                  onChange={(e) => toggleSetting("auctions_enabled", e.target.checked)}
                  className="h-4 w-4 accent-[#2a9d8f]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#211b17]/60 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-[#d62828]" />
                  <span>
                    <strong className="block text-xs text-[#f6efe4]">Modo Caos</strong>
                    <span className="text-[11px] text-[#f6efe4]/60">
                      Supercartas (Mega Okupa, Alud) + evento cada 3 rondas
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.chaos_mode}
                  onChange={(e) => toggleSetting("chaos_mode", e.target.checked)}
                  className="h-4 w-4 accent-[#d62828]"
                />
              </label>
            </div>

            {isHost ? (
              <button
                type="button"
                disabled={gameState.players.length < 2}
                onClick={() => onAction("start_game")}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#e09f3e] py-3 text-sm font-bold text-[#161210] transition hover:bg-[#f0b457] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                {gameState.players.length < 2
                  ? "Esperando al menos 2 jugadores..."
                  : "¡Empezar JujuyPoly!"}
              </button>
            ) : (
              <div className="mt-5 rounded-xl border border-white/10 bg-[#211b17]/80 py-3 text-center text-xs text-[#f6efe4]/70">
                Esperando que el anfitrión inicie la partida...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
