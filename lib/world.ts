export type LichessMove = {
  uci: string;
  san: string;
  averageRating: number;
  white: number;
  draws: number;
  black: number;
};
export function getMoveFrequency(move: LichessMove): number {
  return move.white + move.draws + move.black;
}

export function getMostCommonMove(
  moves: LichessMove[]
): LichessMove | null {
  if (moves.length === 0) {
    return null;
  }

  let bestMove = moves[0];

  for (const move of moves) {
    if (getMoveFrequency(move) > getMoveFrequency(bestMove)) {
      bestMove = move;
    }
  }

  return bestMove;
}