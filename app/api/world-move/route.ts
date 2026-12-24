import { NextResponse } from "next/server";
import { getMostCommonMove, getMoveFrequency } from "@/lib/world";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const play = searchParams.get("play") ?? "";
  const token = process.env.LICHESS_API_TOKEN;

  if (!token) {
    return NextResponse.json(
      { error: "Lichess API token is missing" },
      { status: 500 }
    );
  }

  try {
    const lichessUrl = new URL(
  "https://explorer.lichess.org/lichess"
);

lichessUrl.searchParams.set("variant", "standard");

const url = new URL("https://explorer.lichess.org/lichess");

url.searchParams.set("variant", "standard");

url.searchParams.set(
  "speeds",
  "ultraBullet,bullet,blitz,rapid,classical,correspondence"
);

url.searchParams.set(
  "ratings",
  "0,1000,1200,1400,1600,1800,2000,2200,2500"
);

if (play) {
  url.searchParams.set("play", play);
}

if (play) {
  lichessUrl.searchParams.set("play", play);
}

const response = await fetch(lichessUrl.toString(), {
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  },
  cache: "no-store",
});

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Lichess API request failed",
          lichessStatus: response.status,
        },
        { status: 502 }
      );
    }

const data = await response.json();

const bestMove = getMostCommonMove(data.moves);

if (!bestMove) {
  return NextResponse.json({
    move: null,
    message: "No historical moves found",
  });
}

return NextResponse.json({
  move: bestMove.uci,
  notation: bestMove.san,
  gamesPlayed: getMoveFrequency(bestMove),
  averageRating: bestMove.averageRating,
});
  } catch {
    return NextResponse.json(
      { error: "Unable to retrieve Lichess data" },
      { status: 502 }
    );
  }
}