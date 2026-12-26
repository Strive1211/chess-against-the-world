"use client";

import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { applyUciMove } from "@/lib/game";

type GameReplayProps = {
  moves: string[];
};

export default function GameReplay({
  moves,
}: GameReplayProps) {
  const [currentMove, setCurrentMove] = useState(0);

  const positions = useMemo(() => {
    const chess = new Chess();

    const frames = [
      {
        fen: chess.fen(),
        notation: "Starting position",
      },
    ];

    for (const move of moves) {
      const played = applyUciMove(chess, move);

      frames.push({
        fen: chess.fen(),
        notation: played.san,
      });
    }

    return frames;
  }, [moves]);

  const currentPosition = positions[currentMove];

  const buttonStyle =
    "rounded-sm border border-[#36577e] bg-[#174375] px-2 py-3 font-medium " +
    "hover:bg-[#255a93] disabled:opacity-30 " +
    "disabled:cursor-not-allowed";

  return (
    <div className="mx-auto max-w-[550px] space-y-4">

      <div className="border border-[#294563] bg-[#101d30] p-3 text-center">
        <p className="font-semibold">
          Half-move {currentMove} of {moves.length}
        </p>

        <p className="text-sm text-zinc-400">
          {currentPosition.notation}
        </p>
      </div>

      <Chessboard
        options={{
          position: currentPosition.fen,
          darkSquareStyle: { backgroundColor: "#56789b" },
          lightSquareStyle: { backgroundColor: "#d5e1ed" },
          allowDragging: false,
          onPieceDrop: () => false,
        }}
      />

      <div className="grid grid-cols-4 gap-2">

        <button
          className={buttonStyle}
          disabled={currentMove === 0}
          onClick={() => setCurrentMove(0)}
        >
          First
        </button>

        <button
          className={buttonStyle}
          disabled={currentMove === 0}
          onClick={() =>
            setCurrentMove((move) => Math.max(0, move - 1))
          }
        >
          ←
        </button>

        <button
          className={buttonStyle}
          disabled={currentMove === moves.length}
          onClick={() =>
            setCurrentMove((move) =>
              Math.min(moves.length, move + 1)
            )
          }
        >
          →
        </button>

        <button
          className={buttonStyle}
          disabled={currentMove === moves.length}
          onClick={() => setCurrentMove(moves.length)}
        >
          Last
        </button>

      </div>

      <input
        type="range"
        min={0}
        max={moves.length}
        value={currentMove}
        aria-label="Replay move"
        onChange={(event) =>
          setCurrentMove(Number(event.target.value))
        }
        className="w-full accent-[#4eaaff]"
      />

    </div>
  );
}
