import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Navbar from "@/components/Navbar";
import GameReplay from "@/components/GameReplay";

type PageProps = {
  params: Promise<{ gameId: string }>;
};

async function ReplayContent({ params }: PageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const { gameId } = await params;

  const game = await prisma.game.findFirst({
    where: {
      id: gameId,
      userId: session.user.id,
      verified: true,
      result: {
        not: "IN_PROGRESS",
      },
    },
    select: {
      id: true,
      moves: true,
      result: true,
      termination: true,
      engineUsed: true,
      engineRating: true,
    },
  });

  if (!game) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-[#d5e5f5]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">

        <Navbar
          active="history"
          username={session.user.name}
        />

        <Link
          href="/history"
          className="text-sm text-zinc-400 hover:text-white"
        >
          ← Back to Game History
        </Link>

        <header className="my-8 text-center">

          <h1 className="text-2xl font-bold uppercase tracking-wide sm:text-3xl">
            Game Replay
          </h1>

          <p className="mt-2 text-zinc-400">
            {game.result} — {game.termination
              ?.replaceAll("_", " ")
              .toLowerCase()}
          </p>

        </header>

        <GameReplay
          key={game.id}
          moves={game.moves}
        />

      </div>
    </main>
  );
}

export default function ReplayPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="p-6">Loading replay...</p>}>
      <ReplayContent {...props} />
    </Suspense>
  );
}
