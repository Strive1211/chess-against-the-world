import { getMostCommonMove, getMoveFrequency } from "@/lib/world";
import type { LichessMove } from "@/lib/world";

import {
  getPositionCacheKey,
  getCachedMove,
  cacheMove,
  type CachedWorldMove,
} from "@/lib/cache";

import {
  worldMoveLimiter,
  lichessLimiter,
  globalLichessLimiter,
} from "@/lib/ratelimit";

export class WorldMoveError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfter?: number
  ) {
    super(message);
    this.name = "WorldMoveError";
  }
}

export type WorldMoveResult = {
  data: CachedWorldMove;
  cacheStatus: "HIT" | "MISS";
};

function rateLimitError(
  reset: number,
  message: string
): WorldMoveError {
  const retryAfter = Math.max(
    1,
    Math.ceil((reset - Date.now()) / 1000)
  );

  return new WorldMoveError(
    message,
    429,
    retryAfter
  );
}

export async function getHistoricalWorldMove(
  play: string,
  ip: string
): Promise<WorldMoveResult> {

  // Layer 1: Limit all requests per IP.
  try {
    const limit = await worldMoveLimiter.limit(ip);

    if (!limit.success) {
      console.log("[RATE LIMIT] World Move API");

      throw rateLimitError(
        limit.reset,
        "Too many requests. Please wait."
      );
    }
  } catch (error) {
    if (error instanceof WorldMoveError) {
      throw error;
    }

    console.error("[RATE LIMIT ERROR]", error);

    throw new WorldMoveError(
      "Service temporarily unavailable.",
      503
    );
  }

  if (play.length > 6000) {
    throw new WorldMoveError(
      "Move history is too long.",
      400
    );
  }

  let cacheKey: string;

  try {
    cacheKey = getPositionCacheKey(play);
  } catch {
    throw new WorldMoveError(
      "Invalid move history.",
      400
    );
  }

  // Check Redis before contacting Lichess.
  try {
    const cached = await getCachedMove(cacheKey);

    if (cached !== null) {
      console.log("[CACHE HIT]", cacheKey);

      return {
        data: cached,
        cacheStatus: "HIT",
      };
    }

    console.log("[CACHE MISS]", cacheKey);

  } catch (error) {
    console.error("[CACHE READ ERROR]", error);
  }

  // Layers 2 and 3: Protect Lichess.
  try {
    const individualLimit =
      await lichessLimiter.limit(ip);

    if (!individualLimit.success) {
      console.log("[RATE LIMIT] Individual Lichess");

      throw rateLimitError(
        individualLimit.reset,
        "Too many uncached requests. Please wait."
      );
    }

    const globalLimit =
      await globalLichessLimiter.limit("global");

    if (!globalLimit.success) {
      console.log("[RATE LIMIT] Global Lichess");

      throw rateLimitError(
        globalLimit.reset,
        "The World is busy. Please try again shortly."
      );
    }

  } catch (error) {
    if (error instanceof WorldMoveError) {
      throw error;
    }

    console.error("[RATE LIMIT ERROR]", error);

    throw new WorldMoveError(
      "Service temporarily unavailable.",
      503
    );
  }

  const token = process.env.LICHESS_API_TOKEN;

  if (!token) {
    throw new WorldMoveError(
      "Lichess API token is not configured.",
      500
    );
  }

  try {
    const lichessUrl = new URL(
      "https://explorer.lichess.org/lichess"
    );

    lichessUrl.searchParams.set(
      "variant",
      "standard"
    );

    lichessUrl.searchParams.set(
      "speeds",
      "ultraBullet,bullet,blitz,rapid,classical,correspondence"
    );

    lichessUrl.searchParams.set(
      "ratings",
      "0,1000,1200,1400,1600,1800,2000,2200,2500"
    );

    if (play) {
      lichessUrl.searchParams.set("play", play);
    }

    const response = await fetch(
      lichessUrl.toString(),
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      console.error(
        "[LICHESS API ERROR]",
        response.status
      );

      throw new WorldMoveError(
        "Failed to retrieve historical moves.",
        502
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.moves)) {
      throw new Error("Invalid Lichess response.");
    }

    const moves: LichessMove[] = data.moves;
    const bestMove = getMostCommonMove(moves);

    let result: CachedWorldMove;

    if (!bestMove) {
      result = {
        move: null,
        message: "No historical moves found",
      };
    } else {
      result = {
        move: bestMove.uci,
        notation: bestMove.san,
        gamesPlayed: getMoveFrequency(bestMove),
        averageRating: bestMove.averageRating,
      };
    }

    try {
      await cacheMove(cacheKey, result);
      console.log("[CACHE WRITE]", cacheKey);
    } catch (error) {
      console.error("[CACHE WRITE ERROR]", error);
    }

    return {
      data: result,
      cacheStatus: "MISS",
    };

  } catch (error) {
    if (error instanceof WorldMoveError) {
      throw error;
    }

    console.error("[WORLD MOVE ERROR]", error);

    throw new WorldMoveError(
      "Unable to retrieve World move.",
      502
    );
  }
}