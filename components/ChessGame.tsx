
"use client";

import { useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessGame() {
  const game = useRef(new Chess());
  const [position, setPosition] = useState(game.current.fen());

  function onPieceDrop({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }): boolean {
    if (!targetSquare) {
      return false;
    }

    try {
      game.current.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      setPosition(game.current.fen());

      return true;
    } catch {
      return false;
    }
  }

  return (
    <div className="w-full max-w-[500px]">
      <Chessboard
        options={{
          position: position,
          allowDragging: true,
          onPieceDrop: onPieceDrop,
        }}
      />
    </div>
  );
}
