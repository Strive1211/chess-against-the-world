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
    { label: "Wins with engine fallback", value: stats.engineWins },
    { label: "Repeat wins", value: stats.repeatWins },
    { label: "Abandoned games", value: stats.abandonedGames },
    { label: "Active games", value: stats.activeGames },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="border border-[#4f8dd2] bg-[#10223b] p-5 sm:p-6">
        <p className="text-xs uppercase tracking-widest text-[#83bfff]">Unique victories</p>
        <p className="mt-4 break-all text-5xl font-bold tabular-nums text-[#d5e5f5] sm:text-6xl">
          {stats.uniqueWins.toString().padStart(3, "0")}
        </p>
        <p className="mt-4 border-t border-[#36577e] pt-3 text-sm text-[#a0b6d0]">
          Distinct verified wins count toward your rank.
        </p>
      </section>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        {summary.map(({label, value}) => (
          <section key={label} className="flex flex-col justify-center border border-[#294563] bg-[#101d30] p-4">
            <p className="text-xs uppercase tracking-wider text-[#a0b6d0]">{label}</p>
            <p className="mt-3 break-all text-2xl font-bold tabular-nums text-[#a8ceff]">{value}</p>
          </section>
        ))}
      </div>
      <section className="border border-[#294563] bg-[#101d30] p-5 lg:col-span-2">
        <h2 className="border-b border-dashed border-[#36577e] pb-3 text-sm font-medium uppercase tracking-widest text-[#a8ceff]">
          Game results
        </h2>
        <div className="mt-5 flex h-4 overflow-hidden border border-[#36577e] bg-[#08111f]"
             role="img" aria-label={`Wins ${stats.totalWins}, losses ${stats.losses}, draws ${stats.draws}`}>
          <div className="bg-[#4eaaff]" style={{width: `${percentage(stats.totalWins)}%`}} />
          <div className="bg-[#e47782]" style={{width: `${percentage(stats.losses)}%`}} />
          <div className="bg-[#8299b5]" style={{width: `${percentage(stats.draws)}%`}} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-xs sm:text-sm">
          <span className="text-[#83bfff]">Wins: {stats.totalWins}</span>
          <span className="text-[#f4a0a0]">Losses: {stats.losses}</span>
          <span className="text-[#a0b6d0]">Draws: {stats.draws}</span>
        </div>
        {stats.gamesPlayed === 0 && (
          <p className="mt-4 text-sm text-[#a0b6d0]">Complete your first game to see your results.</p>
        )}
      </section>
      <section className="border border-[#294563] bg-[#101d30] p-5 lg:col-span-2">
        <h2 className="border-b border-dashed border-[#36577e] pb-3 text-sm font-medium uppercase tracking-widest text-[#a8ceff]">
          Performance breakdown
        </h2>
        <div className="divide-y divide-[#294563]">
          {breakdown.map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between gap-3 py-3">
              <span className="text-sm text-[#a0b6d0]">{label}</span>
              <span className="shrink-0 font-semibold tabular-nums">{value}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

