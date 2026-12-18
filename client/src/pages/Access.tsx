import { useEffect } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import NeuralAccessLogin from "@/components/ui/neural-access-login";

import { safeNextPath } from "@/components/flow-validation";

export default function Access() {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();
  const parameters = new URLSearchParams(useSearch());
  const nextPath = safeNextPath(parameters.get("next"));
  const mode = parameters.get("mode") === "create" ? "create" : "signin";
  useEffect(() => {
    if (isAuthenticated) navigate(nextPath);
  }, [isAuthenticated, navigate, nextPath]);
  if (loading)
    return (
      <main
        role="status"
        className="min-h-screen bg-[#080B14] p-8 text-slate-400"
      >
        Checking your secure session…
      </main>
    );
  return (
    <div className="bg-[#080B14]">
      <nav
        aria-label="Access options"
        className="flex flex-wrap justify-between gap-2 px-4 py-3 text-xs font-bold text-slate-300 sm:px-8"
      >
        <Link
          href="/discover"
          className="inline-flex min-h-11 items-center rounded-xl bg-[#080B14]/80 px-3"
        >
          Back to Discover
        </Link>
        <Link
          href={mode === "create" ? "/access?next=/discover" : "/join"}
          className="inline-flex min-h-11 items-center rounded-xl bg-[#080B14]/80 px-3"
        >
          {mode === "create"
            ? "Already a member? Sign in"
            : "New here? Join free"}
        </Link>
      </nav>
      <NeuralAccessLogin
        nextPath={nextPath}
        mode={mode}
        className="!min-h-[calc(100svh-4.75rem)]"
      />
    </div>
  );
}
