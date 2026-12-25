import { auth } from "@/auth";
import { NextResponse } from "next/server";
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

function getClientIP(request: Request): string {
  if (process.env.VERCEL === "1") {
    return (
      request.headers
        .get("x-vercel-forwarded-for")
        ?.split(",")[0]
        .trim() || "unknown"
    );
  }

  return "local";
}

function rateLimitResponse(reset: number, message: string) {
  const retryAfter = Math.max(
    1,
    Math.ceil((reset - Date.now()) / 1000)
  );

  return NextResponse.json(
    {
      error: message,
      retryAfter,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
      },
    }
  );
}

export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }
  } catch {
    console.error("[AUTH] Session verification failed.");

    return NextResponse.json(
      { error: "Authentication temporarily unavailable." },
      { status: 503 }
    );
  }

  const ip = getClientIP(request);
  // Layer 1: Limit all requests per IP.
  try {
    const limit = await worldMoveLimiter.limit(ip);

    if (!limit.success) {
      console.log("[RATE LIMIT] World Move API");

      return rateLimitResponse(
        limit.reset,
        "Too many requests. Please wait."
      );
    }
  } catch (error) {
    console.error("[RATE LIMIT ERROR]", error);

    return NextResponse.json(
      { error: "Service temporarily unavailable." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const play = searchParams.get("play") ?? "";

  if (play.length > 6000) {
    return NextResponse.json(
      { error: "Move history is too long." },
      { status: 400 }
    );
  }

  let cacheKey: string;

  try {
    cacheKey = getPositionCacheKey(play);
  } catch {
    return NextResponse.json(
      { error: "Invalid move history." },
      { status: 400 }
    );
  }

  // Return cached moves without contacting Lichess.
  try {
    const cached = await getCachedMove(cacheKey);

    if (cached !== null) {
      console.log("[CACHE HIT]", cacheKey);

      return NextResponse.json(cached, {
        headers: {
          "X-Cache": "HIT",
        },
      });
    }

    console.log("[CACHE MISS]", cacheKey);
  } catch (error) {
    console.error("[CACHE READ ERROR]", error);
  }

  // Layers 2 and 3: Protect the Lichess API.
  try {
    const individualLimit = await lichessLimiter.limit(ip);

    if (!individualLimit.success) {
      console.log("[RATE LIMIT] Individual Lichess");

      return rateLimitResponse(
        individualLimit.reset,
        "Too many uncached requests. Please wait."
      );
    }

    const globalLimit = await globalLichessLimiter.limit("global");

    if (!globalLimit.success) {
      console.log("[RATE LIMIT] Global Lichess");

      return rateLimitResponse(
        globalLimit.reset,
        "The World is busy. Please try again shortly."
      );
    }
  } catch (error) {
    console.error("[RATE LIMIT ERROR]", error);

    return NextResponse.json(
      { error: "Service temporarily unavailable." },
      { status: 503 }
    );
  }

  const token = process.env.LICHESS_API_TOKEN;

  if (!token) {
    return NextResponse.json(
      { error: "Lichess API token is not configured." },
      { status: 500 }
    );
  }

  try {
    const lichessUrl = new URL(
      "https://explorer.lichess.org/lichess"
    );

    lichessUrl.searchParams.set("variant", "standard");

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

    const response = await fetch(lichessUrl.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.error("[LICHESS API ERROR]", response.status);

      return NextResponse.json(
        { error: "Failed to retrieve historical moves." },
        { status: 502 }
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

    return NextResponse.json(result, {
      headers: {
        "X-Cache": "MISS",
      },
    });
  } catch (error) {
    console.error("[WORLD MOVE ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve World move." },
      { status: 502 }
    );
  }
}
