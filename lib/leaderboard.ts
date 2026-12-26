import { prisma } from "@/lib/prisma";

export type LeaderboardEntry = {
  rank: number;
  username: string;
  uniqueWins: number;
};

export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  return prisma.$queryRaw<LeaderboardEntry[]>`
    SELECT
      RANK() OVER (
        ORDER BY COUNT(*) DESC
      )::int AS "rank",
      u."username",
      COUNT(*)::int AS "uniqueWins"
    FROM "UniqueVictory" v
    INNER JOIN "User" u
      ON u."id" = v."userId"
    INNER JOIN "Game" g
      ON g."id" = v."gameId"
      AND g."userId" = u."id"
    WHERE
      g."verified" = true
      AND g."result" = 'WIN'
    GROUP BY u."id", u."username"
    ORDER BY "uniqueWins" DESC, u."username" ASC
    LIMIT 50
  `;
}