import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getPlayerStats } from "@/lib/stats";
import PlayerStats from "@/components/PlayerStats";
import Navbar from "@/components/Navbar";

async function DashboardContent() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const stats = await getPlayerStats(session.user.id);

  return (
    <main className="min-h-screen bg-zinc-950 text-[#d5e5f5]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">

        <Navbar
          active="dashboard"
          username={session.user.name}
        />

        <header className="mb-8">
          <h1 className="break-words text-2xl font-bold uppercase tracking-wide text-[#d5e5f5] sm:text-4xl">
            Welcome, {session.user.name ?? "Player"}!
          </h1>

          <p className="mt-2 text-zinc-400">
            Your performance against the World.
          </p>
        </header>

        <PlayerStats stats={stats} />

        <Link
          href="/play"
          className="mt-6 block border border-[#4f8dd2] bg-[#174375]
                     px-6 py-4 text-center font-semibold
                     transition-colors hover:bg-[#255a93]"
        >
          {stats.activeGames > 0
            ? "Resume Game"
            : "Play Against the World"} →
        </Link>

      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center
                        justify-center bg-zinc-950 text-zinc-400">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
