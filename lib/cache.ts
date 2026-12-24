
import { redis } from "@/lib/redis";
import { Chess } from "chess.js";
import { createHash } from "node:crypto";

export type CachedWorldMove = {
  move: string | null;
  notation?: string;
  gamesPlayed?: number;
  averageRating?: number;
  message?: string;
};

const MOVE_CACHE_TTL = 60 * 60 * 24 * 30;
const EMPTY_CACHE_TTL = 60 * 60 * 24;

export function getPositionCacheKey(
  play: string
): string {
  const game = new Chess();

  if (play) {
    for (const move of play.split(",")) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) {
        throw new Error("Invalid move format.");
      }

      game.move({
        from: move.slice(0, 2),
        to: move.slice(2, 4),
        ...(move.length === 5
          ? { promotion: move[4] }
          : {}),
      });
    }
  }

  const normalizedPosition = game
    .fen()
    .split(" ")
    .slice(0, 4)
    .join(" ");

  const hash = createHash("sha256")
    .update(normalizedPosition)
    .digest("hex");

  return `world-move:v1:${hash}`;
}

export async function getCachedMove(
  key: string
): Promise<CachedWorldMove | null> {
  return await redis.get<CachedWorldMove>(key);
}

export async function cacheMove(
  key: string,
  data: CachedWorldMove
): Promise<void> {
  const ttl =
    data.move === null
      ? EMPTY_CACHE_TTL
      : MOVE_CACHE_TTL;

  await redis.set(key, data, { ex: ttl });
}
