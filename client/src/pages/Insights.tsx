import React, { useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  BarChart3,
  Download,
  Eye,
  List,
  Map,
  MessageCircle,
  MousePointer2,
  Network,
  Share2,
  Sparkles,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import ProfileSwitcher from "@/components/ProfileSwitcher";

import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

type Days = 7 | 30 | 90;
function Metric({
  icon: Icon,
  label,
  value,
  note,
  accent = "cyan",
}: {
  icon: typeof Eye;
  label: string;
  value: number;
  note?: string;
  accent?: "cyan" | "violet" | "slate";
}) {
  const color =
    accent === "violet"
      ? "text-violet-200 bg-violet-300/[.08]"
      : accent === "slate"
        ? "text-slate-300 bg-white/[.04]"
        : "text-cyan-100 bg-cyan-300/[.08]";
  return (
    <div className="min-w-0 rounded-2xl border border-white/[.08] bg-white/[.02] p-4 sm:p-5">
      <span className={`grid h-8 w-8 place-items-center rounded-lg ${color}`}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-white">
        {value.toLocaleString()}
      </p>
      <h2 className="mt-1 text-xs font-bold text-slate-300">{label}</h2>
      {note && <p className="mt-2 text-xs leading-5 text-slate-500">{note}</p>}
    </div>
  );
}

const panelClass =
  "rounded-2xl border border-white/[.08] bg-white/[.02] p-4 sm:p-6";

export default function Insights() {
  const { isAuthenticated, loading } = useAuth();
  const [, params] = useRoute("/insights/:profileId");
  const profileId = Number(params?.profileId);
  const [days, setDays] = useState<Days>(30);
  const analytics = trpc.analytics.overview.useQuery(
    { profileId, days },
    { enabled: isAuthenticated && Number.isInteger(profileId) && profileId > 0 }
  );

  if (loading)
    return (
      <main
        className="min-h-screen bg-[#080B14] p-8 text-slate-400"
        aria-busy="true"
      >
        Loading Insights…
      </main>
    );
  if (!isAuthenticated)
    return (
      <main className="grid min-h-screen place-items-center bg-[#080B14] px-4">
        <div className="max-w-md rounded-3xl border border-white/10 bg-slate-900/60 p-8 text-center">
          <BarChart3 className="mx-auto text-cyan-100" />
          <h1 className="font-display mt-5 text-2xl font-semibold text-white">
            Your Portal, in perspective.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Insights are private. Sign in to see activity for the Profiles you
            own.
          </p>
          <button
            onClick={() => startLogin()}
            className="primary-button mt-7 w-full"
          >
            Sign in to continue
          </button>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-[#080B14] text-white">
      <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080B14]/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href={`/builder/${profileId}`}
              className="flex min-h-11 items-center gap-2 text-xs font-bold text-slate-300 transition hover:text-cyan-100"
            >
              <ArrowLeft size={16} /> Builder
            </Link>
            <span className="h-4 w-px bg-white/10" />
            <span className="font-display text-sm font-semibold">Insights</span>
          </div>
          <ProfileSwitcher
            activeProfileId={profileId}
            destination={id => `/insights/${id}`}
          />
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <span className="eyebrow">
              <span className="signal-dot" /> Private creator insights
            </span>
            <h1 className="font-display mt-4 break-words text-3xl font-semibold tracking-tight sm:text-4xl">
              {analytics.data
                ? `Inside @${analytics.data.profile.username}`
                : "Your Portal activity"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
              See what gets noticed, what gets opened, and where visitors go
              next.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-xs font-semibold text-slate-400">
              Time range
              <select
                aria-label="Insights time range"
                value={days}
                onChange={event => setDays(Number(event.target.value) as Days)}
                className="min-h-11 rounded-xl border border-white/15 bg-[#111827] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </label>
            {analytics.data && (
              <Link
                href={`/${analytics.data.profile.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="secondary-button !min-h-11 !px-3 !text-xs"
              >
                <Eye size={15} /> View Portal
              </Link>
            )}
          </div>
        </div>
        {analytics.isLoading ? (
          <p className="py-16 text-sm text-slate-400" role="status">
            Loading activity…
          </p>
        ) : !analytics.data ? (
          <section className={`${panelClass} mt-8`} role="alert">
            <h2 className="text-lg font-semibold">
              {analytics.error?.data?.code === "NOT_FOUND"
                ? "This Profile is unavailable"
                : "Insights could not be loaded"}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Only the Profile owner can see these metrics. If you own this
              Profile, try again.
            </p>
            <button
              onClick={() => analytics.refetch()}
              className="secondary-button mt-5"
            >
              Try again
            </button>
          </section>
        ) : (
          <InsightsData data={analytics.data} days={days} />
        )}
      </div>
    </main>
  );
}

type AnalyticsData = inferRouterOutputs<AppRouter>["analytics"]["overview"];
function InsightsData({ data, days }: { data: AnalyticsData; days: Days }) {
  const { overview, activity, nodeMetrics, signalMetrics } = data;
  return (
    <>
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          icon={Eye}
          label="Portal views"
          value={overview.portalViews}
          note="Recorded page visits"
        />
        <Metric
          icon={MousePointer2}
          label="Destination clicks"
          value={overview.nodeClicks}
          note="Link actions from map + list"
        />
        <Metric
          icon={Map}
          label="Map detail previews"
          value={overview.nodeOpens}
          note="A preview is not a click"
          accent="violet"
        />
        <Metric
          icon={Network}
          label="Region explorations"
          value={overview.regionFocus}
          note="Linked Portal regions entered"
          accent="violet"
        />
      </div>
      <section className={`${panelClass} mt-5`} aria-labelledby="trend-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="trend-heading"
              className="font-display text-lg font-semibold"
            >
              Discovery over {days} days
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Recorded events by calendar day (UTC). Today is still in progress.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <span className="text-cyan-200">● Portal views</span>
            <span className="text-green-300">● Destination clicks</span>
            <span className="text-violet-300">● Detail previews</span>
          </div>
        </div>
        <div
          className="mt-5 h-60 sm:h-72"
          role="img"
          aria-label={`${days}-day activity trend: ${overview.portalViews} Portal views, ${overview.nodeClicks} destination clicks, ${overview.nodeOpens} detail previews. Daily values in the table below.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={activity}
              margin={{ top: 6, right: 6, left: -25, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="insightsViewGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#77e6fb" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#77e6fb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false} />
              <XAxis
                dataKey="label"
                minTickGap={40}
                stroke="#8795aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                stroke="#8795aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  background: "#111827",
                  border: "1px solid rgba(255,255,255,.12)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelStyle={{ color: "#cbd5e1" }}
              />
              <Area
                isAnimationActive={false}
                type="linear"
                dataKey="views"
                name="Portal views"
                stroke="#77e6fb"
                strokeWidth={2}
                fill="url(#insightsViewGradient)"
              />
              <Area
                isAnimationActive={false}
                type="linear"
                dataKey="nodeClicks"
                name="Destination clicks"
                stroke="#86efac"
                strokeWidth={2}
                fill="transparent"
              />
              <Area
                isAnimationActive={false}
                type="linear"
                dataKey="nodeOpens"
                name="Detail previews"
                stroke="#c4b5fd"
                strokeWidth={2}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3 text-xs text-slate-400">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-slate-300">
            View daily values
          </summary>
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                Recorded activity by UTC date
              </caption>
              <thead className="text-slate-200">
                <tr>
                  <th scope="col" className="py-2">
                    Date
                  </th>
                  <th scope="col">Views</th>
                  <th scope="col">Clicks</th>
                  <th scope="col">Previews</th>
                </tr>
              </thead>
              <tbody>
                {activity.map(day => (
                  <tr key={day.date} className="border-t border-white/5">
                    <th scope="row" className="py-2 font-normal">
                      {day.date}
                    </th>
                    <td>{day.views}</td>
                    <td>{day.nodeClicks}</td>
                    <td>{day.nodeOpens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          icon={Map}
          label="Clicks from the map"
          value={overview.mapClicks}
        />
        <Metric
          icon={List}
          label="Clicks from the list"
          value={overview.listClicks}
        />
        <Metric
          icon={Share2}
          label="Portal shares"
          value={overview.portalShares}
          accent="violet"
        />
        <Metric
          icon={MousePointer2}
          label="Official website clicks"
          value={overview.websiteClicks}
          accent="slate"
        />
      </div>
      <section className={`${panelClass} mt-5`} aria-labelledby="links-heading">
        <h2 id="links-heading" className="font-display text-lg font-semibold">
          Your links, ranked by clicks
        </h2>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          All current Nodes, including those with no clicks. Previews and region
          exploration stay separate.
        </p>
        <ol className="mt-5 space-y-3">
          {nodeMetrics.map((node, index) => (
            <li
              key={node.id}
              className="rounded-xl border border-white/[.07] bg-slate-950/30 p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 gap-3">
                  <span className="mt-0.5 text-xs tabular-nums text-slate-500">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-semibold text-slate-100">
                      {node.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {!node.isPublic ? "Private · " : ""}
                      {node.type === "portal"
                        ? "Linked Portal"
                        : node.hasDestination
                          ? "Destination"
                          : "No destination set"}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <strong className="text-2xl font-semibold tabular-nums text-cyan-100">
                    {node.clicks.toLocaleString()}
                  </strong>
                  <p className="text-xs text-slate-400">clicks</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/5 pt-3 text-xs sm:grid-cols-4">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Map clicks</dt>
                  <dd className="text-slate-200">{node.mapClicks}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">List clicks</dt>
                  <dd className="text-slate-200">{node.listClicks}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Previews</dt>
                  <dd className="text-violet-200">{node.opens}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Explorations</dt>
                  <dd className="text-violet-200">{node.regionFocus}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ol>
        {nodeMetrics.length === 0 && (
          <div className="py-8 text-sm text-slate-400">
            <p>No Nodes yet. Add a destination to start measuring activity.</p>
            <Link
              href={`/builder/${data.profile.id}`}
              className="secondary-button mt-4"
            >
              Add a link
            </Link>
          </div>
        )}
      </section>
      <section
        className={`${panelClass} mt-5`}
        aria-labelledby="signal-heading"
      >
        <h2 id="signal-heading" className="font-display text-lg font-semibold">
          Signal reach & protected media
        </h2>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          Signal activity in this date range. Separate from Portal and
          destination metrics.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Metric
            icon={Eye}
            label="Signal views"
            value={overview.signalViews}
          />
          <Metric
            icon={Share2}
            label="Signal shares"
            value={overview.signalShares}
            accent="violet"
          />
          <Metric
            icon={Download}
            label="Protected downloads"
            value={overview.protectedDownloads}
            accent="slate"
          />
          <Metric
            icon={Sparkles}
            label="Signal reactions"
            value={overview.reactions}
          />
          <Metric
            icon={MessageCircle}
            label="Conversations"
            value={overview.comments}
            accent="slate"
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {signalMetrics.map(signal => (
            <article
              key={signal.id}
              className="min-w-0 rounded-xl border border-white/[.07] bg-slate-950/30 p-4"
            >
              <h3 className="line-clamp-2 break-words text-sm font-semibold text-slate-200">
                {signal.title}
              </h3>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ["Views", signal.views],
                  ["Shares", signal.shares],
                  ["Downloads", signal.protectedDownloads],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dd className="text-xl font-semibold text-cyan-100">
                      {Number(value).toLocaleString()}
                    </dd>
                    <dt className="mt-1 text-[10px] text-slate-400">{label}</dt>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
        {signalMetrics.length === 0 && (
          <p className="mt-5 text-sm text-slate-400">
            Publish a Signal to begin measuring reach.
          </p>
        )}
      </section>
      <section className={`${panelClass} mt-5`}>
        <h2 className="font-display text-lg font-semibold">Identity health</h2>
        <p className="mt-1 text-xs text-slate-400">
          Current totals, independent of the time filter.
        </p>
        <dl className="mt-5 grid grid-cols-3 gap-3">
          {[
            ["Signals", overview.signals],
            ["Followers", overview.followers],
            ["Connections", overview.connections],
          ].map(([label, value]) => (
            <div key={label}>
              <dd className="text-2xl font-semibold text-white">
                {Number(value).toLocaleString()}
              </dd>
              <dt className="mt-1 text-xs text-slate-400">{label}</dt>
            </div>
          ))}
        </dl>
      </section>
      <p className="mt-6 max-w-3xl text-xs leading-6 text-slate-500">
        These are aggregate events, not unique visitors. Signed-in owner visits
        are excluded where identifiable. Panning and hovering do not count. New
        interaction tracking is not retroactive; zero can mean no recorded
        activity yet. New clicks, shares, and region exploration store no
        visitor or session identifiers.
      </p>
    </>
  );
}
