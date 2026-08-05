/**
 * MissionNudgeBanner (web)
 *
 * Shown at the top of every secondary page (Workouts, Meals, Recovery,
 * Coach, Badges, Squad, etc.) when today's mission is still incomplete.
 * Clicking navigates the user straight to the Dashboard so they can
 * secure their streak without hunting for it.
 *
 * Excluded from: /, /login, /signup, /dashboard, /missions
 * (those pages either don't need it or already show the mission front-and-centre)
 */
import { Link } from "wouter";
import { Target, ChevronRight } from "lucide-react";
import { useGetStats } from "@workspace/api-client-react";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

interface Props {
  /** Current wouter location — passed in from Layout to avoid a second hook call */
  location: string;
}

const EXCLUDED_ROUTES = new Set(["/", "/login", "/signup", "/dashboard", "/missions"]);

export function MissionNudgeBanner({ location }: Props) {
  const { data: stats } = useGetStats();

  // Don't show on auth/mission-primary pages
  if (EXCLUDED_ROUTES.has(location)) return null;

  const todayCompleted = stats?.todayCompleted ?? false;
  if (todayCompleted) return null;

  // While loading, render nothing (avoids flash)
  if (!stats) return null;

  const streak = stats.streak ?? 0;
  const hasStreak = streak > 0;

  return (
    <Link href="/dashboard">
      <div
        className={cn(
          "flex items-center justify-between gap-3 mx-4 mt-4 px-4 py-3 rounded-xl border-l-[3px] cursor-pointer",
          "bg-primary/[0.05] border-l-primary border border-primary/[0.12]",
          "hover:bg-primary/[0.08] hover:border-primary/20 transition-all duration-200",
          "group"
        )}
        role="link"
        aria-label={`Today's mission is pending. ${hasStreak ? `${streak}-day streak at risk.` : ""} Go to dashboard.`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Target className="w-4 h-4 text-primary shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-widest text-primary leading-none">
              Today's Mission Pending
            </p>
            {hasStreak ? (
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-none">
                {streak}-day streak at risk — complete today's mission to secure it
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-none">
                Complete today's mission to start your streak
              </p>
            )}
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-primary shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
      </div>
    </Link>
  );
}
