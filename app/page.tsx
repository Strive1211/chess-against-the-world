import ChessGame from "@/components/ChessGame";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 p-6">
      <h1 className="text-3xl font-bold">
        Chess Against the World
      </h1>

      <p className="text-gray-400">
        One player. Millions of minds.
      </p>

      <ChessGame />
    </main>
  );
}