import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

type NavbarProps = {
  active: "dashboard" | "play" | "leaderboard" | "history";
  username?: string | null;
};

export default function Navbar({
  active,
  username,
}: NavbarProps) {
  const links = [
    { id: "dashboard", label: "Dashboard", href: "/dashboard" },
    { id: "play", label: "Play", href: "/play" },
    { id: "leaderboard", label: "Leaderboard", href: "/leaderboard" },
    { id: "history", label: "History", href: "/history" },
  ];

  return (
    <nav className="mb-8 flex flex-wrap items-center
                    justify-between gap-4 border-b
                    border-zinc-800 pb-4">

      <Link
        href="/dashboard"
        className="text-lg font-bold"
      >
        ♟ The World
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        {links.map((link) => (
          <Link
            key={link.id}
            href={link.href}
            aria-current={
              active === link.id ? "page" : undefined
            }
            className={`rounded-lg px-3 py-2 text-sm
              font-medium transition-colors ${
                active === link.id
                  ? "bg-emerald-700 text-white"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
              }`}
          >
            {link.label}
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <span className="text-sm text-zinc-400">
          {username}
        </span>

        <LogoutButton />
      </div>

    </nav>
  );
}