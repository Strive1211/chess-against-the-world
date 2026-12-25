import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  reconstructGame,
  getGameResult,
} from "@/lib/game";
import { recordVerifiedVictory } from "@/lib/victory";

export class GameConflictError extends Error {
  constructor() {
    super("Game state has changed. Please refresh.");
    this.name = "GameConflictError";
  }
}

type FinalizeMoveInput = {
  gameId: string;
  userId: string;
  previousMoves: string[];
  moves: string[];
  previousEngineState?: {
  engineUsed: boolean;
  engineRating: number | null;
};
  engineState?: {
    engineUsed: boolean;
    engineRating: number | null;
    historicalRatingSum: number;
    historicalMoveCount: number;
  };
};

export async function finalizeMove(
  input: FinalizeMoveInput
) {
  const {
    gameId,
    userId,
    previousMoves,
    moves,
    engineState,
  } = input;

  if (
    moves.length !== previousMoves.length + 1 ||
    !previousMoves.every(
      (move, index) => move === moves[index]
    )
  ) {
    throw new Error("Invalid move history.");
  }

  const game = reconstructGame(moves);
  const outcome = getGameResult(game);

  return prisma.$transaction(async (tx) => {
    const data: Prisma.GameUpdateManyMutationInput = {
      moves,
      result: outcome.result,
      termination: outcome.termination,
      completedAt:
        outcome.result === "IN_PROGRESS"
          ? null
          : new Date(),
      ...engineState,
    };

const updated = await tx.game.updateMany({
  where: {
    id: gameId,
    userId,
    result: "IN_PROGRESS",
    moves: {
      equals: previousMoves,
    },
    ...input.previousEngineState,
  },
  data,
});
    if (updated.count !== 1) {
      throw new GameConflictError();
    }

    const storedGame = await tx.game.findUniqueOrThrow({
      where: { id: gameId },
    });

    let isUniqueVictory = false;
    let sequenceHash: string | null = null;

    if (
      storedGame.verified &&
      outcome.result === "WIN"
    ) {
      const victory = await recordVerifiedVictory(
        tx,
        gameId,
        userId
      );

      isUniqueVictory = victory.isUniqueVictory;
      sequenceHash = victory.sequenceHash;
    }

    return {
      id: gameId,
      moves,
      fen: game.fen(),
      turn: game.turn(),
      result: outcome.result,
      termination: outcome.termination,
      verified: storedGame.verified,
      completedAt: storedGame.completedAt,
      engineUsed: storedGame.engineUsed,
      engineRating: storedGame.engineRating,
      historicalRatingSum:
        storedGame.historicalRatingSum,
      historicalMoveCount:
        storedGame.historicalMoveCount,
      isUniqueVictory,
      sequenceHash,
    };
  });
}