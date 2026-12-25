import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { reconstructGame } from "@/lib/game";

export async function GET(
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

    const storedGame = await prisma.game.findFirst({
      where: {
        id: gameId,
        userId: session.user.id,
      },
      select: {
        id: true,
        moves: true,
        result: true,
        termination: true,
        engineUsed: true,
        engineRating: true,
        historicalRatingSum: true,
        historicalMoveCount: true,
        startedAt: true,
        completedAt: true,
      },
    });

    if (!storedGame) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 }
      );
    }

    const game = reconstructGame(storedGame.moves);

    return NextResponse.json(
      {
        ...storedGame,
        fen: game.fen(),
        turn: game.turn(),
        moveCount: storedGame.moves.length,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error("[GET GAME ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve game." },
      { status: 500 }
    );
  }
}