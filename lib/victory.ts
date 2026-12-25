import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import {
  isValidUciMove,
  reconstructGame,
  getGameResult,
} from "@/lib/game";

export function getSequenceHash(moves: string[]): string {
  if (
    moves.length === 0 ||
    !moves.every(isValidUciMove)
  ) {
    throw new Error("Invalid move sequence.");
  }

  return createHash("sha256")
    .update(moves.join(","), "utf8")
    .digest("hex");
}

export async function recordVerifiedVictory(
  tx: Prisma.TransactionClient,
  gameId: string,
  userId: string
) {
  const storedGame = await tx.game.findFirst({
    where: {
      id: gameId,
      userId,
      result: "WIN",
      termination: "CHECKMATE",
      verified: true,
    },
  });

  if (!storedGame) {
    throw new Error("Verified winning game not found.");
  }

  const game = reconstructGame(storedGame.moves);
  const outcome = getGameResult(game);

  if (
    outcome.result !== "WIN" ||
    outcome.termination !== "CHECKMATE"
  ) {
    throw new Error("Invalid winning game.");
  }

  const sequenceHash = getSequenceHash(
    storedGame.moves
  );

  await tx.game.update({
    where: { id: gameId },
    data: { sequenceHash },
  });

  const victory = await tx.uniqueVictory.createMany({
    data: [
      {
        userId,
        gameId,
        sequenceHash,
      },
    ],
    skipDuplicates: true,
  });

  return {
    sequenceHash,
    isUniqueVictory: victory.count === 1,
  };
}