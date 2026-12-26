import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AuthForm from "@/components/AuthForm";
import Navbar from "@/components/Navbar";

async function AuthenticationGate() {
  const session = await auth();

  if (session?.user?.id) {
    redirect("/play");
  }

  return <AuthForm />;
}

export default function Home() {
  return (
    <main className="flex min-h-screen items-center
      justify-center bg-slate-950 px-6 py-12 text-white">

      <div className="grid w-full max-w-6xl items-center
        gap-12 lg:grid-cols-2">

        <section className="text-center lg:text-left">

          <div className="mb-6 text-8xl text-amber-400">
            {"\u265A"}
          </div>

          <h1 className="text-4xl font-bold tracking-tight
            sm:text-5xl lg:text-6xl">
            Chess Against
            <span className="block text-amber-400">
              the World.
            </span>
          </h1>

          <p className="mt-6 text-xl text-slate-300">
            One player. Millions of minds.
          </p>

          <p className="mx-auto mt-4 max-w-md
            leading-relaxed text-slate-400 lg:mx-0">
            Challenge the collective intelligence of
            millions of chess players. Every historical
            move is chosen based on how the world has
            actually played.
          </p>

          <p className="mt-8 text-sm font-medium
            text-amber-400">
            Free to register. Free to play.
          </p>

        </section>

        <section className="flex justify-center">
          <Suspense fallback={
            <p className="text-slate-400">Loading...</p>
          }>
            <AuthenticationGate />
          </Suspense>
        </section>

      </div>
    </main>
  );
}