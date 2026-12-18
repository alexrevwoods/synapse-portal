import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { Link } from "wouter";
import WhoAreWeMark from "@/components/WhoAreWeMark";
import { useAuth } from "@/_core/hooks/useAuth";

export default function Join() {
  const { isAuthenticated } = useAuth();
  return (
    <main className="relative grid min-h-screen overflow-hidden bg-[#080B14] px-4 py-5 sm:p-8 lg:grid-cols-[.94fr_1.06fr] lg:p-10">
      <div className="grid-noise" />
      <section className="relative z-10 hidden lg:flex lg:min-h-[250px] flex-col justify-between rounded-3xl border border-white/[.09] bg-[radial-gradient(circle_at_55%_35%,color-mix(in_srgb,var(--skin-secondary)_35%,transparent),transparent_28%),linear-gradient(145deg,rgba(16,30,57,.92),rgba(8,11,21,.96))] p-6 sm:p-8 lg:min-h-full lg:p-12">
        <Link
          href="/"
          className="flex w-fit items-center gap-2 text-xs font-bold text-slate-400 transition hover:text-cyan-100"
        >
          <ArrowLeft size={14} /> Back to WhoAreWe
        </Link>
        <div className="max-w-md py-8 lg:py-0">
          <WhoAreWeMark />
          <h1 className="font-display mt-7 text-4xl font-semibold tracking-[-.06em] text-white sm:text-5xl">
            Give your links a home.
          </h1>
          <p className="mt-5 text-sm leading-7 text-slate-400">
            Add your first link, choose a color, and share a Portal people can
            explore.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-400">
          <span className="signal-dot" /> Free early access includes up to three
          intentional Portals.
        </div>
      </section>
      <section className="relative z-10 flex items-center justify-center py-8 lg:py-0">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3">
            <WhoAreWeMark label={false} />
            <span className="font-display text-base font-semibold tracking-[-.04em]">
              WhoAreWe
            </span>
          </div>
          <Link
            href="/"
            className="mb-4 flex items-center gap-2 text-xs text-cyan-200 lg:hidden"
          >
            <ArrowLeft size={14} /> Back to WhoAreWe
          </Link>
          <h2 className="font-display mt-5 text-3xl font-semibold tracking-[-.05em] text-white">
            Create your free Portal.
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Get up to three Portals and six color themes. No credit card
            required.
          </p>
          <Link
            href={
              isAuthenticated
                ? "/onboarding"
                : "/access?next=/onboarding&mode=create"
            }
            className="primary-button mt-8 w-full"
          >
            {isAuthenticated ? "Choose or create your Portal" : "Join free"}{" "}
            <ArrowRight size={16} />
          </Link>
          <div className="mt-7 space-y-3 border-t border-white/[.09] pt-6">
            {[
              "Choose the identity your Portal will represent",
              "Set your public handle and add connected Nodes",
              "Publish when you are ready—nothing is charged",
            ].map(item => (
              <p
                key={item}
                className="flex items-start gap-2.5 text-xs font-semibold leading-5 text-slate-300"
              >
                <Check size={15} className="mt-0.5 shrink-0 text-cyan-200" />
                {item}
              </p>
            ))}
          </div>
          <div className="mt-7 rounded-xl border border-cyan-200/18 bg-cyan-300/[.045] p-4 text-center">
            <p className="text-xs font-bold text-slate-200">
              Already have an Account?
            </p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              Sign in with the same identity to open your existing Portals.
            </p>
            <Link
              href="/access?next=/discover"
              className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-cyan-100 transition hover:text-cyan-50"
            >
              Sign in <ArrowRight size={13} />
            </Link>
          </div>
          <p className="mt-8 flex items-center justify-center gap-2 text-center text-[11px] leading-5 text-slate-600">
            <Sparkles size={13} /> Paid upgrades will be optional when they
            launch.
          </p>
        </div>
      </section>
    </main>
  );
}
