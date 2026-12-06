"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus, User } from "lucide-react";
import { BOARD_TILES, getTileGridPosition } from "@/lib/board";
import { GameState, Tile } from "@/lib/types";
import { TileCell } from "./TileCell";

const BOARD_PX = 960;
const BOARD_SIZE = 44;

type CameraMode = "turn" | "me" | "free";

interface BoardProps {
  gameState: GameState;
  playerId: string;
  focusTileRequest?: { index: number; seq: number } | null;
  onSelectTile: (tile: Tile) => void;
}

function clampTransform(
  rawTx: number,
  rawTy: number,
  scale: number,
  vw: number,
  vh: number
): { tx: number; ty: number } {
  const bw = BOARD_PX * scale;
  const bh = BOARD_PX * scale;
  const edgePad = 140;

  let tx: number;
  if (bw <= vw - 24) {
    tx = (vw - bw) / 2;
  } else {
    tx = Math.min(edgePad, Math.max(vw - bw - edgePad, rawTx));
  }

  let ty: number;
  if (bh <= vh - 24) {
    ty = (vh - bh) / 2;
  } else {
    ty = Math.min(edgePad, Math.max(vh - bh - edgePad, rawTy));
  }

  return { tx, ty };
}

export function Board({
  gameState,
  playerId,
  focusTileRequest,
  onSelectTile,
}: BoardProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [vpSize, setVpSize] = useState({ vw: 1024, vh: 720 });
  const [cameraMode, setCameraMode] = useState<CameraMode>("turn");
  const [transform, setTransform] = useState({ tx: 0, ty: 0, scale: 1.4 });
  const [isDragging, setIsDragging] = useState(false);

  // Posiciones visuales para animar paso a paso cada ficha
  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of gameState.players) {
      init[p.id] = p.position;
    }
    return init;
  });

  const transformRef = useRef(transform);
  transformRef.current = transform;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    scale: number;
    midX: number;
    midY: number;
    tx: number;
    ty: number;
  } | null>(null);
  const wasDraggingRef = useRef(false);

  const playerMap = new Map(gameState.players.map((p) => [p.id, p]));
  const currentPid = gameState.turn_order[gameState.current_turn_index];
  const currentPlayer = currentPid ? playerMap.get(currentPid) : undefined;
  const me = playerMap.get(playerId);

  const fitScale = Math.max(
    0.25,
    Math.min((vpSize.vw - 24) / BOARD_PX, (vpSize.vh - 24) / BOARD_PX)
  );
  const minScale = Math.max(0.45, fitScale * 0.9);
  const maxScale = 2.4;
  // Zoom cercano por defecto: muestra las casillas cercanas y NO todo el tablero
  const zoomTargetScale =
    vpSize.vw < 768
      ? Math.min(maxScale, Math.max(fitScale * 2.65, 1.16))
      : Math.min(maxScale, Math.max(fitScale * 2.15, 1.48));

  // Animar movimiento casilla por casilla cuando cambia gameState.players[*].position
  useEffect(() => {
    const targets: Record<string, number> = {};
    for (const p of gameState.players) {
      targets[p.id] = p.position;
    }

    const timer = setInterval(() => {
      setDisplayPositions((prev) => {
        let changed = false;
        const next: Record<string, number> = { ...prev };
        for (const p of gameState.players) {
          const cur = prev[p.id];
          const target = targets[p.id];
          if (cur === undefined) {
            next[p.id] = target;
            changed = true;
            continue;
          }
          if (cur !== target) {
            const steps = (target - cur + BOARD_SIZE) % BOARD_SIZE;
            if (steps > 0 && steps <= 16) {
              next[p.id] = (cur + 1) % BOARD_SIZE;
            } else {
              next[p.id] = target;
            }
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 115);

    return () => clearInterval(timer);
  }, [gameState.players]);

  // Medir tamaño del viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setVpSize({ vw: rect.width, vh: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const focusOnTile = useCallback(
    (tileIndex: number, targetScale: number) => {
      const { row, col } = getTileGridPosition(tileIndex);
      const tileCenterX = ((col - 0.5) / 12) * BOARD_PX;
      const tileCenterY = ((row - 0.5) / 12) * BOARD_PX;
      const clampedScale = Math.min(maxScale, Math.max(minScale, targetScale));
      const rawTx = vpSize.vw / 2 - tileCenterX * clampedScale;
      const rawTy = vpSize.vh * 0.46 - tileCenterY * clampedScale;
      const clamped = clampTransform(rawTx, rawTy, clampedScale, vpSize.vw, vpSize.vh);
      setTransform({ ...clamped, scale: clampedScale });
    },
    [maxScale, minScale, vpSize.vh, vpSize.vw]
  );

  const turnDisplayPos = currentPlayer
    ? displayPositions[currentPlayer.id] ?? currentPlayer.position
    : 0;
  const myDisplayPos = me ? displayPositions[me.id] ?? me.position : 0;

  // Auto-seguimiento cercano del jugador en turno o propio
  useEffect(() => {
    if (cameraMode === "turn" && currentPlayer) {
      focusOnTile(turnDisplayPos, zoomTargetScale);
      return;
    }
    if (cameraMode === "me" && me) {
      focusOnTile(myDisplayPos, zoomTargetScale);
    }
  }, [
    cameraMode,
    currentPlayer,
    me,
    turnDisplayPos,
    myDisplayPos,
    zoomTargetScale,
    focusOnTile,
  ]);

  // Enfocar en una casilla puntual cuando el usuario toca un jugador o propiedad del resumen
  useEffect(() => {
    if (!focusTileRequest) return;
    setCameraMode("free");
    focusOnTile(focusTileRequest.index, zoomTargetScale);
  }, [focusTileRequest, focusOnTile, zoomTargetScale]);

  const zoomAtPoint = useCallback(
    (nextScaleRaw: number, clientX: number, clientY: number) => {
      const el = viewportRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const cur = transformRef.current;
      const nextScale = Math.min(maxScale, Math.max(minScale, nextScaleRaw));
      const ratio = nextScale / cur.scale;
      const rawTx = px - (px - cur.tx) * ratio;
      const rawTy = py - (py - cur.ty) * ratio;
      const clamped = clampTransform(rawTx, rawTy, nextScale, vpSize.vw, vpSize.vh);
      setCameraMode("free");
      setTransform({ ...clamped, scale: nextScale });
    },
    [maxScale, minScale, vpSize.vh, vpSize.vw]
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    zoomAtPoint(transformRef.current.scale * factor, e.clientX, e.clientY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-hud='true']")) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    wasDraggingRef.current = false;

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        tx: transformRef.current.tx,
        ty: transformRef.current.ty,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        scale: transformRef.current.scale,
        midX,
        midY,
        tx: transformRef.current.tx,
        ty: transformRef.current.ty,
      };
      dragStartRef.current = null;
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ps = pinchStartRef.current;
      const el = viewportRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ps.midX - rect.left;
      const py = ps.midY - rect.top;
      const nextScale = Math.min(maxScale, Math.max(minScale, ps.scale * (dist / ps.dist)));
      const ratio = nextScale / ps.scale;
      const rawTx = px - (px - ps.tx) * ratio;
      const rawTy = py - (py - ps.ty) * ratio;
      const clamped = clampTransform(rawTx, rawTy, nextScale, vpSize.vw, vpSize.vh);
      wasDraggingRef.current = true;
      setCameraMode("free");
      setTransform({ ...clamped, scale: nextScale });
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 6) {
        wasDraggingRef.current = true;
        setIsDragging(true);
        setCameraMode("free");
      }
      if (wasDraggingRef.current) {
        const clamped = clampTransform(
          dragStartRef.current.tx + dx,
          dragStartRef.current.ty + dy,
          transformRef.current.scale,
          vpSize.vw,
          vpSize.vh
        );
        setTransform((prev) => ({ ...prev, ...clamped }));
      }
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        tx: transformRef.current.tx,
        ty: transformRef.current.ty,
      };
    } else if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  const handleTileSelect = (tile: Tile) => {
    if (wasDraggingRef.current) {
      wasDraggingRef.current = false;
      return;
    }
    onSelectTile(tile);
  };

  const stepZoom = (factor: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    zoomAtPoint(
      transformRef.current.scale * factor,
      rect.left + rect.width / 2,
      rect.top + rect.height / 2
    );
  };

  return (
    <div
      ref={viewportRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="relative h-full w-full overflow-hidden bg-[#120f0d] select-none touch-none"
    >
      {/* Lienzo del tablero 960x960 con zoom cercano */}
      <div
        style={{
          width: BOARD_PX,
          height: BOARD_PX,
          transformOrigin: "0 0",
          transform: `translate3d(${transform.tx}px, ${transform.ty}px, 0) scale(${transform.scale})`,
          transition: isDragging
            ? "none"
            : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="will-change-transform"
      >
        <div
          className="grid h-full w-full gap-1.5 p-2"
          style={{
            gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
            gridTemplateRows: "repeat(12, minmax(0, 1fr))",
          }}
        >
          {BOARD_TILES.map((tile) => {
            const { row, col } = getTileGridPosition(tile.index);
            const playersHere = gameState.players.filter(
              (p) => !p.bankrupt && (displayPositions[p.id] ?? p.position) === tile.index
            );
            const own = gameState.ownerships[String(tile.index)];
            const ownerPlayer = own ? playerMap.get(own.owner_id) : undefined;
            const okupa = gameState.okupa_occupations[String(tile.index)];
            const isBlocked = Boolean(gameState.blocked_tiles[String(tile.index)]);
            const isCurrentHighlight =
              currentPlayer &&
              !currentPlayer.bankrupt &&
              turnDisplayPos === tile.index;
            const isMyPosition =
              me &&
              !me.bankrupt &&
              myDisplayPos === tile.index &&
              me.id !== currentPlayer?.id;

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
                isCurrentHighlight={Boolean(isCurrentHighlight)}
                isMyPosition={Boolean(isMyPosition)}
                onSelect={handleTileSelect}
              />
            );
          })}

          {/* Centro decorativo andino sutil */}
          <div
            style={{ gridColumn: "2 / 12", gridRow: "2 / 12" }}
            className="pointer-events-none flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#1d1713] via-[#15110e] to-[#1e1712] p-8 text-center"
          >
            <span className="rounded-full border border-[#e09f3e]/30 bg-[#e09f3e]/10 px-4 py-1 text-xs font-bold uppercase tracking-[0.25em] text-[#e09f3e]">
              Provincia de Jujuy
            </span>
            <h2 className="mt-3 font-[family-name:var(--font-playfair)] text-6xl font-bold text-[#f6efe4]/90">
              Jujuy<span className="text-[#e09f3e]">Poly</span>
            </h2>
            <p className="mt-2 text-sm text-[#f6efe4]/45">
              Ronda {gameState.round_number} · Arrastrá para mirar alrededor
            </p>
          </div>
        </div>
      </div>

      {/* Viñeta sutil para destacar esquinas y barra inferior */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 45%, rgba(10,8,6,0.58) 100%)",
        }}
      />

      {/* Micro-controles discretos de cámara en esquina inferior izquierda */}
      <div
        data-hud="true"
        className="absolute bottom-20 left-3 z-20 flex items-center gap-1 rounded-xl border border-white/15 bg-[#161210]/85 p-1 shadow-xl backdrop-blur sm:bottom-22"
      >
        <button
          type="button"
          onClick={() => {
            setCameraMode("turn");
            if (currentPlayer) focusOnTile(turnDisplayPos, zoomTargetScale);
          }}
          title="Enfocar turno actual"
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
            cameraMode === "turn"
              ? "bg-[#e09f3e] text-[#161210]"
              : "text-[#f6efe4]/75 hover:bg-white/10"
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Turno</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setCameraMode("me");
            if (me) focusOnTile(myDisplayPos, zoomTargetScale);
          }}
          title="Enfocar mi ficha"
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
            cameraMode === "me"
              ? "bg-[#2a9d8f] text-[#161210]"
              : "text-[#f6efe4]/75 hover:bg-white/10"
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Yo</span>
        </button>
        <button
          type="button"
          onClick={() => stepZoom(0.86)}
          title="Alejar un poco"
          className="rounded-lg p-1 text-[#f6efe4]/75 hover:bg-white/10"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => stepZoom(1.16)}
          title="Acercar"
          className="rounded-lg p-1 text-[#f6efe4]/75 hover:bg-white/10"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
