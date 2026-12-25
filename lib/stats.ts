import { prisma } from "@/lib/prisma";

export type PlayerStats = {
  gamesPlayed: number;
  totalWins: number;
  uniqueWins: number;
  repeatWins: number;
  losses: number;
  draws: number;
  winRate: number;
  historicalWins: number;
  engineWins: number;
  abandonedGames: number;
  activeGames: number;
};

export async function getPlayerStats(
  userId: string
): Promise<PlayerStats> {
  const { gameGroups, uniqueWins } =
    await prisma.$transaction(
      async (tx) => {
        const gameGroups = await tx.game.groupBy({
          by: ["result", "engineUsed"],
          where: {
            userId,
            verified: true,
          },
          orderBy: [
            { result: "asc" },
            { engineUsed: "asc" },
          ],
          _count: {
            _all: true,
          },
        });

        const uniqueWins = await tx.uniqueVictory.count({
          where: {
            userId,
            game: {
              verified: true,
              result: "WIN",
            },
          },
        });

        return {
          gameGroups,
          uniqueWins,
        };
      },
      {
        isolationLevel: "RepeatableRead",
      }
    );

  let totalWins = 0;
  let losses = 0;
  let draws = 0;
  let historicalWins = 0;
  let engineWins = 0;
  let abandonedGames = 0;
  let activeGames = 0;

  for (const group of gameGroups) {
    const count = group._count._all;

    switch (group.result) {
      case "WIN":
        totalWins += count;

        if (group.engineUsed) {
          engineWins += count;
        } else {
          historicalWins += count;
        }

        break;

      case "LOSS":
        losses += count;
        break;

      case "DRAW":
        draws += count;
        break;

      case "ABANDONED":
        abandonedGames += count;
        break;

      case "IN_PROGRESS":
        activeGames += count;
        break;
    }
  }

  const gamesPlayed = totalWins + losses + draws;

  const repeatWins = totalWins - uniqueWins;

  const winRate =
    gamesPlayed > 0
      ? Math.round((totalWins / gamesPlayed) * 10000) / 100
      : 0;

  return {
    gamesPlayed,
    totalWins,
    uniqueWins,
    repeatWins,
    losses,
    draws,
    winRate,
    historicalWins,
    engineWins,
    abandonedGames,
    activeGames,
  };
}