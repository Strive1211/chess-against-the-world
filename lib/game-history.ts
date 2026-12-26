import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;

export async function getGameHistory(
  userId: string,
  page = 1
) {
  const games = await prisma.game.findMany({
    where: {
      userId,
      verified: true,
      result: {
        not: "IN_PROGRESS",
      },
    },
    orderBy: [
      { completedAt: "desc" },
      { id: "desc" },
    ],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: {
      id: true,
      result: true,
      termination: true,
      moves: true,
      engineUsed: true,
      engineRating: true,
      startedAt: true,
      completedAt: true,
      uniqueVictory: {
        select: {
          id: true,
        },
      },
    },
  });

  return {
    page,
    hasMore: games.length > PAGE_SIZE,
    games: games.slice(0, PAGE_SIZE).map((game) => {
      const { moves, uniqueVictory, ...details } = game;

      return {
        ...details,
        moveCount: moves.length,
        isUniqueVictory: uniqueVictory !== null,
      };
    }),
  };
}