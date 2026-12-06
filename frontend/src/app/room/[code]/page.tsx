"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Wifi, WifiOff } from "lucide-react";
import { ActionPanel } from "@/components/ActionPanel";
import { AuctionModal } from "@/components/AuctionModal";
import { Board } from "@/components/Board";
import { HandPanel } from "@/components/HandPanel";
import { LobbyView } from "@/components/LobbyView";
import { PlayerSidebar } from "@/components/PlayerSidebar";
import { ReactionModal } from "@/components/ReactionModal";
import { TileInspectorModal } from "@/components/TileInspectorModal";
import { TOKEN_INFO } from "@/lib/board";
import { RoomSession, Tile } from "@/lib/types";
import { API_URL, loadRoomSession, saveRoomSession, useGameRoom } from "@/lib/ws";

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const roomCode = code.toUpperCase();

  const [session, setSession] = useState<RoomSession | null>(null);
  const [checkedStorage, setCheckedStorage] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickToken, setQuickToken] = useState("diablo");
  const [joinErr, setJoinErr] = useState<string | null>(null);
  const [inspectedTile, setInspectedTile] = useState<Tile | null>(null);

  useEffect(() => {
    const existing = loadRoomSession(roomCode);
    setSession(existing);
    setCheckedStorage(true);
  }, [roomCode]);

  const { gameState, connected, error, clearError, sendAction } = useGameRoom(
    roomCode,
    session
  );

  const handleQuickJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinErr(null);
    try {
      const res = await fetch(`${API_URL}/api/rooms/${roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ player_name: quickName, token: quickToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "No se pudo unir a la sala.");
      saveRoomSession(data);
      setSession(data);
    } catch (err) {
      setJoinErr(err instanceof Error ? err.message : "Error al unirse.");
    }
  };

  if (!checkedStorage) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[#f6efe4]/60">
        Cargando sala {roomCode}...
      </div>
    );
  }

  // Si abrió el link directo sin sesión guardada, ofrecer unirse al instante
  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <form
          onSubmit={handleQuickJoin}
          className="rounded-3xl border border-[#2a9d8f]/35 bg-[#211b17] p-6 shadow-2xl"
        >
          <p className="text-xs font-bold uppercase tracking-widest text-[#2a9d8f]">
            Sala {roomCode}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-2xl font-bold text-[#f6efe4]">
            Unirse a JujuyPoly
          </h1>
          {joinErr && (
            <p className="mt-3 rounded-xl bg-[#d62828]/20 px-3 py-2 text-xs text-[#ff8b8b]">
              {joinErr}
            </p>
          )}
          <input
            type="text"
            required
            maxLength={24}
            placeholder="Tu nombre"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            className="mt-4 w-full rounded-xl border border-white/10 bg-[#161210] px-3.5 py-2.5 text-sm text-[#f6efe4] outline-none focus:border-[#2a9d8f]"
          />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {Object.entries(TOKEN_INFO).map(([key, info]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQuickToken(key)}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 text-xs ${
                  quickToken === key
                    ? "border-[#2a9d8f] bg-[#2a9d8f]/20"
                    : "border-white/10 bg-[#161210]"
                }`}
              >
                <span>{info.emoji}</span>
                <span className="truncate">{info.label.split(" ")[0]}</span>
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="mt-5 w-full rounded-xl bg-[#2a9d8f] py-3 text-sm font-bold text-[#161210] hover:bg-[#38b5a6]"
          >
            Entrar a la Sala
          </button>
          <Link
            href="/"
            className="mt-3 block text-center text-xs text-[#f6efe4]/55 hover:text-[#e09f3e]"
          >
            Volver al inicio
          </Link>
        </form>
      </main>
    );
  }

  if (!gameState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-[#f6efe4]/75">
          Conectando con la sala <strong className="text-[#e09f3e]">{roomCode}</strong>...
        </p>
        {error && (
          <p className="rounded-xl border border-[#d62828]/40 bg-[#d62828]/15 px-4 py-2 text-xs text-[#ff8b8b]">
            {error}
          </p>
        )}
        <Link href="/" className="text-xs text-[#e09f3e] underline">
          Volver al inicio
        </Link>
      </div>
    );
  }

  const me = gameState.players.find((p) => p.id === session.player_id);

  return (
    <div className="min-h-screen bg-[#161210] pb-8">
      {/* Barra superior */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#161210]/90 px-4 py-2.5 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#f6efe4]/75 hover:border-[#e09f3e] hover:text-[#e09f3e]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Salir
            </Link>
            <span className="font-[family-name:var(--font-playfair)] text-lg font-bold text-[#f6efe4]">
              Jujuy<span className="text-[#e09f3e]">Poly</span>
            </span>
            <span className="rounded-md bg-[#211b17] px-2 py-0.5 font-mono text-xs font-bold text-[#e09f3e]">
              {gameState.room_code}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {me && (
              <span className="text-xs font-semibold text-[#f6efe4]">
                {TOKEN_INFO[me.token]?.emoji} {me.name} ·{" "}
                <strong className="text-[#e09f3e]">${me.cash}</strong>
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                connected
                  ? "bg-[#2a9d8f]/20 text-[#2a9d8f]"
                  : "bg-[#d62828]/20 text-[#ff7b7b]"
              }`}
            >
              {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connected ? "Online" : "Reconectando"}
            </span>
          </div>
        </div>
      </header>

      {error && (
        <div className="mx-auto mt-3 max-w-2xl px-4">
          <div className="flex items-center justify-between rounded-xl border border-[#d62828]/50 bg-[#d62828]/15 px-4 py-2 text-xs text-[#ff9b9b]">
            <span>{error}</span>
            <button type="button" onClick={clearError} className="ml-3 font-bold underline">
              Cerrar
            </button>
          </div>
        </div>
      )}

      {!gameState.started ? (
        <LobbyView
          gameState={gameState}
          playerId={session.player_id}
          onAction={sendAction}
        />
      ) : (
        <main className="mx-auto mt-4 grid max-w-[1440px] gap-4 px-3 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Board gameState={gameState} onSelectTile={setInspectedTile} />

          <aside className="flex flex-col gap-4">
            {me && <ActionPanel gameState={gameState} me={me} onAction={sendAction} />}
            {me && <HandPanel gameState={gameState} me={me} onAction={sendAction} />}
            <PlayerSidebar
              gameState={gameState}
              playerId={session.player_id}
              onAction={sendAction}
            />
          </aside>
        </main>
      )}

      {me && <AuctionModal gameState={gameState} me={me} onAction={sendAction} />}
      {me && <ReactionModal gameState={gameState} me={me} onAction={sendAction} />}
      {me && (
        <TileInspectorModal
          tile={inspectedTile}
          gameState={gameState}
          me={me}
          onClose={() => setInspectedTile(null)}
          onAction={sendAction}
        />
      )}
    </div>
  );
}
