import { NextResponse } from "next/server";
import { finalizeMove, GameConflictError } from "@/lib/game-finalization";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { playerMoveSchema } from "@/lib/validation/game";
import {
  reconstructGame,
  applyUciMove,
} from "@/lib/game";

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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const validation = playerMoveSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid move submission." },
        { status: 400 }
      );
    }

    const { move, expectedMoveCount } = validation.data;

    const storedGame = await prisma.game.findFirst({
      where: {
        id: gameId,
        userId: session.user.id,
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

    if (game.turn() !== "w") {
      return NextResponse.json(
        { error: "It is the World's turn." },
        { status: 409 }
      );
    }

    let appliedMove;

    try {
      appliedMove = applyUciMove(game, move);
    } catch {
      return NextResponse.json(
        { error: "Illegal chess move." },
        { status: 400 }
      );
    }

    const normalizedMove =
      appliedMove.from +
      appliedMove.to +
      (appliedMove.promotion ?? "");

    const updatedMoves = [
      ...storedGame.moves,
      normalizedMove,
    ];

    const finalized = await finalizeMove({
      gameId,
      userId: session.user.id,
      previousMoves: storedGame.moves,
      moves: updatedMoves,
    });

    return NextResponse.json(finalized);

  } catch (error) {
    if (error instanceof GameConflictError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      );
    }

    console.error("[PLAYER MOVE ERROR]", error);

    return NextResponse.json(
      { error: "Unable to process move." },
      { status: 500 }
    );
  }
}
