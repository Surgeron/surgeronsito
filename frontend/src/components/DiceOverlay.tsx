"use client";

import { useEffect, useRef, useState } from "react";
import { GameState } from "@/lib/types";

interface DiceOverlayProps {
  gameState: GameState;
}

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div
      className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#e09f3e] bg-[#211b17] font-mono text-3xl font-extrabold text-[#f6efe4] shadow-[0_12px_30px_rgba(0,0,0,0.75)] ${
        rolling ? "animate-dice-roll" : "animate-dice-pop"
      }`}
    >
      {value}
    </div>
  );
}

export function DiceOverlay({ gameState }: DiceOverlayProps) {
  const diceKey = `${gameState.round_number}-${gameState.current_turn_index}-${gameState.rolled_this_turn}-${gameState.last_dice[0]}-${gameState.last_dice[1]}`;
  const firstRender = useRef(true);
  const [visible, setVisible] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [fakeFace, setFakeFace] = useState<[number, number]>([1, 1]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!gameState.rolled_this_turn) return;

    setVisible(true);
    setRolling(true);
    const spin = setInterval(() => {
      setFakeFace([
        1 + Math.floor(Math.random() * 6),
        1 + Math.floor(Math.random() * 6),
      ]);
    }, 110);

    const landTimer = setTimeout(() => {
      clearInterval(spin);
      setRolling(false);
    }, 780);

    const hideTimer = setTimeout(() => {
      setVisible(false);
    }, 1900);

    return () => {
      clearInterval(spin);
      clearTimeout(landTimer);
      clearTimeout(hideTimer);
    };
  }, [diceKey, gameState.rolled_this_turn]);

  if (!visible) return null;

  const d1 = rolling ? fakeFace[0] : gameState.last_dice[0];
  const d2 = rolling ? fakeFace[1] : gameState.last_dice[1];
  const isDoubles = !rolling && d1 === d2;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      <div className="rounded-3xl border border-[#e09f3e]/40 bg-[#161210]/80 px-7 py-5 text-center shadow-2xl backdrop-blur-sm">
        <div className="flex items-center justify-center gap-4">
          <DieFace value={d1} rolling={rolling} />
          <DieFace value={d2} rolling={rolling} />
        </div>
        {!rolling && (
          <p className="mt-2.5 text-sm font-extrabold tracking-wider text-[#e09f3e]">
            {d1 + d2}
            {isDoubles ? " · ¡DOBLES!" : ""}
          </p>
        )}
      </div>
    </div>
  );
}
