import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getLeaderboard } from "@/lib/leaderboard";
import Navbar from "@/components/Navbar";

async function LeaderboardContent() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const leaderboard = await getLeaderboard();

  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">

        <Navbar
          active="leaderboard"
          username={session.user.name}
        />

        <header className="mb-8">
          <h1 className="text-4xl font-bold">
            Global Leaderboard
          </h1>

          <p className="mt-2 text-zinc-400">
            Ranked by unique victories against the World.
          </p>
        </header>

        <div className="overflow-x-auto rounded-xl
                        border border-zinc-800">

          <table className="w-full text-left">

            <thead className="bg-zinc-900 text-zinc-400">
              <tr>
                <th className="px-5 py-4">Rank</th>
                <th className="px-5 py-4">Player</th>
                <th className="px-5 py-4 text-right">
                  Unique Wins
                </th>
              </tr>
            </thead>

            <tbody>
              {leaderboard.map((player) => {
                const isCurrentUser =
                    player.username === session.user?.name;

                return (
                  <tr
                    key={player.username}
                    className={`border-t border-zinc-800 ${
                      isCurrentUser
                        ? "bg-emerald-950/60"
                        : "hover:bg-zinc-900"
                    }`}
                  >
                    <td className="px-5 py-4 font-bold">
                      {player.rank === 1
                        ? "🥇"
                        : player.rank === 2
                        ? "🥈"
                        : player.rank === 3
                        ? "🥉"
                        : `#${player.rank}`}
                    </td>

                    <td className="px-5 py-4 font-medium">
                      {player.username}

                      {isCurrentUser && (
                        <span className="ml-2 text-sm
                                         text-emerald-400">
                          (You)
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right
                                   font-bold text-emerald-400">
                      {player.uniqueWins}
                    </td>
                  </tr>
                );
              })}

              {leaderboard.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="p-10 text-center text-zinc-400"
                  >
                    Nobody has defeated the World yet.
                    Be the first!
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>

      </div>
    </main>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-center">
          Loading leaderboard...
        </p>
      }
    >
      <LeaderboardContent />
    </Suspense>
  );
}