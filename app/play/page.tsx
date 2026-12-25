import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ChessGame from "@/components/ChessGame";
import LogoutButton from "@/components/LogoutButton";

async function ProtectedChessGame() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-6xl">

        <nav className="mb-8 flex items-center
          justify-between gap-4 border-b
          border-gray-500/30 pb-4">

          <div className="flex items-center gap-3">
            <span className="text-3xl">
              {"\u265A"}
            </span>

            <div>
              <p className="text-xs text-gray-500">
                Playing as
              </p>

              <p className="font-semibold">
                {session.user.name}
              </p>
            </div>
          </div>

          <LogoutButton />

        </nav>

        <header className="mb-8 text-center">
          <h1 className="text-4xl font-bold">
            Chess Against the World
          </h1>

          <p className="mt-2 text-gray-500">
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
    <Suspense fallback={<p className="p-6">Loading game...</p>}>
      <ProtectedChessGame />
    </Suspense>
  );
}