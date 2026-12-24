
import type { Chess } from "chess.js";

export function getMoveHistory(game: Chess): string {
  return game
    .history({ verbose: true })
    .map((move) => {
      return move.from + move.to + (move.promotion ?? "");
    })
    .join(",");
}

export function normalizeMove(
  game: Chess,
  move: string
): string {
  const from = move.slice(0, 2);
  const piece = game.get(
    from as Parameters<Chess["get"]>[0]
  );

  if (piece?.type !== "k") {
    return move;
  }

  const castlingMoves: Record<string, string> = {
    e1h1: "e1g1",
    e1a1: "e1c1",
    e8h8: "e8g8",
    e8a8: "e8c8",
  };

  return castlingMoves[move] ?? move;
}
