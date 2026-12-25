import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getPlayerStats } from "@/lib/stats";
import { finalizeMove } from "@/lib/game-finalization";

const suffix = randomUUID().slice(0, 8);

let userId: string;
let otherUserId: string;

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

async function createWin(
  sequence: string[],
  engineUsed = false,
  verified = true
) {
  const game = await prisma.game.create({
    data: {
      userId,
      verified,
      engineUsed,
      engineRating: engineUsed ? 1500 : null,
      moves: sequence.slice(0, -1),
    },
  });

  return finalizeMove({
    gameId: game.id,
    userId,
    previousMoves: sequence.slice(0, -1),
    moves: sequence,
  });
}

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      username: `stats_${suffix}`,
      email: `stats_${suffix}@example.com`,
      passwordHash: "TEST_ACCOUNT_DISABLED",
    },
  });

  userId = user.id;

  const otherUser = await prisma.user.create({
    data: {
      username: `other_${suffix}`,
      email: `other_${suffix}@example.com`,
      passwordHash: "TEST_ACCOUNT_DISABLED",
    },
  });

  otherUserId = otherUser.id;
});

afterAll(async () => {
  try {
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [userId, otherUserId].filter(Boolean),
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
});

describe("Player statistics", () => {
  it("returns zero statistics for a new player", async () => {
    expect(await getPlayerStats(userId)).toEqual({
      gamesPlayed: 0,
      totalWins: 0,
      uniqueWins: 0,
      repeatWins: 0,
      losses: 0,
      draws: 0,
      winRate: 0,
      historicalWins: 0,
      engineWins: 0,
      abandonedGames: 0,
      activeGames: 0,
    });
  });

  it("counts historical and engine victories", async () => {
    await createWin(sequenceA);
    await createWin(sequenceB, true);

    const stats = await getPlayerStats(userId);

    expect(stats.totalWins).toBe(2);
    expect(stats.uniqueWins).toBe(2);
    expect(stats.historicalWins).toBe(1);
    expect(stats.engineWins).toBe(1);
    expect(stats.winRate).toBe(100);
  });

  it("counts repeated victories correctly", async () => {
    await createWin(sequenceA);

    const stats = await getPlayerStats(userId);

    expect(stats.totalWins).toBe(3);
    expect(stats.uniqueWins).toBe(2);
    expect(stats.repeatWins).toBe(1);
  });

  it("excludes unverified victories", async () => {
    await createWin(sequenceA, false, false);

    const stats = await getPlayerStats(userId);

    expect(stats.totalWins).toBe(3);
    expect(stats.uniqueWins).toBe(2);
    expect(stats.gamesPlayed).toBe(3);
  });

  it("calculates losses, draws and win rate", async () => {
    await prisma.game.createMany({
      data: [
        {
          userId,
          verified: true,
          result: "LOSS",
          termination: "SURRENDER",
          completedAt: new Date(),
        },
        {
          userId,
          verified: true,
          result: "DRAW",
          termination: "STALEMATE",
          completedAt: new Date(),
        },
      ],
    });

    const stats = await getPlayerStats(userId);

    expect(stats.gamesPlayed).toBe(5);
    expect(stats.totalWins).toBe(3);
    expect(stats.losses).toBe(1);
    expect(stats.draws).toBe(1);
    expect(stats.winRate).toBe(60);
  });

  it("excludes abandoned and active games from win rate", async () => {
    await prisma.game.createMany({
      data: [
        {
          userId,
          verified: true,
          result: "ABANDONED",
          termination: "ABANDONMENT",
          completedAt: new Date(),
        },
        {
          userId,
          verified: true,
          result: "IN_PROGRESS",
        },
      ],
    });

    const stats = await getPlayerStats(userId);

    expect(stats.abandonedGames).toBe(1);
    expect(stats.activeGames).toBe(1);
    expect(stats.gamesPlayed).toBe(5);
    expect(stats.winRate).toBe(60);
  });

  it("isolates statistics between users", async () => {
    const stats = await getPlayerStats(otherUserId);

    expect(stats.gamesPlayed).toBe(0);
    expect(stats.totalWins).toBe(0);
    expect(stats.uniqueWins).toBe(0);
    expect(stats.activeGames).toBe(0);
  });
});