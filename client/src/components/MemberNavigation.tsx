import { BarChart3, Compass, Pencil, Rss, UserRound } from "lucide-react";
import { Link, useLocation } from "wouter";
import WhoAreWeMark from "./WhoAreWeMark";
import ProfileSwitcher from "./ProfileSwitcher";

type Portal = { id: number; displayName: string };
export default function MemberNavigation({
  activeProfile,
  children,
}: {
  activeProfile?: Portal;
  children?: React.ReactNode;
}) {
  const [location] = useLocation();
  const items = [
    { href: "/discover", label: "Discover", icon: Compass },
    { href: "/feed", label: "Timeline", icon: Rss },
    { href: "/account", label: "My Space", icon: UserRound },
    {
      href: activeProfile ? `/builder/${activeProfile.id}` : "/onboarding",
      label: activeProfile ? "Edit Portal" : "Create Portal",
      icon: Pencil,
    },
    ...(activeProfile
      ? [
          {
            href: `/insights/${activeProfile.id}`,
            label: "Insights",
            icon: BarChart3,
          },
        ]
      : []),
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-white/[.08] bg-[#080B14]/95 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
          <Link href="/discover" aria-label="WhoAreWe Discover">
            <WhoAreWeMark label={false} />
          </Link>
          <div className="flex min-w-0 max-w-full items-center gap-2">
            <ProfileSwitcher activeProfileId={activeProfile?.id ?? 0} />
            {children}
          </div>
        </div>
        <nav
          aria-label="Member navigation"
          className="flex flex-wrap gap-1 pb-2"
        >
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={location === href ? "page" : undefined}
              className={`flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold transition sm:px-4 sm:text-xs ${location === href ? "bg-cyan-300/[.1] text-cyan-100" : "text-slate-300 hover:bg-white/[.04] hover:text-cyan-100"}`}
            >
              <Icon size={14} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
