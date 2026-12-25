import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { terminateGameSchema } from "@/lib/validation/game";
import { reconstructGame } from "@/lib/game";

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

    const { gameId } = await params;
    const userId = session.user.id;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const validation =
      terminateGameSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid termination request." },
        { status: 400 }
      );
    }

    const { action, expectedMoveCount } =
      validation.data;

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

    if (
      action === "SURRENDER" &&
      storedGame.moves.length === 0
    ) {
      return NextResponse.json(
        { error: "Cannot surrender an unstarted game." },
        { status: 400 }
      );
    }

    const game = reconstructGame(storedGame.moves);

    if (game.isGameOver()) {
      return NextResponse.json(
        { error: "Game has already ended." },
        { status: 409 }
      );
    }

    const result =
      action === "SURRENDER"
        ? "LOSS"
        : "ABANDONED";

    const termination =
      action === "SURRENDER"
        ? "SURRENDER"
        : "ABANDONMENT";

    const completedAt = new Date();

    const update = await prisma.game.updateMany({
      where: {
        id: gameId,
        userId,
        result: "IN_PROGRESS",
        moves: {
          equals: storedGame.moves,
        },
      },
      data: {
        result,
        termination,
        completedAt,
      },
    });

    if (update.count !== 1) {
      return NextResponse.json(
        { error: "Game state has changed." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      id: gameId,
      moves: storedGame.moves,
      result,
      termination,
      completedAt,
      engineUsed: storedGame.engineUsed,
      engineRating: storedGame.engineRating,
      fen: game.fen(),
      turn: game.turn(),
      moveCount: storedGame.moves.length,
    });

  } catch (error) {
    console.error("[TERMINATE GAME ERROR]", error);

    return NextResponse.json(
      { error: "Unable to terminate game." },
      { status: 500 }
    );
  }
}