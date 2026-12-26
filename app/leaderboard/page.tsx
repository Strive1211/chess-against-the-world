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
    <main className="min-h-screen bg-zinc-950 text-[#d5e5f5]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">

        <Navbar
          active="leaderboard"
          username={session.user.name}
        />

        <header className="mb-8">
          <h1 className="text-2xl font-bold uppercase tracking-wide sm:text-4xl">
            Global Leaderboard
          </h1>

          <p className="mt-2 text-zinc-400">
            Ranked by unique victories against the World.
          </p>
        </header>

        <div className="overflow-x-auto rounded-sm
                        border border-zinc-800">

          <table className="w-full min-w-[380px] text-left tabular-nums">

            <thead className="bg-zinc-900 text-xs uppercase tracking-wider text-[#a0b6d0]">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-4">Rank</th>
                <th className="px-3 py-3 sm:px-5 sm:py-4">Player</th>
                <th className="px-3 py-3 sm:px-5 sm:py-4 text-right">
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
                        ? "bg-[#174375]/50"
                        : "hover:bg-zinc-900"
                    }`}
                  >
                    <td className="px-3 py-3 sm:px-5 sm:py-4 font-bold">
                      {player.rank.toString().padStart(3, "0")}
                    </td>

                    <td className="px-3 py-3 sm:px-5 sm:py-4 font-medium">
                      {player.username}

                      {isCurrentUser && (
                        <span className="ml-2 text-sm
                                         text-[#83bfff]">
                          (You)
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 sm:px-5 sm:py-4 text-right
                                   font-bold text-[#83bfff]">
                      {player.uniqueWins.toString().padStart(3, "0")}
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
