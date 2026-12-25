import type { PlayerStats as PlayerStatsData } from "@/lib/stats";

type Props = {
  stats: PlayerStatsData;
};

export default function PlayerStats({ stats }: Props) {
  const percentage = (count: number) =>
    stats.gamesPlayed > 0
      ? (count / stats.gamesPlayed) * 100
      : 0;

  const summary = [
    { label: "Games played", value: stats.gamesPlayed },
    { label: "Total wins", value: stats.totalWins },
    { label: "Win rate", value: `${stats.winRate}%` },
  ];

  const breakdown = [
    { label: "Historical-only wins", value: stats.historicalWins },
    { label: "Engine-assisted World wins", value: stats.engineWins },
    { label: "Repeat wins", value: stats.repeatWins },
    { label: "Abandoned games", value: stats.abandonedGames },
    { label: "Active games", value: stats.activeGames },
  ];

  return (
    <div className="space-y-6">
      {/* Unique victories */}
      <section className="rounded-2xl bg-emerald-950 p-6 text-white">
        <p className="text-sm font-medium uppercase tracking-wider text-emerald-200">
          Unique victories
        </p>

        <p className="mt-2 text-5xl font-bold">
          {stats.uniqueWins}
        </p>

        <p className="mt-2 text-sm text-emerald-200">
          Every distinct victory counts.
        </p>
      </section>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summary.map(({ label, value }) => (
          <section
            key={label}
            className="rounded-xl border border-zinc-700 bg-zinc-900 p-5"
          >
            <p className="text-sm text-zinc-400">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </section>
        ))}
      </div>

      {/* Game results */}
      <section className="rounded-xl border border-zinc-700 bg-zinc-900 p-6">
        <h2 className="mb-4 text-lg font-semibold">
          Game results
        </h2>

        <div className="flex h-4 overflow-hidden rounded-full bg-zinc-700">
          <div
            className="bg-emerald-500"
            style={{ width: `${percentage(stats.totalWins)}%` }}
          />
          <div
            className="bg-red-500"
            style={{ width: `${percentage(stats.losses)}%` }}
          />
          <div
            className="bg-zinc-400"
            style={{ width: `${percentage(stats.draws)}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
          <span className="text-emerald-400">
            Wins: {stats.totalWins}
          </span>

          <span className="text-red-400">
            Losses: {stats.losses}
          </span>

          <span className="text-zinc-400">
            Draws: {stats.draws}
          </span>
        </div>

        {stats.gamesPlayed === 0 && (
          <p className="mt-4 text-sm text-zinc-400">
            Complete your first game to see your results.
          </p>
        )}
      </section>

      {/* Victory breakdown */}
      <section className="rounded-xl border border-zinc-700 bg-zinc-900 p-6">
        <h2 className="mb-4 text-lg font-semibold">
          Victory breakdown
        </h2>

        <div className="divide-y divide-zinc-700">
          {breakdown.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4 py-3"
            >
              <span className="text-sm text-zinc-400">
                {label}
              </span>

              <span className="font-semibold">{value}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}