
"use client";

import { useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { getMoveHistory, normalizeMove } from "@/lib/chess";
import { getEngineMove } from "@/lib/engine";

export default function ChessGame() {
  const game = useRef(new Chess());

  const [position, setPosition] = useState(game.current.fen());
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState("");

  const requestInProgress = useRef(false);

  const historicalRatingSum = useRef(0);
  const historicalMoveCount = useRef(0);

  const engineMode = useRef(false);
  const engineRating = useRef(1500);

  async function makeWorldMove() {
    if (
      requestInProgress.current ||
      game.current.turn() !== "b" ||
      game.current.isGameOver()
    ) {
      return;
    }

    requestInProgress.current = true;
    setIsThinking(true);
    setError("");

    try {
      let move: string;
      let historicalRating: number | null = null;

      if (engineMode.current) {
        move = await getEngineMove(
          game.current.fen(),
          engineRating.current
        );
      } else {
        const history = getMoveHistory(game.current);

        const response = await fetch(
          `/api/world-move?play=${encodeURIComponent(history)}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch World move.");
        }

        const data = await response.json();

        if (data.move === null) {
          engineRating.current =
            historicalMoveCount.current > 0
              ? Math.round(
                  historicalRatingSum.current /
                    historicalMoveCount.current
                )
              : 1500;

          engineMode.current = true;

          console.log(
            "Engine takeover. Target rating:",
            engineRating.current
          );

          move = await getEngineMove(
            game.current.fen(),
            engineRating.current
          );
        } else {
          if (typeof data.move !== "string") {
            throw new Error("Invalid historical move.");
          }

          move = data.move;

          if (
            typeof data.averageRating === "number" &&
            Number.isFinite(data.averageRating) &&
            data.averageRating > 0
          ) {
            historicalRating = data.averageRating;
          }
        }
      }

      move = normalizeMove(game.current, move);

      game.current.move({
      from: move.slice(0, 2),
      to: move.slice(2, 4),
      ...(move.length === 5
      ? { promotion: move[4] }
      : {}),
});

      if (historicalRating !== null) {
        historicalRatingSum.current += historicalRating;
        historicalMoveCount.current += 1;
      }

      setPosition(game.current.fen());
    } catch (err) {
      console.error(err);
      setError("The World could not make a move. Please retry.");
    } finally {
      requestInProgress.current = false;
      setIsThinking(false);
    }
  }

  function onPieceDrop({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }): boolean {
    if (
      !targetSquare ||
      requestInProgress.current ||
      game.current.turn() !== "w" ||
      game.current.isGameOver()
    ) {
      return false;
    }

    try {
      game.current.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      setPosition(game.current.fen());

      if (!game.current.isGameOver()) {
        void makeWorldMove();
      }

      return true;
    } catch {
      return false;
    }
  }

  function getGameStatus(): string {
    if (game.current.isCheckmate()) {
      return game.current.turn() === "b"
        ? "You defeated the World!"
        : "The World defeated you!";
    }

    if (game.current.isStalemate()) {
      return "Draw by stalemate";
    }

    if (game.current.isThreefoldRepetition()) {
      return "Draw by threefold repetition";
    }

    if (game.current.isInsufficientMaterial()) {
      return "Draw by insufficient material";
    }

    if (game.current.isDraw()) {
      return "Game drawn";
    }

    if (isThinking) {
      return "The World is thinking...";
    }

    return game.current.turn() === "w"
      ? "Your turn"
      : "World's turn";
  }

  function restartGame() {
    if (requestInProgress.current) {
      return;
    }

    game.current.reset();

    historicalRatingSum.current = 0;
    historicalMoveCount.current = 0;

    engineMode.current = false;
    engineRating.current = 1500;

    setPosition(game.current.fen());
    setIsThinking(false);
    setError("");
  }

  return (
    <div className="w-full max-w-[500px] space-y-4">
      <p className="text-center font-medium">
        {getGameStatus()}
      </p>

      <Chessboard
        options={{
          position,
          allowDragging:
            !isThinking &&
            game.current.turn() === "w" &&
            !game.current.isGameOver(),
          onPieceDrop,
        }}
      />

      <button
        onClick={restartGame}
        disabled={isThinking}
        className="w-full rounded-lg bg-neutral-800
                   px-4 py-3 font-medium text-white
                   hover:bg-neutral-700
                   disabled:opacity-50"
      >
        New Game
      </button>

      {error && (
        <div className="text-center text-red-500">
          <p>{error}</p>

          <button
            disabled={isThinking}
            onClick={() => void makeWorldMove()}
            className="mt-2 rounded border px-4 py-2"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
