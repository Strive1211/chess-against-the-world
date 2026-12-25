import { Chess } from "chess.js";

export function isValidUciMove(move: string): boolean {
  return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move);
}

export function applyUciMove(game: Chess, move: string) {
  if (!isValidUciMove(move)) {
    throw new Error("Invalid move format.");
  }

  if (game.isGameOver()) {
    throw new Error("Game has already ended.");
  }

  return game.move({
    from: move.slice(0, 2),
    to: move.slice(2, 4),
    ...(move.length === 5
      ? { promotion: move[4] }
      : {}),
  });
}

export function reconstructGame(moves: string[]): Chess {
  const game = new Chess();

  for (const move of moves) {
    applyUciMove(game, move);
  }

  return game;
}

export function getGameResult(game: Chess) {
  if (game.isCheckmate()) {
    return {
      result: game.turn() === "b"
        ? "WIN" as const
        : "LOSS" as const,
      termination: "CHECKMATE" as const,
    };
  }

  if (game.isStalemate()) {
    return {
      result: "DRAW" as const,
      termination: "STALEMATE" as const,
    };
  }

  if (game.isThreefoldRepetition()) {
    return {
      result: "DRAW" as const,
      termination: "THREEFOLD_REPETITION" as const,
    };
  }

  if (game.isInsufficientMaterial()) {
    return {
      result: "DRAW" as const,
      termination: "INSUFFICIENT_MATERIAL" as const,
    };
  }

  if (game.isDrawByFiftyMoves()) {
    return {
      result: "DRAW" as const,
      termination: "FIFTY_MOVE_RULE" as const,
    };
  }

  return {
    result: "IN_PROGRESS" as const,
    termination: null,
  };
}