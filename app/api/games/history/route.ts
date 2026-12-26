import { NextResponse, connection } from "next/server";
import { auth } from "@/auth";
import { getGameHistory } from "@/lib/game-history";

export async function GET(request: Request) {
  await connection();

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const page = Number(searchParams.get("page") ?? "1");

    if (!Number.isInteger(page) || page < 1 || page > 1000) {
      return NextResponse.json(
        { error: "Invalid page number." },
        { status: 400 }
      );
    }

    const history = await getGameHistory(
      session.user.id,
      page
    );

    return NextResponse.json(history, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });

  } catch (error) {
    console.error("[GAME HISTORY ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve game history." },
      { status: 500 }
    );
  }
}