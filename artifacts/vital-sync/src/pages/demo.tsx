/**
 * /demo — Public live-demo page
 *
 * Renders the full dashboard without requiring Clerk sign-in.
 * The API serves a single shared profile so all data loads normally.
 * A dismissible top banner explains the demo context and drives sign-ups.
 */
import { useState } from "react";
import { Link } from "wouter";
import { X, Zap } from "lucide-react";
import { DashboardPage } from "@/pages/dashboard";
import { Layout } from "@/components/layout";

const BANNER_HEIGHT = 40; // px — matches py-2.5 + text line-height

export function DemoPage() {
  const [dismissed, setDismissed] = useState(false);
  const topOffset = dismissed ? 0 : BANNER_HEIGHT;

  return (
    <>
      {/* ── DEMO BANNER — fixed above the app header ── */}
      {!dismissed && (
        <div
          className="fixed top-0 left-0 right-0 z-[60] flex items-center justify-between gap-3 px-4 bg-primary text-black text-[11px] font-black uppercase tracking-widest"
          style={{ height: BANNER_HEIGHT }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="shrink-0">Live demo</span>
            <span className="hidden sm:inline font-normal normal-case tracking-normal truncate">
              — data is shared. Sign up to track your own progress.
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/signup">
              <span className="bg-black text-primary px-3 py-1 rounded-md cursor-pointer hover:bg-black/80 transition-colors whitespace-nowrap">
                Sign Up Free →
              </span>
            </Link>
            <button
              onClick={() => setDismissed(true)}
              className="opacity-70 hover:opacity-100 transition-opacity"
              aria-label="Dismiss demo banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Layout shifts its fixed header down by topOffset and adds matching main padding */}
      <Layout topOffset={topOffset}>
        <DashboardPage />
      </Layout>
    </>
  );
}
