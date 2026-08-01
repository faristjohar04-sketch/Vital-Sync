import { useMemo } from "react";
import { Flame, Trophy } from "lucide-react";

interface Mission {
  date?: string | null;
  completed?: boolean;
}

interface StreakChainProps {
  missions: Mission[];
  streak: number;
  todayCompleted: boolean;
  /** Renders only the 7-node chain row — no card wrapper, header, urgency text, or milestone section */
  compact?: boolean;
}

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

// Named streak milestones — unlocking one of these is the "why" for returning tomorrow
const MILESTONES: { days: number; label: string }[] = [
  { days: 3,   label: "3-Day Strike" },
  { days: 7,   label: "Week Warrior" },
  { days: 14,  label: "Fortnight Force" },
  { days: 21,  label: "21-Day Protocol" },
  { days: 30,  label: "30-Day Operator" },
  { days: 50,  label: "50-Day Elite" },
  { days: 75,  label: "75-Day Specialist" },
  { days: 100, label: "Century Commando" },
  { days: 180, label: "Half-Year Legend" },
  { days: 365, label: "One-Year Ghost" },
];

function getMilestoneInfo(streak: number): {
  current: { days: number; label: string } | null;
  next: { days: number; label: string } | null;
  away: number;
  progress: number;
} {
  // Did the user just hit a milestone on today's completion?
  const current = MILESTONES.find(m => m.days === streak) ?? null;

  // Find the next milestone ahead
  const next = MILESTONES.find(m => m.days > streak) ?? null;

  if (!next) {
    return { current, next: null, away: 0, progress: 100 };
  }

  const prevMilestone = [...MILESTONES].reverse().find(m => m.days <= streak)?.days ?? 0;
  const range = next.days - prevMilestone;
  const done = streak - prevMilestone;
  const progress = Math.round((done / range) * 100);

  return { current, next, away: next.days - streak, progress };
}

function getLast7Days(): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split("T")[0];
  });
}

export function StreakChain({ missions, streak, todayCompleted, compact }: StreakChainProps) {
  const days = useMemo(() => getLast7Days(), []);
  const today = new Date().toISOString().split("T")[0];

  const completedDates = useMemo(() => {
    const set = new Set<string>();
    missions.forEach((m) => {
      if (m.completed && m.date) set.add(m.date);
    });
    return set;
  }, [missions]);

  const streakStatus = useMemo(() =>
    days.map((date) => {
      const isToday = date === today;
      const isDone = completedDates.has(date);
      return { date, isToday, isDone };
    }),
  [days, today, completedDates]);

  const milestone = useMemo(() => getMilestoneInfo(streak), [streak]);

  const urgencyMsg = todayCompleted
    ? `${streak}-day chain secured.`
    : streak > 0
    ? `${streak}-day chain at risk — complete today's mission.`
    : "Start your chain. Complete today's mission.";

  const urgencyColor = todayCompleted
    ? "text-primary"
    : streak > 0
    ? "text-orange-400"
    : "text-muted-foreground";

  // Show "just hit milestone" celebration for 1 render cycle after completing at a milestone
  const justHitMilestone = todayCompleted && milestone.current !== null;

  // ── COMPACT MODE — nodes only, no wrapper chrome ──────────────────────────
  if (compact) {
    return (
      <div className="flex items-center justify-between gap-1 py-1">
        {streakStatus.map((day, i) => {
          const isActive = day.isDone;
          const isToday = day.isToday;
          const dayOfWeek = new Date(day.date + "T12:00:00").getDay();
          return (
            <div key={day.date} className="flex-1 flex flex-col items-center gap-1 relative">
              {i < streakStatus.length - 1 && (
                <div
                  className={`absolute top-[13px] left-[calc(50%+10px)] right-0 h-px transition-colors duration-500 ${
                    isActive && streakStatus[i + 1].isDone
                      ? "bg-primary shadow-[0_0_4px_rgba(0,255,0,0.6)]"
                      : "bg-border"
                  }`}
                  style={{ width: "calc(100% - 20px)" }}
                />
              )}
              <div
                className={`
                  relative w-6 h-6 rounded-full flex items-center justify-center transition-all duration-500 z-10 shrink-0
                  ${isActive
                    ? "bg-primary/20 border-2 border-primary shadow-[0_0_10px_rgba(0,255,0,0.45)]"
                    : isToday && !day.isDone
                    ? "border-2 border-orange-500/60 bg-orange-500/10 animate-pulse"
                    : "bg-background border-2 border-border opacity-40"
                  }
                `}
              >
                {isActive ? (
                  <div className="w-2 h-2 rounded-full bg-primary shadow-[0_0_6px_rgba(0,255,0,0.8)]" />
                ) : isToday ? (
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500/60" />
                ) : (
                  <div className="w-1 h-1 rounded-full bg-border" />
                )}
              </div>
              <span className={`text-[8px] font-bold uppercase tracking-wider ${
                isToday ? (day.isDone ? "text-primary" : "text-orange-400") : isActive ? "text-primary/70" : "text-muted-foreground/40"
              }`}>
                {isToday ? "NOW" : DAY_LABELS[dayOfWeek]}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className={`w-4 h-4 ${todayCompleted ? "text-primary" : streak > 0 ? "text-orange-500" : "text-muted-foreground"}`} />
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Streak Chain</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className={`text-2xl font-black tabular-nums ${todayCompleted ? "text-primary drop-shadow-[0_0_10px_rgba(0,255,0,0.5)]" : streak > 0 ? "text-orange-400" : "text-muted-foreground"}`}>
            {streak}
          </span>
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">days</span>
        </div>
      </div>

      {/* Chain nodes */}
      <div className="flex items-center justify-between gap-1">
        {streakStatus.map((day, i) => {
          const isActive = day.isDone;
          const isToday = day.isToday;
          const dayOfWeek = new Date(day.date + "T12:00:00").getDay();

          return (
            <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 relative">
              {/* Connector line */}
              {i < streakStatus.length - 1 && (
                <div
                  className={`absolute top-[17px] left-[calc(50%+12px)] right-0 h-px transition-colors duration-500 ${
                    isActive && streakStatus[i + 1].isDone
                      ? "bg-primary shadow-[0_0_4px_rgba(0,255,0,0.6)]"
                      : "bg-border"
                  }`}
                  style={{ width: "calc(100% - 24px)" }}
                />
              )}

              {/* Day node */}
              <div
                className={`
                  relative w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 z-10 shrink-0
                  ${isActive
                    ? "bg-primary/20 border-2 border-primary shadow-[0_0_12px_rgba(0,255,0,0.45)]"
                    : isToday && !day.isDone
                    ? "border-2 border-orange-500/60 bg-orange-500/10 animate-pulse"
                    : "bg-background border-2 border-border opacity-40"
                  }
                `}
              >
                {isActive ? (
                  <div className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_6px_rgba(0,255,0,0.8)]" />
                ) : isToday ? (
                  <div className="w-2 h-2 rounded-full bg-orange-500/60" />
                ) : (
                  <div className="w-1.5 h-1.5 rounded-full bg-border" />
                )}
              </div>

              {/* Day label */}
              <span className={`text-[9px] font-bold uppercase tracking-wider ${
                isToday ? (day.isDone ? "text-primary" : "text-orange-400") : isActive ? "text-primary/70" : "text-muted-foreground/40"
              }`}>
                {isToday ? "NOW" : DAY_LABELS[dayOfWeek]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Urgency message */}
      <div className={`text-[11px] font-bold uppercase tracking-widest text-center ${urgencyColor}`}>
        {urgencyMsg}
      </div>

      {/* ── MILESTONE SECTION ─────────────────────────────────────── */}
      {justHitMilestone && milestone.current ? (
        /* Just crossed a milestone — celebrate it */
        <div className="border-t border-border pt-3 flex items-center gap-3 animate-in fade-in duration-500">
          <div className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(0,255,0,0.3)]">
            <Trophy className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1">
            <div className="text-[10px] font-black uppercase tracking-widest text-primary">
              Milestone Unlocked
            </div>
            <div className="text-xs font-bold text-white mt-0.5">
              {milestone.current.label}
            </div>
          </div>
        </div>
      ) : milestone.next ? (
        /* Show progress toward the next named milestone */
        <div className="border-t border-border pt-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Trophy className="w-3 h-3 text-muted-foreground/60" />
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                Next Milestone
              </span>
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest text-primary/70">
              {milestone.away === 1
                ? "Tomorrow →"
                : `${milestone.away} days away`}
            </span>
          </div>

          {/* Progress bar toward milestone */}
          <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary/50 rounded-full transition-all duration-700"
              style={{ width: `${milestone.progress}%` }}
            />
          </div>

          {/* Milestone name */}
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-bold text-white">
              {milestone.next.label}
            </span>
            <span className="text-[9px] text-muted-foreground">
              {milestone.next.days}-day chain
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
