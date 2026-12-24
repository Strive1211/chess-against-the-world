
import type { Chess } from "chess.js";

export function getMoveHistory(game: Chess): string {
  return game
    .history({ verbose: true })
    .map((move) => {
      return move.from + move.to + (move.promotion ?? "");
    })
    .join(",");
}
