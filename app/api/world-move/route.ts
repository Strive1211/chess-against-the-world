import { NextResponse, connection } from "next/server";
import { auth } from "@/auth";
import { getClientIP } from "@/lib/request";

import {
  getHistoricalWorldMove,
  WorldMoveError,
} from "@/lib/world-service";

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
  } catch {
    console.error("[AUTH] Session verification failed.");

    return NextResponse.json(
      { error: "Authentication temporarily unavailable." },
      { status: 503 }
    );
  }

  const ip = getClientIP(request);

  const { searchParams } = new URL(request.url);
  const play = searchParams.get("play") ?? "";

  try {
    const result = await getHistoricalWorldMove(
      play,
      ip
    );

    return NextResponse.json(result.data, {
      headers: {
        "X-Cache": result.cacheStatus,
      },
    });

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

    console.error("[WORLD MOVE ERROR]", error);

    return NextResponse.json(
      { error: "Unable to retrieve World move." },
      { status: 500 }
    );
  }
}
