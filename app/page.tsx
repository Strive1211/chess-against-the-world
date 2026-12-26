import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AuthForm from "@/components/AuthForm";

async function AuthenticationGate() {
  await connection();
  const session = await auth();

  if (session?.user?.id) {
    redirect("/play");
  }

  return <AuthForm />;
}

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#091323] px-4 py-10 text-[#d5e5f5] sm:px-8">
      <div className="grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <section>
          <div className="mb-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-[#83bfff]">
            <span className="h-2 w-2 bg-[#4eaaff]" aria-hidden="true" />
            Human vs. World
          </div>
          <h1 className="text-4xl font-bold uppercase leading-[1.12] tracking-tight sm:text-5xl xl:text-6xl">
            Chess Against
            <span className="block text-[#83bfff]">the World.</span>
          </h1>
          <p className="mt-5 text-lg text-[#d5e5f5]">
            One player. Millions of minds.
          </p>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#a0b6d0] sm:text-base">
            Play against the most common replies from real chess games.
            When history runs out, a chess engine takes over.
          </p>
          <div className="mt-8 border-y border-dashed border-[#36577e] py-4 text-sm text-[#a0b6d0]">
            <p><span className="text-[#83bfff]">&gt;</span> Play against real historical moves.</p>
            <p className="mt-2"><span className="text-[#83bfff]">&gt;</span> Earn unique victories and climb the rankings.</p>
          </div>
        </section>

        <section className="flex justify-center">
          <Suspense fallback={<p className="text-[#a0b6d0]">Loading...</p>}>
            <AuthenticationGate />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

