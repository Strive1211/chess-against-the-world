import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import ChessGame from "@/components/ChessGame";
import Navbar from "@/components/Navbar";

async function ProtectedChessGame() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return (
    <main className="min-h-screen bg-[#091323] px-3 py-4 sm:p-6 text-white">
      <div className="mx-auto max-w-6xl">

        <Navbar
          active="play"
          username={session.user.name}
        />

        <header className="mb-8 text-center">
          <h1 className="text-xl font-bold uppercase tracking-wide text-[#d5e5f5] sm:text-3xl">
            Chess Against the World
          </h1>

          <p className="mt-2 text-[#8299b5]">
            One player. Millions of minds.
          </p>
        </header>

        <ChessGame />

      </div>
    </main>
  );
}

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <p className="p-6">Loading game...</p>
      }
    >
      <ProtectedChessGame />
    </Suspense>
  );
}
