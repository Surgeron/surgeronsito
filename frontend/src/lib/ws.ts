"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GameState, RoomSession } from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getWsBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return process.env.NEXT_PUBLIC_WS_URL;
  }
  if (API_URL.startsWith("https://")) {
    return API_URL.replace("https://", "wss://");
  }
  return API_URL.replace("http://", "ws://");
}

export function getSessionKey(code: string): string {
  return `jujuypoly_session_${code.toUpperCase()}`;
}

export function saveRoomSession(session: RoomSession): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    getSessionKey(session.room_code),
    JSON.stringify(session)
  );
}

export function loadRoomSession(code: string): RoomSession | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(getSessionKey(code));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RoomSession;
  } catch {
    return null;
  }
}

export function useGameRoom(code: string, session: RoomSession | null) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!session || !code) return;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const wsBase = getWsBaseUrl();
      const url = `${wsBase}/ws/${code.toUpperCase()}?player_id=${encodeURIComponent(
        session.player_id
      )}&token=${encodeURIComponent(session.session_token)}`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!unmounted) {
          setConnected(true);
          setError(null);
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "state") {
            setGameState(msg.state as GameState);
          } else if (msg.type === "error") {
            setError(msg.message || "Error de acción.");
          }
        } catch {
          // Ignorar payload malformado
        }
      };

      ws.onclose = (ev) => {
        if (unmounted) return;
        setConnected(false);
        if (ev.code === 4403) {
          setError("Sesión inválida o sala cerrada.");
          return;
        }
        retryRef.current = setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (retryRef.current) clearTimeout(retryRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [code, session]);

  const sendAction = useCallback(
    (action: string, payload: Record<string, unknown> = {}) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        setError("Sin conexión con el servidor. Reintentando...");
        return;
      }
      setError(null);
      wsRef.current.send(JSON.stringify({ action, ...payload }));
    },
    []
  );

  const clearError = useCallback(() => setError(null), []);

  return { gameState, connected, error, clearError, sendAction };
}
