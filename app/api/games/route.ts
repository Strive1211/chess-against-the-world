import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

const gameSelect = {
  id: true,
  moves: true,
  result: true,
  engineUsed: true,
  engineRating: true,
  startedAt: true,
} as const;

export async function POST() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    const findActiveGame = () =>
      prisma.game.findFirst({
        where: {
          userId,
          result: "IN_PROGRESS",
        },
        select: gameSelect,
      });

    const existingGame = await findActiveGame();

    if (existingGame) {
      return NextResponse.json(existingGame, {
        status: 200,
      });
    }

    try {
    const game = await prisma.game.create({
  data: {
    userId,
    verified: true,
  },
  select: gameSelect,
});

      return NextResponse.json(game, {
        status: 201,
      });

    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const activeGame = await findActiveGame();

        if (activeGame) {
          return NextResponse.json(activeGame, {
            status: 200,
          });
        }
      }

      throw error;
    }

  } catch (error) {
    console.error("[CREATE GAME ERROR]", error);

    return NextResponse.json(
      { error: "Unable to create game." },
      { status: 500 }
    );
  }
}