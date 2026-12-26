import { NextResponse, connection } from "next/server";
import { auth } from "@/auth";
import { getLeaderboard } from "@/lib/leaderboard";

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

    const leaderboard = await getLeaderboard();

    return NextResponse.json(
      { leaderboard },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("[LEADERBOARD ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve leaderboard." },
      { status: 500 }
    );
  }
}
