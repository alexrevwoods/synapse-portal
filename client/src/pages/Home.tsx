import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CirclePlay,
  Compass,
  Menu,
  Network,
  Palette,
  Radio,
  X,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { HOME_PREVIEW_SKINS, getGuestSkin, setGuestSkin } from "@/lib/skins";
import ExampleOrbit from "@/components/ExampleOrbit";
import "../styles/landing.css";

const features = [
  {
    icon: Network,
    title: "Interactive maps",
    copy: "Arrange your links on a map. Visitors can explore or switch to a list.",
  },
  {
    icon: Radio,
    title: "Live Signals",
    copy: "Share updates and photos with a link to each post.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Link insights",
    copy: "See which links people preview and which ones they open.",
  },
];
function Wordmark() {
  return (
    <Link href="/" className="wa-word" aria-label="WhoAreWe home">
      <img src="/whoarewe.png" alt="" />
      <span>
        Who<b>Are</b>We
      </span>
    </Link>
  );
}
export default function Home() {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();
  const demo = trpc.platform.demo.useQuery();
  const profile = demo.data?.profile;
  const demoPath = profile ? `/${profile.username}` : "/mediarevolution";
  const [skin, setSkin] = useState("signal"),
    [menu, show] = useState(false);
  useEffect(() => {
    try {
      setSkin(getGuestSkin());
    } catch {}
  }, []);
  useEffect(() => {
    if (!isAuthenticated) return;
    const path = sessionStorage.getItem("whoarewe-post-login");
    sessionStorage.removeItem("whoarewe-post-login");
    navigate(path && /^\/[a-z]/i.test(path) ? path : "/discover", {
      replace: true,
    });
  }, [isAuthenticated, navigate]);
  if (loading || isAuthenticated)
    return <main className="min-h-screen bg-[#080B14]" />;
  return (
    <main
      className="wa-home"
      onKeyDown={e => {
        if (e.key === "Escape") show(false);
      }}
    >
      <header>
        <div className="wa-wrap wa-head">
          <Wordmark />
          <nav className={menu ? "opened" : ""} onClick={() => show(false)}>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <Link href="/discover">
              Discover <Compass size={15} />
            </Link>
          </nav>
          <div className="wa-auth">
            <Link href="/access?next=/account">Sign in</Link>
            <Link href="/join" className="wa-start">
              Start free <ArrowUpRight size={17} />
            </Link>
            <button
              aria-expanded={menu}
              aria-label="Toggle menu"
              onClick={() => show(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <div className="wa-glow">
        <section className="wa-wrap wa-hero">
          <div className="wa-pitch">
            <div className="wa-label">
              <i />
              Interactive link in bio
            </div>
            <h1>
              One link.
              <br />
              <span>Your universe.</span>
            </h1>
            <p>
              Turn your links, content, and connections into an interactive map.
              Share it all with one personal Portal.
            </p>
            <div className="wa-actions">
              <Link href="/join" className="wa-start">
                Create your Portal <ArrowRight size={18} />
              </Link>
              <Link href={demoPath} className="wa-demo">
                <CirclePlay size={19} />
                View live demo
              </Link>
            </div>
            <div className="wa-note">
              <Check size={15} /> Free to start <i /> No credit card required
            </div>
          </div>
          <ExampleOrbit demo={demoPath} />
        </section>
      </div>
      <section id="features" className="wa-features">
        <div className="wa-wrap">
          {features.map(({ icon: Icon, title, copy }) => (
            <article key={title}>
              <i>
                <Icon size={23} />
              </i>
              <div>
                <h2>{title}</h2>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="wa-wrap wa-how" id="how">
        <div>
          <div className="wa-label">How it works</div>
          <h2>From your first link to a live Portal.</h2>
          <Link href={demoPath} className="wa-example">
            {profile?.avatarUrl && <img src={profile.avatarUrl} alt="" />}
            <span>
              <small>Featured demo Portal</small>
              {profile?.displayName || "Media Revolution"}
            </span>
            <ArrowUpRight size={19} />
          </Link>
        </div>
        <ol>
          {[
            [
              "Choose your handle",
              "Add a name, a bio, and the look you want people to see.",
            ],
            [
              "Add your links",
              "Paste a URL, then drag its Node into place or arrange the map automatically.",
            ],
            [
              "Publish and share",
              "Put your Portal in your bio. Check Insights to see where visitors go next.",
            ],
          ].map(([title, text], i) => (
            <li key={title}>
              <em>0{i + 1}</em>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <footer>
        <div className="wa-wrap">
          <Wordmark />
          <div className="wa-skins">
            <Palette size={16} />
            Site color
            {HOME_PREVIEW_SKINS.map(s => (
              <button
                key={s.id}
                title={s.name}
                aria-label={`Use ${s.name} colors`}
                aria-pressed={skin === s.id}
                onClick={() => {
                  setGuestSkin(s.id);
                  setSkin(s.id);
                }}
                style={{
                  background: `linear-gradient(120deg,${s.primary},${s.secondary})`,
                }}
              />
            ))}
          </div>
          <Link href="/join">
            Create your Portal <ArrowRight size={16} />
          </Link>
        </div>
      </footer>
    </main>
  );
}
