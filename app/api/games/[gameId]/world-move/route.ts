import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getClientIP } from "@/lib/request";
import { normalizeMove } from "@/lib/chess";
import { worldMoveSchema } from "@/lib/validation/game";
import { getServerEngineMove } from "@/lib/server-engine";

import {
  reconstructGame,
  applyUciMove,
  getGameResult,
} from "@/lib/game";

import {
  getHistoricalWorldMove,
  WorldMoveError,
} from "@/lib/world-service";

import {
  engineUserLimiter,
  engineIPLimiter,
  globalEngineLimiter,
} from "@/lib/ratelimit";

function calculateEngineRating(
  sum: number,
  count: number
): number {
  return count > 0
    ? Math.round(sum / count)
    : 1500;
}

function engineRateLimitError(reset: number) {
  return new WorldMoveError(
    "The World is busy. Please try again shortly.",
    429,
    Math.max(
      1,
      Math.ceil((reset - Date.now()) / 1000)
    )
  );
}

async function checkEngineLimits(
  userId: string,
  ip: string
) {
  try {
    const userLimit =
      await engineUserLimiter.limit(userId);

    if (!userLimit.success) {
      throw engineRateLimitError(userLimit.reset);
    }

    const ipLimit =
      await engineIPLimiter.limit(ip);

    if (!ipLimit.success) {
      throw engineRateLimitError(ipLimit.reset);
    }

    const globalLimit =
      await globalEngineLimiter.limit("global");

    if (!globalLimit.success) {
      throw engineRateLimitError(globalLimit.reset);
    }
  } catch (error) {
    if (error instanceof WorldMoveError) {
      throw error;
    }

    console.error("[ENGINE RATE LIMIT ERROR]", error);

    throw new WorldMoveError(
      "Engine temporarily unavailable.",
      503
    );
  }
}

export async function POST(
  request: Request,
  { params }: {
    params: Promise<{ gameId: string }>;
  }
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const ip = getClientIP(request);
    const { gameId } = await params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const validation = worldMoveSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid World move request." },
        { status: 400 }
      );
    }

    const { expectedMoveCount } = validation.data;

    const storedGame = await prisma.game.findFirst({
      where: {
        id: gameId,
        userId,
      },
    });

    if (!storedGame) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 }
      );
    }

    if (storedGame.result !== "IN_PROGRESS") {
      return NextResponse.json(
        { error: "Game has already ended." },
        { status: 409 }
      );
    }

    if (storedGame.moves.length !== expectedMoveCount) {
      return NextResponse.json(
        { error: "Game state has changed." },
        { status: 409 }
      );
    }

    const game = reconstructGame(storedGame.moves);

    if (game.turn() !== "b") {
      return NextResponse.json(
        { error: "It is the player's turn." },
        { status: 409 }
      );
    }

    if (game.isGameOver()) {
      return NextResponse.json(
        { error: "Game has already ended." },
        { status: 409 }
      );
    }

    let move: string | null = null;

    let engineUsed = storedGame.engineUsed;
    let engineRating = storedGame.engineRating;
    let engineTakeover = false;

    let historicalRatingSum =
      storedGame.historicalRatingSum;

    let historicalMoveCount =
      storedGame.historicalMoveCount;

    let averageRating: number | undefined;
    let gamesPlayed: number | undefined;
    let cacheStatus: "HIT" | "MISS" | undefined;

    // Search historical moves only before takeover.
    if (!engineUsed) {
      const historicalResult =
        await getHistoricalWorldMove(
          storedGame.moves.join(","),
          ip
        );

      const historicalMove = historicalResult.data;

      cacheStatus = historicalResult.cacheStatus;

      if (historicalMove.move !== null) {
        move = historicalMove.move;
        averageRating = historicalMove.averageRating;
        gamesPlayed = historicalMove.gamesPlayed;

        if (
          typeof averageRating === "number" &&
          Number.isFinite(averageRating) &&
          averageRating > 0
        ) {
          historicalRatingSum += averageRating;
          historicalMoveCount += 1;
        }

      } else {
        // No historical moves remain.
        engineUsed = true;
        engineTakeover = true;

        engineRating = calculateEngineRating(
          historicalRatingSum,
          historicalMoveCount
        );
      }
    }

    // Generate an engine move when takeover is required
    // or has already occurred.
    if (engineUsed) {
      if (
        engineRating === null ||
        !Number.isFinite(engineRating) ||
        engineRating <= 0
      ) {
        throw new Error("Invalid stored engine rating.");
      }

      await checkEngineLimits(userId, ip);

      try {
        move = await getServerEngineMove(
          storedGame.moves,
          engineRating
        );
      } catch (error) {
        console.error("[STOCKFISH ERROR]", error);

        throw new WorldMoveError(
          "The engine could not make a move. Please retry.",
          503
        );
      }
    }

    if (move === null) {
      throw new Error("No World move generated.");
    }

    // Normalize castling and validate legality.
    move = normalizeMove(game, move);

    const appliedMove = applyUciMove(game, move);

    const normalizedMove =
      appliedMove.from +
      appliedMove.to +
      (appliedMove.promotion ?? "");

    const updatedMoves = [
      ...storedGame.moves,
      normalizedMove,
    ];

    const outcome = getGameResult(game);

    // Save the move, ratings, engine state and result
    // together in one atomic operation.
    const update = await prisma.game.updateMany({
      where: {
        id: gameId,
        userId,
        result: "IN_PROGRESS",
        engineUsed: storedGame.engineUsed,
        engineRating: storedGame.engineRating,
        moves: {
          equals: storedGame.moves,
        },
      },
      data: {
        moves: updatedMoves,
        historicalRatingSum,
        historicalMoveCount,
        engineUsed,
        engineRating,
        result: outcome.result,
        termination: outcome.termination,
        completedAt:
          outcome.result !== "IN_PROGRESS"
            ? new Date()
            : null,
      },
    });

    if (update.count !== 1) {
      return NextResponse.json(
        { error: "Game state has changed." },
        { status: 409 }
      );
    }

    if (engineTakeover) {
      console.log("[ENGINE TAKEOVER]", {
        gameId,
        engineRating,
      });
    }

    const headers: Record<string, string> = {};

    if (cacheStatus !== undefined) {
      headers["X-Cache"] = cacheStatus;
    }

    return NextResponse.json(
      {
        id: gameId,
        moves: updatedMoves,
        move: normalizedMove,
        notation: appliedMove.san,

        moveSource: engineUsed
          ? "ENGINE"
          : "HISTORICAL",

        averageRating,
        gamesPlayed,

        historicalRatingSum,
        historicalMoveCount,

        calculatedEngineRating: calculateEngineRating(
          historicalRatingSum,
          historicalMoveCount
        ),

        engineUsed,
        engineRating,
        engineTakeover,
        engineRequired: false,

        fen: game.fen(),
        turn: game.turn(),
        result: outcome.result,
        termination: outcome.termination,
      },
      { headers }
    );

  } catch (error) {
    if (error instanceof WorldMoveError) {
      const headers: Record<string, string> = {};

      if (error.retryAfter !== undefined) {
        headers["Retry-After"] =
          String(error.retryAfter);
      }

      return NextResponse.json(
        {
          error: error.message,
          ...(error.retryAfter !== undefined
            ? { retryAfter: error.retryAfter }
            : {}),
        },
        {
          status: error.status,
          headers,
        }
      );
    }

    console.error(
      "[PERSISTENT WORLD MOVE ERROR]",
      error
    );

    return NextResponse.json(
      { error: "Unable to process World move." },
      { status: 500 }
    );
  }
}