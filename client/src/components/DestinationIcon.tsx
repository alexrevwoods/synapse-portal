import {
  Globe2,
  CalendarDays,
  ShoppingBag,
  Mail,
  Phone,
  Orbit,
  Users,
  Video,
  CalendarCheck,
  Music,
  BriefcaseBusiness,
  Camera,
  Link2,
} from "lucide-react";
import { safeDestination } from "@/lib/networkGeometry";
const services: Record<string, string> = {
  instagram: "#ff6ab4",
  spotify: "#1ed760",
  youtube: "#ff4545",
  facebook: "#459aff",
  linkedin: "#55b7ff",
  tiktok: "#f2ffff",
  soundcloud: "#ff8532",
  applemusic: "#fa5479",
  behance: "#6a9bff",
  dribbble: "#f473b5",
  github: "#f1f3ff",
  x: "#f2f5ff",
  discord: "#8892ff",
  pinterest: "#ff405e",
  twitch: "#ae78ff",
};
const icons: Record<string, typeof Globe2> = {
  web: Globe2,
  booking: CalendarCheck,
  conversion: Mail,
  product: ShoppingBag,
  portal: Orbit,
  identity: Users,
  team: Users,
  content: Video,
  event: CalendarDays,
  music: Music,
  work: BriefcaseBusiness,
  photo: Camera,
  phone: Phone,
};
export function destinationInfo(url?: string | null, type = "web") {
  const href = safeDestination(url);
  const external = href?.startsWith("http");
  const domain = external ? new URL(href!).hostname.replace(/^www\./, "") : "";
  let service = Object.keys(services).find(
    s => domain === `${s}.com` || domain.endsWith(`.${s}.com`)
  );
  if (domain === "youtu.be") service = "youtube";
  if (domain === "music.apple.com") service = "applemusic";
  if (domain === "behance.net") service = "behance";
  if (domain === "twitch.tv") service = "twitch";
  const label =
    domain ||
    (href?.startsWith("/")
      ? "@" + href.slice(1)
      : href?.replace(/^(mailto|tel):/, "") || type);
  const action = href?.startsWith("/")
    ? "Visit Portal"
    : href?.startsWith("mailto:")
      ? "Send email"
      : href?.startsWith("tel:")
        ? "Call"
        : type === "booking"
          ? "Book now"
          : "Open link";
  return { href, external, service, label, action };
}
export function DestinationIcon({
  service,
  type,
  size = 22,
}: {
  service?: string;
  type: string;
  size?: number;
}) {
  const Icon = icons[type] || Link2;
  if (!service || !services[service]) return <Icon size={size} aria-hidden />;
  const mask = `url(/social/${service}.svg) center/contain no-repeat`;
  return (
    <span
      aria-hidden
      style={{
        display: "block",
        width: size,
        height: size,
        mask,
        WebkitMask: mask,
        background:
          service === "instagram"
            ? "linear-gradient(35deg,#ffdf55,#fd3079,#ba69ff)"
            : services[service],
      }}
    />
  );
}
