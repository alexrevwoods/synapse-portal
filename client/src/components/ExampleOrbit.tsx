import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  MousePointerClick,
  X,
} from "lucide-react";
import { Link } from "wouter";
import { DestinationIcon } from "./DestinationIcon";

const samples = [
  {
    name: "Artist",
    image: "artist",
    handle: "@kaison",
    links: [
      ["instagram", "Instagram", "Backstage photos and new releases"],
      ["spotify", "Spotify", "Listen to the latest EP"],
      ["youtube", "YouTube", "Watch a live session"],
      ["booking", "Bookings", "Bring the show to your venue"],
      ["soundcloud", "SoundCloud", "Unreleased demos and mixes"],
      ["tiktok", "TikTok", "Behind the scenes in the studio"],
    ],
  },
  {
    name: "Creator",
    image: "creator",
    handle: "@mika",
    links: [
      ["youtube", "YouTube", "Watch the latest vlog"],
      ["tiktok", "TikTok", "Short tutorials and daily ideas"],
      ["instagram", "Instagram", "Follow new projects"],
      ["product", "Shop", "Browse the creator collection"],
      ["photo", "Portfolio", "Selected photo stories"],
      ["conversion", "Contact", "Plan a collaboration"],
    ],
  },
  {
    name: "Business",
    image: "studio",
    handle: "@formstudio",
    links: [
      ["linkedin", "LinkedIn", "Meet the team"],
      ["work", "Projects", "Explore recent client work"],
      ["booking", "Book a call", "Schedule an introduction"],
      ["conversion", "Email", "Request a project estimate"],
      ["dribbble", "Dribbble", "Discover design experiments"],
      ["web", "Website", "See studio services and pricing"],
    ],
  },
];
const pins = [
  [27, 16, "#f270d3"],
  [70, 12, "#24eeac"],
  [88, 48, "#fc686a"],
  [70, 83, "#b885ff"],
  [29, 86, "#ff9349"],
  [11, 52, "#41e8ff"],
] as const;
export default function ExampleOrbit({ demo }: { demo: string }) {
  const [index, change] = useState(0),
    [selected, choose] = useState<number | null>(null);
  const sample = samples[index];
  const link = selected !== null ? sample.links[selected] : null;
  const cycle = (step: number) => {
    choose(null);
    change((index + step + samples.length) % samples.length);
  };
  return (
    <section
      className="orbit-stage"
      aria-label="Interactive example Portal"
      onKeyDown={e => {
        if (e.key === "Escape") choose(null);
      }}
    >
      <div className="orbit-field">
        <svg viewBox="0 0 600 510" className="orbit-drawing" aria-hidden>
          <defs>
            <linearGradient id="line-tint" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#00d8ff" />
              <stop offset="1" stopColor="#ac69ff" />
            </linearGradient>
          </defs>
          {[140, 205, 252, 298].map((r, i) => (
            <circle
              key={r}
              r={r}
              cx="300"
              cy="255"
              fill="none"
              stroke="url(#line-tint)"
              strokeWidth=".85"
              strokeDasharray={i % 2 ? "2 5" : undefined}
              opacity={[0.3, 0.21, 0.22, 0.13][i]}
            />
          ))}
          {[22, -32].map(a => (
            <ellipse
              key={a}
              cx="300"
              cy="255"
              rx="325"
              ry="133"
              transform={`rotate(${a} 300 255)`}
              stroke="url(#line-tint)"
              opacity=".27"
              fill="none"
            />
          ))}
          {Array.from({ length: 156 }, (_, i) => {
            const angle = i * 1.42,
              r = 103 + ((i * 149) % 259);
            return (
              <circle
                key={i}
                cx={Number((300 + Math.cos(angle) * r).toFixed(2))}
                cy={Number((255 + Math.sin(angle) * r * 0.85).toFixed(2))}
                r={i % 17 === 0 ? 2.5 : 0.87}
                fill={["#52f2ff", "#be8eff", "#7ad8ff"][i % 3]}
                opacity={0.26 + (i % 5) * 0.14}
              />
            );
          })}
          {pins.map(([x, y, c], i) => {
            const d = `M300 255 Q${300 + (x - 50) * 2 + (y - 50) * 1.2} ${255 + (y - 50) * 2.35 - (x - 50) * 1.1} ${x * 6} ${y * 5.1}`;
            return (
              <g
                key={i}
                fill="none"
                stroke={i % 2 === 0 ? "#9671ff" : "#2cdfff"}
              >
                <path d={d} strokeWidth="5" opacity=".13" />
                <path d={d} strokeWidth="1.6" opacity=".8" />
                <path
                  className="orbit-packet"
                  d={d}
                  pathLength="100"
                  strokeDasharray="3 97"
                  strokeLinecap="round"
                  strokeWidth="3"
                  stroke="#efffff"
                  style={{ animationDelay: `${-i * 0.43}s` }}
                />
              </g>
            );
          })}
        </svg>
        <button
          className="orbit-person"
          aria-label="Next example Portal"
          onClick={() => cycle(1)}
        >
          <img
            key={index}
            src={`/${sample.image}.webp`}
            alt={`${sample.name} example`}
            fetchPriority="high"
          />
          <span>{sample.handle}</span>
        </button>
        {sample.links.map(([service, label], i) => {
          const [x, y, c] = pins[i];
          return (
            <button
              key={service}
              className="orbit-service"
              aria-pressed={selected === i}
              aria-label={`Preview ${label}`}
              style={
                { left: `${x}%`, top: `${y}%`, "--glint": c } as CSSProperties
              }
              onClick={() => choose(selected === i ? null : i)}
            >
              <i>
                <DestinationIcon service={service} type={service} size={34} />
              </i>
              <b>{label}</b>
            </button>
          );
        })}
        {link && (
          <div className="orbit-caption" role="status">
            <button aria-label="Close example" onClick={() => choose(null)}>
              <X size={17} />
            </button>
            <small>Sample link</small>
            <strong>{link[1]}</strong>
            <p>{link[2]}</p>
            <Link href={demo}>
              Explore a live Portal <ArrowUpRight size={14} />
            </Link>
          </div>
        )}
      </div>
      <div className="orbit-selector">
        <button aria-label="Previous example" onClick={() => cycle(-1)}>
          <ChevronLeft size={17} />
        </button>
        <span aria-live="polite">{sample.name} Portal</span>
        <button aria-label="Next example" onClick={() => cycle(1)}>
          <ChevronRight size={17} />
        </button>
        <em />
        <MousePointerClick size={15} /> Tap a Node
      </div>
    </section>
  );
}
