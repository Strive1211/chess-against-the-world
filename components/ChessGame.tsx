"use client";

import { useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessGame() {
  const [game] = useState(() => new Chess());

  return (
    <div className="w-full max-w-[500px]">
      <Chessboard
        options={{
          position: game.fen(),
          allowDragging: false,
        }}
      />
    </div>
  );
}