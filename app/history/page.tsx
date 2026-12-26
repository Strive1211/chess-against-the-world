import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getGameHistory } from "@/lib/game-history";
import Navbar from "@/components/Navbar";

type PageProps = {
  searchParams: Promise<{ page?: string }>;
};

async function HistoryContent({
  searchParams,
}: PageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const params = await searchParams;
  const requestedPage = Number(params.page ?? "1");

  const page =
    Number.isInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 1000
      ? requestedPage
      : 1;

  const history = await getGameHistory(
    session.user.id,
    page
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">

        <Navbar
          active="history"
          username={session.user.name}
        />

        <header className="mb-8">
          <h1 className="text-4xl font-bold">
            Game History
          </h1>

          <p className="mt-2 text-zinc-400">
            Your previous battles against the World.
          </p>
        </header>

        <div className="space-y-4">

          {history.games.map((game) => (
            <article
              key={game.id}
              className="rounded-xl border border-zinc-800
                         bg-zinc-900 p-5"
            >
              <div className="flex flex-wrap items-center
                              justify-between gap-4">

                <div>
                  <h2
                    className={`text-xl font-bold ${
                      game.result === "WIN"
                        ? "text-emerald-400"
                        : game.result === "LOSS"
                        ? "text-red-400"
                        : "text-zinc-400"
                    }`}
                  >
                    {game.result === "WIN"
                      ? "Victory"
                      : game.result === "LOSS"
                      ? "Defeat"
                      : game.result === "DRAW"
                      ? "Draw"
                      : "Abandoned"}
                  </h2>

                  <p className="mt-1 text-sm text-zinc-400">
                    {game.termination
                      ?.replaceAll("_", " ")
                      .toLowerCase()}
                  </p>
                </div>

                {game.isUniqueVictory && (
                  <span className="rounded-full bg-emerald-950
                                   px-3 py-1 text-sm text-emerald-400">
                    Unique Victory
                  </span>
                )}

              </div>

              <div className="mt-5 grid grid-cols-2
                              gap-4 sm:grid-cols-3">

                <div>
                  <p className="text-xs text-zinc-500">
                    Moves played
                  </p>
                  <p className="font-medium">
                    {game.moveCount}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-zinc-500">
                    Opponent
                  </p>
                  <p className="font-medium">
                    {game.engineUsed
                      ? `World + Engine (${game.engineRating ?? "Unknown"})`
                      : "Historical World"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-zinc-500">
                    Date (UTC)
                  </p>
                  <p className="font-medium">
                    {game.startedAt.toISOString().slice(0, 10)}
                  </p>
                </div>

              </div>
              <Link
  href={`/history/${game.id}`}
  className="mt-5 block rounded-lg bg-zinc-800
             px-4 py-3 text-center font-medium
             hover:bg-zinc-700"
>
  Replay Game →
</Link>
            </article>
          ))}

          {history.games.length === 0 && (
            <div className="rounded-xl border border-zinc-800
                            p-10 text-center text-zinc-400">
              No completed games on this page.
            </div>
          )}

        </div>

        <div className="mt-6 flex items-center justify-between">

          {page > 1 ? (
            <Link href={`/history?page=${page - 1}`}>
              ← Previous
            </Link>
          ) : <span />}

          <span className="text-zinc-400">
            Page {page}
          </span>

          {history.hasMore && page < 1000 ? (
            <Link href={`/history?page=${page + 1}`}>
              Next →
            </Link>
          ) : <span />}

        </div>

      </div>
    </main>
  );
}

export default function HistoryPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="p-6">Loading history...</p>}>
      <HistoryContent {...props} />
    </Suspense>
  );
}