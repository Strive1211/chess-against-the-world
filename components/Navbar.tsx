import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

type NavbarProps = {
  active: "dashboard" | "play" | "leaderboard" | "history";
  username?: string | null;
};

export default function Navbar({ active, username }: NavbarProps) {
  const links = [
    { id: "dashboard", label: "Stats", href: "/dashboard" },
    { id: "play", label: "Play", href: "/play" },
    { id: "leaderboard", label: "Rankings", href: "/leaderboard" },
    { id: "history", label: "History", href: "/history" },
  ];

  return (
    <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#294563] pb-3 font-mono">
      <Link href="/dashboard" className="text-sm font-bold uppercase tracking-wide text-[#a8ceff] sm:text-base">
        Chess Against the World
      </Link>
      <div className="order-last flex w-full min-w-0 flex-wrap items-center gap-1 lg:order-none lg:w-auto">
        {links.map((link) => (
          <Link
            key={link.id}
            href={link.href}
            aria-current={active === link.id ? "page" : undefined}
            className={`border px-2 py-2 text-xs font-medium uppercase transition-colors sm:px-3 sm:text-sm ${
              active === link.id
                ? "border-[#4f8dd2] bg-[#174375] text-[#d5e5f5]"
                : "border-transparent text-[#a0b6d0] hover:border-[#294563] hover:bg-[#101d30]"
            }`}
          >
            {active === link.id ? `[ ${link.label} ]` : link.label}
          </Link>
        ))}
      </div>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <span title={username ?? undefined} className="max-w-[12ch] truncate text-xs text-[#8299b5] sm:max-w-[20ch]">
          {username}
        </span>
        <LogoutButton />
      </div>
    </nav>
  );
}

