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
 *
 * Deadline: always shows a tiered countdown to midnight so every
 * secondary-page visit carries a visible urgency signal:
 *   > 12 h — muted grey (informational)
 *   6–12 h  — amber (soft urgency)
 *   < 6 h   — orange (high urgency, matches mission-card and streak banner)
 */
import { Link } from "wouter";
import { Target, ChevronRight, AlertTriangle, TrendingUp } from "lucide-react";
import { useGetStats, useGetTodayMission } from "@workspace/api-client-react";
import { useEffect, useState } from "react";
import { isMissionCompletionConfirmedToday } from "@/lib/mission-completion-cache";
import { useUser } from "@clerk/react";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

// ── Local countdown — updates every 30 s, negligible cost ──────────────────
function useTimeUntilMidnight() {
  const calc = () => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const diff = Math.max(0, midnight.getTime() - now.getTime());
    return {
      hours: Math.floor(diff / (1000 * 60 * 60)),
      minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
    };
  };
  const [time, setTime] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setTime(calc()), 30_000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function pad(n: number) { return String(n).padStart(2, "0"); }

interface Props {
  /** Current wouter location — passed in from Layout to avoid a second hook call */
  location: string;
}

const EXCLUDED_ROUTES = new Set(["/", "/login", "/signup", "/dashboard", "/missions"]);

export function MissionNudgeBanner({ location }: Props) {
  const { user } = useUser();
  const { data: stats } = useGetStats();
  const { data: mission } = useGetTodayMission();
  const countdown = useTimeUntilMidnight();

  // Don't show on auth/mission-primary pages
  if (EXCLUDED_ROUTES.has(location)) return null;

  const todayCompleted =
    stats?.todayCompleted === true ||
    mission?.completed === true ||
    isMissionCompletionConfirmedToday(mission?.id, user?.id);
  if (todayCompleted) return null;

  // While loading, render nothing (avoids flash)
  if (!stats) return null;

  const streak = stats.streak ?? 0;
  const hasStreak = streak > 0;
  const { hours, minutes } = countdown;

  // Tiered urgency palette — matches mission card and streak banner
  const isHighRisk = hours < 6;
  const isMidRisk  = hours < 12;

  const urgencyColor = isHighRisk
    ? "text-orange-400"
    : isMidRisk
    ? "text-amber-400"
    : "text-muted-foreground/60";

  const UrgencyIcon = isHighRisk ? AlertTriangle : TrendingUp;
  const iconColor   = isHighRisk ? "text-orange-400" : "text-amber-400";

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
        aria-label={`Today's mission is pending. ${hasStreak ? `${streak}-day streak at risk. ${hours}h ${minutes}m left.` : ""} Go to dashboard.`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Target className="w-4 h-4 text-primary shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-widest text-primary leading-none">
              Today's Mission Pending
            </p>
            {hasStreak ? (
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-none flex items-center gap-1 flex-wrap">
                <UrgencyIcon className={cn("w-3 h-3 shrink-0", iconColor)} />
                <span>
                  {streak}-day streak on the line
                </span>
                <span className={cn("font-bold tabular-nums", urgencyColor)}>
                  · {pad(hours)}h {pad(minutes)}m left
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-none">
                Complete today's mission to start your streak
                <span className={cn("ml-1 font-bold tabular-nums", urgencyColor)}>
                  · {pad(hours)}h {pad(minutes)}m left
                </span>
              </p>
            )}
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-primary shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
      </div>
    </Link>
  );
}
