"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";

type Cell = "X" | "O" | null;
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function winner(board: Cell[]): Cell {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

export default function GamesPanel() {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [xNext, setXNext] = useState(true);

  const w = winner(board);
  const draw = !w && board.every(Boolean);
  const status = w ? `Winner: ${w}` : draw ? "Draw" : `Next: ${xNext ? "X" : "O"}`;

  const play = (i: number) => {
    if (board[i] || winner(board)) return;
    const next = board.slice();
    next[i] = xNext ? "X" : "O";
    setBoard(next);
    setXNext(!xNext);
  };

  const reset = () => {
    setBoard(Array(9).fill(null));
    setXNext(true);
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm" data-feature="games">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-foreground">Games</h3>
          <p className="text-xs text-muted-foreground">{status}</p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
          aria-label="Reset game"
        >
          <RotateCcw className="h-4 w-4" /> Reset
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 max-w-[220px]">
        {board.map((cell, i) => (
          <button
            key={i}
            type="button"
            onClick={() => play(i)}
            className="aspect-square rounded-xl border border-border bg-background text-lg font-bold text-foreground hover:bg-muted"
            aria-label={`Cell ${i + 1}${cell ? ` ${cell}` : ""}`}
          >
            {cell}
          </button>
        ))}
      </div>
    </section>
  );
}
