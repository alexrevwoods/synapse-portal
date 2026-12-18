import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Compass,
  ExternalLink,
  Globe2,
  List,
  Maximize2,
  Minimize2,
  Orbit,
  Search,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { DestinationIcon, destinationInfo } from "./DestinationIcon";
import NetworkSurface, {
  CopyNode,
  info,
  relation,
  portalAttribution,
  type Destination,
  type Region,
  type Track,
} from "./NetworkSurface";
import "../styles/network.css";

type Stop = { username: string; displayName: string };
const stop = (p: Stop) => ({
  username: p.username,
  displayName: p.displayName,
});
const groups = {
  related: "Related",
  brand: "Brands",
  team: "Teams",
  project: "Projects",
  community: "Communities",
  location: "Locations",
};
export default function LivePortalGraph({
  root,
  mode,
  onMode,
}: {
  root: Region;
  mode: "map" | "links";
  onMode: (mode: "map" | "links") => void;
}) {
  const [trail, setTrail] = useState([stop(root.profile)]);
  const here = trail[trail.length - 1],
    isHome = trail.length === 1;
  const remote = trpc.portal.getPublic.useQuery(
    { username: here.username },
    { enabled: !isHome, retry: false, staleTime: 15000 }
  );
  const region = isHome ? root : remote.data;
  const [filter, setFilter] = useState("all"),
    [query, setQuery] = useState("");
  const autoTravel = useRef(false);
  const [drawer, setDrawer] = useState(false),
    [full, setFull] = useState(false);
  const [requested, request] = useState<{ id: number } | null>(null);
  const [hint, setHint] = useState(false);
  const tracker = trpc.portal.track.useMutation();
  const wrapper = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const nodes = useMemo(
    () =>
      (region?.nodes ?? []).filter(
        n =>
          !n.linkedPortal ||
          filter === "all" ||
          (n.portalRelationshipType || "related") === filter
      ),
    [region?.nodes, filter]
  );
  const linked = nodes.filter(n => n.linkedPortal);
  const allRegions = region?.nodes.filter(n => n.linkedPortal) ?? [];
  const track: Track = (eventType, nodeId) =>
    tracker.mutate({ eventType, username: here.username, nodeId });
  const site = destinationInfo(region?.profile.websiteUrl);
  const showWebsite =
    !!site.href && !nodes.some(n => info(n).href === site.href);
  const match = (v?: string | null) =>
    v?.toLowerCase().includes(query.trim().toLowerCase());
  const websiteMatches = showWebsite && match(`official website ${site.label}`);
  const results = nodes.filter(n =>
    [
      n.title,
      n.subtitle,
      n.description,
      n.linkedPortal?.displayName,
      n.type,
      info(n).label,
    ].some(match)
  );
  function clear() {
    autoTravel.current = false;
    setQuery("");
    setFilter("all");
    setDrawer(false);
    request(null);
  }
  function back(index = 0) {
    clear();
    setTrail(old => old.slice(0, index + 1));
  }
  function travel(n: Destination, auto = false) {
    if (!n.linkedPortal) return;
    if (!auto) track("region_focus", n.id);
    const dest = stop(n.linkedPortal);
    clear();
    setTrail(old => {
      const found = old.findIndex(s => s.username === dest.username);
      return found < 0 ? [...old, dest] : old.slice(0, found + 1);
    });
  }
  function fullscreen(next: boolean) {
    setFull(next);
    setDrawer(false);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("network", "full");
    else url.searchParams.delete("network");
    history.replaceState(
      history.state,
      "",
      url.pathname + url.search + url.hash
    );
  }
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("node"));
    if (params.get("network") === "full") setFull(true);
    if (id) {
      if (root.nodes.some(n => n.id === id)) request({ id });
      else toast.info("This link is no longer available.");
      return;
    }
    if (params.get("tab") || !root.profile.mapAutoFocusNext) return;
    const first = root.nodes.find(n => n.linkedPortal);
    if (first) {
      travel(first, true);
      autoTravel.current = true;
    }
  }, [root.profile.username]);
  useEffect(() => {
    if (!full) return;
    const original = document.body.style.overflow;
    const focusBefore = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    toggle.current?.focus({ preventScroll: true });
    try {
      if (
        !localStorage.getItem("waw-gesture-v2") &&
        matchMedia("(pointer:coarse)").matches
      ) {
        setHint(true);
        localStorage.setItem("waw-gesture-v2", "1");
      }
    } catch {}
    const timer = setTimeout(() => setHint(false), 4500);
    function trap(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const focusable = Array.from(
        wrapper.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input,select,[tabindex="0"]'
        ) ?? []
      ).filter(el => el.getClientRects().length);
      const first = focusable[0],
        last = focusable[focusable.length - 1];
      if (
        (e.shiftKey && document.activeElement === first) ||
        (!e.shiftKey && document.activeElement === last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    window.addEventListener("keydown", trap);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener("keydown", trap);
      clearTimeout(timer);
      focusBefore?.focus({ preventScroll: true });
    };
  }, [full]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (drawer) setDrawer(false);
        else if (full) fullscreen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [full, drawer]);
  useEffect(() => {
    if (mode === "links" && autoTravel.current) back();
    setDrawer(false);
    setQuery("");
  }, [mode]);
  const count = nodes.length + Number(showWebsite);
  const goToNode = (id: number) => {
    setQuery("");
    request({ id });
    onMode("map");
  };
  const scrollLink = (n: Destination) => {
    const d = info(n);
    const label = (
      <>
        <i>
          <DestinationIcon service={d.service} type={n.type} />
        </i>
        <span>
          <b>{n.title}</b>
          <small>
            {portalAttribution(region, n) ?? (n.subtitle || d.label)}
          </small>
        </span>
        {d.href && <ArrowUpRight size={17} />}
      </>
    );
    return (
      <div key={n.id} className="nw-item">
        {d.href ? (
          <a
            href={d.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("node_click_list", n.id)}
          >
            {label}
          </a>
        ) : (
          <button onClick={() => goToNode(n.id)}>{label}</button>
        )}
        <button
          aria-label={`Locate ${n.title} on map`}
          title="Locate on map"
          className="nw-icon"
          onClick={() => goToNode(n.id)}
        >
          <Orbit size={16} />
        </button>
        <CopyNode username={here.username} id={n.id} />
      </div>
    );
  };
  return (
    <div
      ref={wrapper}
      className={`nw ${full ? "nw-full" : ""}`}
      role={full ? "dialog" : "region"}
      aria-modal={full || undefined}
      aria-label="Portal network"
      style={
        {
          "--map-accent":
            region?.profile.mapAccentColor || "var(--skin-primary)",
        } as CSSProperties
      }
    >
      <div className="nw-bar">
        <div className="nw-modes">
          <button aria-pressed={mode === "map"} onClick={() => onMode("map")}>
            <Orbit size={16} />
            Map
          </button>
          <button
            aria-pressed={mode === "links"}
            onClick={() => onMode("links")}
          >
            <List size={16} />
            Links <em>{count}</em>
          </button>
        </div>
        <button
          className="nw-full-btn"
          ref={toggle}
          onClick={() => fullscreen(!full)}
          aria-label={full ? "Minimize full network" : "Show full network"}
        >
          {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{" "}
          {full ? "Minimize" : "Full network"}
        </button>
      </div>
      <div className="nw-path">
        <div>
          {!isHome && (
            <button
              onClick={() => back()}
              aria-label={`Back to ${root.profile.displayName}`}
              title={`Back to ${root.profile.displayName}`}
            >
              <ArrowLeft size={14} />
              <span className="nw-back-name">{root.profile.displayName}</span>
              <span className="nw-back-short">Back</span>
            </button>
          )}
          {trail.slice(1, -1).map((s, i) => (
            <button key={s.username} onClick={() => back(i + 1)}>
              <ChevronRight size={13} />
              {s.displayName}
            </button>
          ))}
          <strong>
            {!isHome && <ChevronRight size={14} />}
            <i />
            <span>{here.displayName}</span>
          </strong>
        </div>
        {(allRegions.length > 0 || !isHome) && (
          <button
            className="nw-nav"
            aria-expanded={drawer}
            onClick={() => setDrawer(!drawer)}
          >
            <Compass size={16} /> Portals
          </button>
        )}
      </div>
      <div className="nw-body">
        {drawer && (
          <>
            <button
              className="nw-curtain"
              aria-label="Dismiss Portal menu"
              onClick={() => setDrawer(false)}
            />
            <div
              className="nw-drawer"
              role="region"
              aria-label="Navigate Portals"
            >
              <div className="nw-title">
                <strong>Connected Portals</strong>
                <button
                  className="nw-icon"
                  aria-label="Close Portal menu"
                  onClick={() => setDrawer(false)}
                >
                  <X size={17} />
                </button>
              </div>
              {!isHome && (
                <button className="nw-region" onClick={() => back()}>
                  <ArrowLeft size={16} /> Back to {root.profile.displayName}
                </button>
              )}
              {allRegions.length > 0 && (
                <select
                  aria-label="Filter connected Portals"
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                >
                  <option value="all">All relationships</option>
                  {Object.entries(groups)
                    .filter(([id]) =>
                      allRegions.some(
                        n => (n.portalRelationshipType || "related") === id
                      )
                    )
                    .map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                </select>
              )}
              {linked.map(n => (
                <button
                  className="nw-region"
                  key={n.id}
                  onClick={() => travel(n)}
                >
                  <Orbit size={20} />
                  <span>
                    {n.linkedPortal?.displayName}
                    <small className="nw-ownership">
                      {portalAttribution(region, n)}
                    </small>
                    {n.id > 0 && <small>Relationship: {relation(n)}</small>}
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </>
        )}
        {!region ? (
          <div className="nw-empty" role="status">
            {remote.isLoading ? (
              "Loading map…"
            ) : (
              <>
                This Portal is unavailable.
                <button className="nw-cta" onClick={() => back()}>
                  Return to {root.profile.displayName}
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="nw-map" key={here.username} hidden={mode !== "map"}>
              {hint && (
                <button className="nw-hint" onClick={() => setHint(false)}>
                  Drag to move · Pinch to zoom <X size={14} />
                </button>
              )}
              <NetworkSurface
                region={region}
                nodes={nodes}
                travel={travel}
                requested={requested}
                track={track}
                full={full}
              />
            </div>
            <div className="nw-list" hidden={mode !== "links"}>
              {count > 0 && (
                <label>
                  <Search size={17} />
                  <input
                    type="search"
                    placeholder={`Search ${here.displayName}’s links`}
                    aria-label="Search links"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                  />
                </label>
              )}
              {websiteMatches && (
                <div className="nw-item">
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href={site.href!}
                    onClick={() => track("website_click")}
                  >
                    <i>
                      <Globe2 size={21} />
                    </i>
                    <span>
                      <b>Official website</b>
                      <small>{site.label}</small>
                    </span>
                    <ExternalLink size={16} />
                  </a>
                </div>
              )}
              {results.map(scrollLink)}
              {!results.length && !websiteMatches && (
                <div className="nw-empty">
                  {query
                    ? "No links match your search."
                    : "No public links yet."}
                  {query && (
                    <button className="nw-cta" onClick={() => setQuery("")}>
                      Clear search
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {mode === "map" &&
        (linked.length > 0 || showWebsite || !count || filter !== "all") && (
          <div className="nw-rail">
            {showWebsite && (
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={site.href!}
                onClick={() => track("website_click")}
              >
                <Globe2 size={15} />
                Official website <ArrowUpRight size={15} />
              </a>
            )}
            {filter !== "all" && (
              <button onClick={() => setFilter("all")}>
                Clear filter <X size={13} />
              </button>
            )}
            {linked.map(n => (
              <button key={n.id} onClick={() => travel(n)}>
                <Orbit size={16} />
                {n.linkedPortal?.displayName}
                <ChevronRight size={14} />
              </button>
            ))}
            {!count && region && <span>No public links yet.</span>}
          </div>
        )}
    </div>
  );
}
