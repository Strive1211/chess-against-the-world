import { NextResponse, connection } from "next/server";
import { auth } from "@/auth";
import { getPlayerStats } from "@/lib/stats";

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

    const stats = await getPlayerStats(
      session.user.id
    );

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[PLAYER STATS ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve statistics." },
      { status: 500 }
    );
  }
}
