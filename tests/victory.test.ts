import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { finalizeMove } from "@/lib/game-finalization";
import {
  getSequenceHash,
  recordVerifiedVictory,
} from "@/lib/victory";
import { reconstructGame, getGameResult } from "@/lib/game";

const suffix = randomUUID().slice(0, 8);
let userId: string;

const sequenceA = [
  "e2e4", "e7e5",
  "f1c4", "b8c6",
  "d1h5", "g8f6",
  "h5f7",
];

const sequenceB = [
  "e2e4", "e7e5",
  "d1h5", "b8c6",
  "f1c4", "g8f6",
  "h5f7",
];

const sequenceC = [
  "e2e4", "e7e5",
  "f1c4", "b8c6",
  "d1h5", "a7a6",
  "h5f7",
];

async function prepareGame(
  sequence: string[],
  verified = true
) {
  return prisma.game.create({
    data: {
      userId,
      verified,
      moves: sequence.slice(0, -1),
    },
  });
}

async function completeGame(
  sequence: string[],
  verified = true
) {
  const game = await prepareGame(sequence, verified);

  return finalizeMove({
    gameId: game.id,
    userId,
    previousMoves: sequence.slice(0, -1),
    moves: sequence,
  });
}

async function countUniqueVictories() {
  return prisma.uniqueVictory.count({
    where: { userId },
  });
}

beforeAll(async () => {
  for (const sequence of [
    sequenceA,
    sequenceB,
    sequenceC,
  ]) {
    expect(
      getGameResult(reconstructGame(sequence))
    ).toEqual({
      result: "WIN",
      termination: "CHECKMATE",
    });
  }

  const user = await prisma.user.create({
    data: {
      username: `test_${suffix}`,
      email: `test_${suffix}@example.com`,
      passwordHash: "TEST_ACCOUNT_DISABLED",
    },
  });

  userId = user.id;
});

afterAll(async () => {
  try {
    if (userId) {
      await prisma.user.delete({
        where: { id: userId },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

describe("Unique victory scoring", () => {
  it("generates consistent sequence hashes", () => {
    expect(getSequenceHash(sequenceA)).toBe(
      getSequenceHash([...sequenceA])
    );

    expect(getSequenceHash(sequenceA)).not.toBe(
      getSequenceHash(sequenceB)
    );

    expect(getSequenceHash(sequenceA)).toHaveLength(64);
  });

  it("records the first verified victory", async () => {
    const result = await completeGame(sequenceA);

    expect(result.result).toBe("WIN");
    expect(result.isUniqueVictory).toBe(true);
    expect(result.sequenceHash).toBe(
      getSequenceHash(sequenceA)
    );

    expect(await countUniqueVictories()).toBe(1);
  });

  it("does not count an identical victory twice", async () => {
    const result = await completeGame(sequenceA);

    expect(result.result).toBe("WIN");
    expect(result.isUniqueVictory).toBe(false);
    expect(await countUniqueVictories()).toBe(1);

    const totalWins = await prisma.game.count({
      where: {
        userId,
        result: "WIN",
        verified: true,
      },
    });

    expect(totalWins).toBe(2);
  });

  it("counts a different winning sequence", async () => {
    const result = await completeGame(sequenceB);

    expect(result.result).toBe("WIN");
    expect(result.isUniqueVictory).toBe(true);
    expect(await countUniqueVictories()).toBe(2);
  });

  it("excludes unverified victories", async () => {
    const result = await completeGame(sequenceA, false);

    expect(result.result).toBe("WIN");
    expect(result.isUniqueVictory).toBe(false);
    expect(result.sequenceHash).toBeNull();
    expect(await countUniqueVictories()).toBe(2);
  });

  it("prevents concurrent duplicate completion", async () => {
    const game = await prepareGame(sequenceA);

    const input = {
      gameId: game.id,
      userId,
      previousMoves: sequenceA.slice(0, -1),
      moves: sequenceA,
    };

    const results = await Promise.allSettled([
      finalizeMove(input),
      finalizeMove(input),
      finalizeMove(input),
    ]);

    expect(
      results.filter(r => r.status === "fulfilled")
    ).toHaveLength(1);

    expect(
      results.filter(r => r.status === "rejected")
    ).toHaveLength(2);

    expect(await countUniqueVictories()).toBe(2);
  });

  it("rolls back game completion and victory recording", async () => {
    const game = await prepareGame(sequenceC);
    const countBefore = await countUniqueVictories();

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.game.update({
          where: { id: game.id },
          data: {
            moves: sequenceC,
            result: "WIN",
            termination: "CHECKMATE",
            completedAt: new Date(),
          },
        });

        const victory = await recordVerifiedVictory(
          tx,
          game.id,
          userId
        );

        expect(victory.isUniqueVictory).toBe(true);

        throw new Error("Simulated transaction failure");
      })
    ).rejects.toThrow("Simulated transaction failure");

    const storedGame = await prisma.game.findUniqueOrThrow({
      where: { id: game.id },
    });

    expect(storedGame.result).toBe("IN_PROGRESS");
    expect(storedGame.termination).toBeNull();
    expect(storedGame.completedAt).toBeNull();
    expect(storedGame.sequenceHash).toBeNull();

    expect(storedGame.moves).toEqual(
      sequenceC.slice(0, -1)
    );

    expect(await countUniqueVictories()).toBe(countBefore);

    const victory = await prisma.uniqueVictory.findUnique({
      where: { gameId: game.id },
    });

    expect(victory).toBeNull();
  });
});