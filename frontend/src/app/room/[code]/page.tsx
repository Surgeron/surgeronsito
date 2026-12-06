"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Dices,
  KeyRound,
  LayoutGrid,
  MessageSquare,
  SkipForward,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AuctionModal } from "@/components/AuctionModal";
import { Board } from "@/components/Board";
import { CardRevealModal } from "@/components/CardRevealModal";
import { DiceOverlay } from "@/components/DiceOverlay";
import { LobbyView } from "@/components/LobbyView";
import { ManageModal } from "@/components/ManageModal";
import { ChatPanel, LogFeed } from "@/components/PlayerSidebar";
import { PropertyCardModal } from "@/components/PropertyCardModal";
import { PropertySummaryModal } from "@/components/PropertySummaryModal";
import { ReactionModal } from "@/components/ReactionModal";
import { RentPaymentOverlay } from "@/components/RentPaymentOverlay";
import { TileInspectorModal } from "@/components/TileInspectorModal";
import { IncomingTradeModal, TradeModal } from "@/components/TradeModal";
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
  const [manageOpen, setManageOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTab, setChatTab] = useState<"chat" | "log">("chat");
  const [seenChatCount, setSeenChatCount] = useState(0);

  const [focusTileRequest, setFocusTileRequest] = useState<{
    index: number;
    seq: number;
  } | null>(null);

  // Feedback animado cuando cambia la plata propia
  const prevCashRef = useRef<number | null>(null);
  const [cashDelta, setCashDelta] = useState<{ amount: number; key: number } | null>(null);

  useEffect(() => {
    const existing = loadRoomSession(roomCode);
    setSession(existing);
    setCheckedStorage(true);
  }, [roomCode]);

  const { gameState, connected, error, clearError, sendAction } = useGameRoom(
    roomCode,
    session
  );

  const me = gameState?.players.find((p) => p.id === session?.player_id);

  useEffect(() => {
    if (!me) return;
    if (prevCashRef.current !== null && prevCashRef.current !== me.cash) {
      setCashDelta({ amount: me.cash - prevCashRef.current, key: Date.now() });
      const t = setTimeout(() => setCashDelta(null), 2450);
      prevCashRef.current = me.cash;
      return () => clearTimeout(t);
    }
    prevCashRef.current = me.cash;
  }, [me?.cash, me]);

  useEffect(() => {
    if (chatOpen && gameState) {
      setSeenChatCount(gameState.chat.length);
    }
  }, [chatOpen, gameState]);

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

  const jumpToTile = (tileIndex: number) => {
    setFocusTileRequest((prev) => ({
      index: tileIndex,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  if (!checkedStorage) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center text-sm text-[#f6efe4]/60">
        Cargando sala {roomCode}...
      </div>
    );
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-4">
        <form
          onSubmit={handleQuickJoin}
          className="animate-modal-pop rounded-3xl border border-[#2a9d8f]/35 bg-[#211b17] p-6 shadow-2xl"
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
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-4 text-center">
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

  if (!gameState.started) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col bg-[#161210]">
        <header className="z-30 h-11 shrink-0 border-b border-white/10 bg-[#161210]/95 px-3 backdrop-blur">
          <div className="mx-auto flex h-full max-w-4xl items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-[#f6efe4]/75 hover:border-[#e09f3e] hover:text-[#e09f3e]"
            >
              <ArrowLeft className="h-3 w-3" /> Salir
            </Link>
            <span className="font-[family-name:var(--font-playfair)] text-base font-bold text-[#f6efe4]">
              Jujuy<span className="text-[#e09f3e]">Poly</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                connected
                  ? "bg-[#2a9d8f]/20 text-[#2a9d8f]"
                  : "bg-[#d62828]/20 text-[#ff7b7b]"
              }`}
            >
              {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connected ? "Online" : "Reconectando"}
            </span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto">
          <LobbyView
            gameState={gameState}
            playerId={session.player_id}
            onAction={sendAction}
          />
        </div>
      </div>
    );
  }

  const currentPid = gameState.turn_order[gameState.current_turn_index];
  const currentPlayer = gameState.players.find((p) => p.id === currentPid);
  const isMyTurn = currentPid === session.player_id;
  const phase = gameState.turn_phase;
  const unreadChat = chatOpen ? 0 : Math.max(0, gameState.chat.length - seenChatCount);
  const myOccupiedCount = me
    ? Object.values(gameState.okupa_occupations).filter(
        (occ) => gameState.ownerships[String(occ.tile_index)]?.owner_id === me.id
      ).length
    : 0;
  const winner =
    phase === "game_over"
      ? gameState.players.find((p) => p.id === gameState.winner_id)
      : null;

  return (
    <div className="relative h-[100dvh] w-[100vw] overflow-hidden bg-[#120f0d]">
      {/* CAPA 0: Tablero de fondo completo con zoom cercano */}
      <div className="absolute inset-0">
        <Board
          gameState={gameState}
          playerId={session.player_id}
          focusTileRequest={focusTileRequest}
          onSelectTile={setInspectedTile}
        />
      </div>

      {/* Toast flotante de errores */}
      {error && (
        <div className="fixed left-1/2 top-16 z-50 w-[90%] max-w-md -translate-x-1/2">
          <div className="animate-modal-pop flex items-center justify-between rounded-2xl border border-[#d62828]/60 bg-[#2a1414]/95 px-4 py-2 text-xs text-[#ff9b9b] shadow-2xl backdrop-blur">
            <span>{error}</span>
            <button type="button" onClick={clearError} className="ml-3 font-bold underline">
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* CAPA 1: Esquinas con información resumida */}
      {/* Esquina Superior Izquierda: Jugadores bien compacto */}
      <div className="pointer-events-none fixed left-2.5 top-2.5 z-20 flex max-w-[52vw] flex-col gap-1 sm:max-w-xs">
        {gameState.players.map((p) => {
          const tok = TOKEN_INFO[p.token] || TOKEN_INFO.llama;
          const isTurn = p.id === currentPid && !p.bankrupt;
          return (
            <button
              key={p.id}
              type="button"
              disabled={p.bankrupt}
              onClick={() => jumpToTile(p.position)}
              title={`Ver a ${p.name} en el tablero`}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] shadow-md backdrop-blur transition active:scale-95 ${
                p.bankrupt
                  ? "border-white/5 bg-[#161210]/55 opacity-40"
                  : isTurn
                  ? "border-[#e09f3e] bg-[#211b17]/95 ring-1 ring-[#e09f3e]/50"
                  : "border-white/15 bg-[#161210]/80 hover:border-white/35"
              }`}
            >
              <span className="text-xs leading-none">{tok.emoji}</span>
              <span className="max-w-[68px] truncate font-semibold text-[#f6efe4] sm:max-w-[96px]">
                {p.name}
              </span>
              <span className="font-mono font-bold text-[#e09f3e]">
                {p.bankrupt ? "💀" : `$${p.cash}`}
              </span>
              {p.in_jail && <span title="Preso">🚓</span>}
              {p.okupa_turns > 0 && <span title="Okupa">🏚️</span>}
            </button>
          );
        })}
      </div>

      {/* Esquina Superior Derecha: Mi nombre, mi plata y estado resumido */}
      <div className="pointer-events-none fixed right-2.5 top-2.5 z-20 flex flex-col items-end gap-1.5">
        {me && (
          <div className="pointer-events-auto relative flex items-center gap-2 rounded-2xl border border-[#e09f3e]/45 bg-[#211b17]/92 px-3 py-1.5 shadow-xl backdrop-blur">
            <span className="text-lg leading-none">
              {TOKEN_INFO[me.token]?.emoji || "🎲"}
            </span>
            <div className="text-right leading-tight">
              <p className="max-w-[110px] truncate text-[11px] font-semibold text-[#f6efe4]/80">
                {me.name}
              </p>
              <p className="font-mono text-sm font-extrabold text-[#e09f3e]">
                ${me.cash}
              </p>
            </div>
            {cashDelta && (
              <span
                key={cashDelta.key}
                className={`animate-cash-float pointer-events-none absolute -bottom-5 right-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold shadow ${
                  cashDelta.amount >= 0
                    ? "bg-[#2a9d8f] text-[#161210]"
                    : "bg-[#d62828] text-white"
                }`}
              >
                {cashDelta.amount >= 0 ? `+${cashDelta.amount}` : cashDelta.amount}
              </span>
            )}
          </div>
        )}

        {/* Mini pills de estado (Pozo, Sala, Evento, Salir) */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1">
          {gameState.settings.free_parking_pot && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#e09f3e]/35 bg-[#161210]/85 px-2 py-0.5 text-[10px] font-bold text-[#e09f3e] backdrop-blur">
              <Sparkles className="h-2.5 w-2.5" />${gameState.pozo_comunitario}
            </span>
          )}

          <span className="rounded-full border border-white/15 bg-[#161210]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f6efe4]/80 backdrop-blur">
            {gameState.room_code}
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] backdrop-blur ${
              connected
                ? "bg-[#2a9d8f]/25 text-[#52d6c7]"
                : "bg-[#d62828]/30 text-[#ff8b8b]"
            }`}
          >
            {connected ? <Wifi className="h-2.5 w-2.5" /> : <WifiOff className="h-2.5 w-2.5" />}
          </span>

          <Link
            href="/"
            title="Salir de la sala"
            className="rounded-full border border-white/15 bg-[#161210]/85 p-1 text-[#f6efe4]/70 hover:border-[#e09f3e] hover:text-[#e09f3e]"
          >
            <ArrowLeft className="h-3 w-3" />
          </Link>
        </div>

        {gameState.active_global_event && (
          <div className="pointer-events-auto max-w-[200px] rounded-xl border border-[#48cae4]/45 bg-[#161210]/90 px-2.5 py-1 text-right text-[10px] text-[#48cae4] shadow backdrop-blur">
            ⚡ <strong>{gameState.active_global_event.name}</strong> (
            {gameState.active_global_event.rounds_remaining}r)
          </div>
        )}
      </div>

      {/* Esquina Inferior Derecha: Chat desplegable */}
      <div className="fixed bottom-20 right-3 z-30 flex flex-col items-end gap-2 sm:bottom-22">
        {chatOpen && (
          <div className="animate-modal-pop flex h-72 w-72 flex-col overflow-hidden rounded-2xl border border-[#2a9d8f]/45 bg-[#211b17]/95 shadow-2xl backdrop-blur sm:w-80">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#1a1512] px-3 py-2">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setChatTab("chat")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    chatTab === "chat"
                      ? "bg-[#2a9d8f] text-[#161210]"
                      : "text-[#f6efe4]/65"
                  }`}
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setChatTab("log")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    chatTab === "log"
                      ? "bg-[#e09f3e] text-[#161210]"
                      : "text-[#f6efe4]/65"
                  }`}
                >
                  Bitácora
                </button>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="rounded-lg p-1 text-[#f6efe4]/60 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
              {chatTab === "chat" ? (
                <ChatPanel gameState={gameState} onAction={sendAction} />
              ) : (
                <LogFeed gameState={gameState} />
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          title="Abrir chat y bitácora"
          className="relative flex h-12 w-12 items-center justify-center rounded-full border border-[#2a9d8f]/50 bg-[#211b17]/95 text-[#2a9d8f] shadow-2xl backdrop-blur transition hover:scale-105 active:scale-95"
        >
          <MessageSquare className="h-5 w-5" />
          {unreadChat > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d62828] px-1 text-[10px] font-bold text-white">
              {unreadChat}
            </span>
          )}
        </button>
      </div>

      {/* CAPA 2: Barra inferior contextual */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3 pb-[env(safe-area-inset-bottom)]">
        {phase === "game_over" ? (
          <div className="pointer-events-auto animate-modal-pop flex items-center gap-3 rounded-2xl border border-[#e09f3e]/60 bg-[#211b17]/95 px-5 py-3 shadow-2xl backdrop-blur">
            <Trophy className="h-6 w-6 text-[#e09f3e]" />
            <div>
              <p className="text-sm font-bold text-[#f6efe4]">
                ¡{winner?.name || "Ganador"} conquistó Jujuy!
              </p>
              <p className="text-[11px] text-[#f6efe4]/60">Partida finalizada</p>
            </div>
          </div>
        ) : isMyTurn && phase === "awaiting_roll" && me ? (
          /* Al empezar el turno: SOLO se muestra el botón de Tirar Dados */
          <div className="pointer-events-auto animate-sheet-up flex items-center gap-2">
            <button
              type="button"
              onClick={() => sendAction("roll_dice")}
              className="animate-pulse-glow flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-[#e09f3e] px-8 py-3 text-base font-extrabold text-[#161210] shadow-2xl transition hover:bg-[#f0b457] active:scale-95"
            >
              <Dices className="h-6 w-6" />
              {me.okupa_turns > 0
                ? `Pasar turno Okupa (${me.okupa_turns})`
                : "Tirar Dados"}
            </button>

            {me.in_jail && (
              <button
                type="button"
                disabled={me.cash < 500}
                onClick={() => sendAction("pay_jail_bail")}
                className="flex min-h-[52px] items-center gap-1.5 rounded-2xl border border-[#2a9d8f]/60 bg-[#211b17]/95 px-4 py-3 text-xs font-bold text-[#2a9d8f] shadow-xl backdrop-blur hover:bg-[#2a9d8f]/20 disabled:opacity-40"
              >
                <KeyRound className="h-4 w-4" /> Fianza $500
              </button>
            )}
          </div>
        ) : isMyTurn && phase === "awaiting_end_turn" && me ? (
          /* Después de tirar: los 4 botones con sus menús */
          <div className="pointer-events-auto animate-sheet-up grid w-full max-w-2xl grid-cols-4 gap-1.5 rounded-2xl border border-white/15 bg-[#1a1512]/92 p-1.5 shadow-2xl backdrop-blur">
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#211b17] px-1.5 py-1.5 text-[10px] font-bold text-[#f6efe4] transition hover:bg-[#2c241f] active:scale-95 sm:flex-row sm:gap-1.5 sm:text-xs"
            >
              <Building2 className="h-4 w-4 text-[#e09f3e]" />
              <span className="line-clamp-1">Prop. y Poderes</span>
              {(me.hand.length > 0 || myOccupiedCount > 0) && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e09f3e] px-1 text-[9px] font-extrabold text-[#161210]">
                  {me.hand.length + myOccupiedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTradeOpen(true)}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#211b17] px-1.5 py-1.5 text-[10px] font-bold text-[#f6efe4] transition hover:bg-[#2c241f] active:scale-95 sm:flex-row sm:gap-1.5 sm:text-xs"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#2a9d8f]" />
              <span className="line-clamp-1">Intercambio</span>
            </button>

            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#211b17] px-1.5 py-1.5 text-[10px] font-bold text-[#f6efe4] transition hover:bg-[#2c241f] active:scale-95 sm:flex-row sm:gap-1.5 sm:text-xs"
            >
              <LayoutGrid className="h-4 w-4 text-[#e9c46a]" />
              <span className="line-clamp-1">Resumen</span>
            </button>

            <button
              type="button"
              onClick={() => sendAction("end_turn")}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#2a9d8f] px-1.5 py-1.5 text-[10px] font-extrabold text-[#161210] transition hover:bg-[#38b5a6] active:scale-95 sm:flex-row sm:gap-1.5 sm:text-xs"
            >
              {gameState.doubles_streak > 0 && !me.in_jail && me.okupa_tile === null ? (
                <>
                  <Dices className="h-4 w-4" />
                  <span className="line-clamp-1">Tirar Dobles</span>
                </>
              ) : (
                <>
                  <SkipForward className="h-4 w-4" />
                  <span className="line-clamp-1">Finalizar</span>
                </>
              )}
            </button>
          </div>
        ) : (
          /* Turno de otro jugador */
          <div className="pointer-events-auto animate-sheet-up flex items-center gap-2 rounded-full border border-white/15 bg-[#1a1512]/90 px-4 py-2 text-xs text-[#f6efe4]/80 shadow-xl backdrop-blur">
            <span>
              ⏳ Turno de{" "}
              <strong className="text-[#e09f3e]">
                {currentPlayer?.name || "—"}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#f6efe4] hover:bg-white/20"
            >
              <LayoutGrid className="h-3 w-3" /> Resumen
            </button>
          </div>
        )}
      </div>

      {/* CAPA 3: Cartas animadas, dados y modales */}
      <DiceOverlay gameState={gameState} />
      <RentPaymentOverlay gameState={gameState} playerId={session.player_id} />

      {me && (
        <PropertyCardModal gameState={gameState} me={me} onAction={sendAction} />
      )}

      <CardRevealModal gameState={gameState} playerId={session.player_id} />

      {me && (
        <ManageModal
          open={manageOpen}
          gameState={gameState}
          me={me}
          onClose={() => setManageOpen(false)}
          onAction={sendAction}
        />
      )}

      {me && (
        <TradeModal
          open={tradeOpen}
          gameState={gameState}
          me={me}
          onClose={() => setTradeOpen(false)}
          onAction={sendAction}
        />
      )}

      {me && (
        <IncomingTradeModal gameState={gameState} me={me} onAction={sendAction} />
      )}

      <PropertySummaryModal
        open={summaryOpen}
        gameState={gameState}
        onClose={() => setSummaryOpen(false)}
        onJumpToTile={(t) => jumpToTile(t.index)}
      />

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
