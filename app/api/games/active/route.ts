import { NextResponse, connection } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { reconstructGame } from "@/lib/game";

export async function GET() {
  await connection();
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const storedGame = await prisma.game.findFirst({
      where: {
        userId: session.user.id,
        result: "IN_PROGRESS",
      },
      orderBy: [
        { startedAt: "desc" },
        { id: "desc" },
      ],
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

    const headers = {
      "Cache-Control": "private, no-store",
    };

    if (!storedGame) {
      return NextResponse.json(
        { game: null },
        { headers }
      );
    }

    const game = reconstructGame(storedGame.moves);

    return NextResponse.json(
      {
        game: {
          ...storedGame,
          fen: game.fen(),
          turn: game.turn(),
          moveCount: storedGame.moves.length,
        },
      },
      { headers }
    );

  } catch (error) {
    console.error("[ACTIVE GAME ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve active game." },
      { status: 500 }
    );
  }
}
