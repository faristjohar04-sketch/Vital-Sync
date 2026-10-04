import { useState, useEffect, useRef } from "react";
import {
  useGetMissions, useCompleteMission, useGetStats,
  getGetMissionsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey,
  getGetTodayMissionQueryKey,
} from "@workspace/api-client-react";
import { trackAnalyticsEvent } from "@workspace/api-client-react";
import { trackProjectEvent } from "@/lib/project-analytics";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, CheckCircle2, Circle, Zap, Flame, Shield, Utensils, Dumbbell, ChevronRight } from "lucide-react";
import { useActionReward } from "@/hooks/use-action-reward";
import { applyMissionCompletionToCache } from "@/lib/mission-completion-cache";
import { CATEGORY_COLORS } from "@/lib/category-colors";
import { Link } from "wouter";
import { useUser } from "@clerk/react";
import { useUtcDateKey } from "@/hooks/use-utc-date-key";
import { missionsForDay } from "@/lib/mission-day";

function getTimeUntilMidnight() {
  const now = new Date();
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const diff = midnight.getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  return { hours, minutes, seconds };
}

function useTimeUntilMidnight() {
  const [time, setTime] = useState(getTimeUntilMidnight);
  useEffect(() => {
    const id = setInterval(() => setTime(getTimeUntilMidnight()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function AllMissionsVictoryBanner({ xpEarned, streak }: { xpEarned: number; streak: number }) {
  const countdown = useTimeUntilMidnight();
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="animate-in slide-in-from-bottom-4 fade-in duration-500 space-y-3">
      {/* Victory header card */}
      <div className="relative overflow-hidden bg-card border border-primary/40 rounded-3xl p-6 md:p-8 shadow-[0_0_40px_rgba(0,255,0,0.08)]">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[80px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary/5 blur-[60px] rounded-full pointer-events-none" />

        <div className="relative z-10 space-y-5">
          {/* Status label */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/50 bg-primary/15 text-primary text-[10px] font-black uppercase tracking-widest">
            <Shield className="w-3 h-3" /> All Directives Secured
          </div>

          {/* Main headline */}
          <div>
            <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-none">
              Mission<br />
              <span className="text-primary drop-shadow-[0_0_20px_rgba(0,255,0,0.5)]">Complete</span>
            </h2>
            <p className="text-muted-foreground text-sm uppercase tracking-widest font-bold mt-2">
              Operative. You've done your part today.
            </p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-black/40 border border-primary/20 rounded-2xl p-4 flex flex-col items-center gap-1 text-center">
              <Zap className="w-5 h-5 text-primary" />
              <span className="text-2xl font-black text-primary leading-none">+{xpEarned}</span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">XP Earned</span>
            </div>
            <div className="bg-black/40 border border-orange-500/20 rounded-2xl p-4 flex flex-col items-center gap-1 text-center">
              <Flame className="w-5 h-5 text-orange-400" />
              <span className="text-2xl font-black text-white leading-none">{streak}</span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Day Streak</span>
            </div>
            <div className="bg-black/40 border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-1 text-center">
              <CheckCircle2 className="w-5 h-5 text-primary/60" />
              <span className="text-[11px] font-black text-white leading-none font-mono tabular-nums">
                {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Next Drop</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bonus XP quick-actions */}
      <div className="bg-card border border-card-border rounded-2xl overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/60">
            Stack Bonus XP While You're Here
          </span>
        </div>
        <div className="divide-y divide-border">
          <Link href="/meals">
            <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.03] transition-colors cursor-pointer group">
              <div className="w-9 h-9 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center shrink-0">
                <Utensils className="w-4 h-4 text-yellow-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-black uppercase tracking-wider text-white">Log Fuel Intake</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Nutrition · Boosts Alignment Score</div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </div>
          </Link>
          <Link href="/workouts">
            <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.03] transition-colors cursor-pointer group">
              <div className="w-9 h-9 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center shrink-0">
                <Dumbbell className="w-4 h-4 text-green-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-black uppercase tracking-wider text-white">Log Training Session</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Strength · Earn Workout XP</div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

function ConsistencyCalendar({ missions }: { missions: Array<{ date: string; completed: boolean }> }) {
  const completedDates = new Set(missions.filter(m => m.completed).map(m => m.date));

  // Anchor to today, go back to the Monday 4 weeks ago → 5 full weeks = 35 cells
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];

  const dayOfWeekMon = (today.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - dayOfWeekMon - 28);

  const days: Array<{ date: string; isToday: boolean; isFuture: boolean }> = [];
  for (let i = 0; i < 35; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    days.push({ date: dateStr, isToday: dateStr === todayStr, isFuture: d > today });
  }

  const pastDays = days.filter(d => !d.isFuture);
  const completedCount = pastDays.filter(d => completedDates.has(d.date)).length;
  const hitRate = Math.round((completedCount / Math.max(pastDays.length, 1)) * 100);

  const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

  return (
    <div className="bg-card border border-white/[0.08] rounded-2xl p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.25em]">
            Consistency Record
          </p>
          <p className="text-sm font-black text-white mt-0.5">
            {completedCount} / {pastDays.length} days secured
          </p>
        </div>
        <div className="text-right">
          <p className={cn(
            "text-2xl font-black leading-none",
            hitRate >= 80 ? "text-primary" : hitRate >= 50 ? "text-yellow-400" : "text-red-400"
          )}>
            {hitRate}%
          </p>
          <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-bold mt-0.5">
            Hit Rate
          </p>
        </div>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 gap-1">
        {DAY_LABELS.map((label, i) => (
          <div key={i} className="text-center text-[9px] font-bold text-muted-foreground/40 uppercase">
            {label}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {days.map(({ date, isToday, isFuture }) => {
          const completed = completedDates.has(date);
          return (
            <div
              key={date}
              title={date}
              className={cn(
                "aspect-square rounded-md transition-all duration-200",
                isFuture
                  ? "bg-white/[0.03] border border-white/[0.04]"
                  : completed
                    ? "bg-primary shadow-[0_0_6px_rgba(0,255,0,0.25)] border border-primary/60"
                    : "bg-white/[0.05] border border-white/[0.07]",
                isToday && !isFuture && "ring-1 ring-white/50 ring-offset-1 ring-offset-black"
              )}
            />
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 pt-0.5">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-sm bg-primary shadow-[0_0_4px_rgba(0,255,0,0.4)]" />
          <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">Secured</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-sm bg-white/[0.05] border border-white/[0.07]" />
          <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">Missed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-sm border border-white/50 ring-1 ring-white/40 ring-offset-1 ring-offset-black" />
          <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">Today</span>
        </div>
      </div>
    </div>
  );
}

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

export function MissionsPage() {
  const { user } = useUser();
  const { data: missions, isLoading } = useGetMissions();
  const todayKey = useUtcDateKey();
  const { data: stats } = useGetStats();
  const completeMission = useCompleteMission();
  const queryClient = useQueryClient();
  const previousDay = useRef(todayKey);
  const { captureAndShow } = useActionReward();

  const [promotionData, setPromotionData] = useState<{ identity: string } | null>(null);
  const [levelUpData, setLevelUpData] = useState<{ level: number; levelName: string } | null>(null);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [justCompletedId, setJustCompletedId] = useState<number | null>(null);

  useEffect(() => {
    if (previousDay.current !== todayKey) {
      previousDay.current = todayKey;
      void queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });
    }
  }, [todayKey, queryClient]);

  const handleComplete = (id: number, xpReward: number) => {
    setCompletingId(id);
    completeMission.mutate({ missionId: id }, {
      onSuccess: (result) => {
        setCompletingId(null);
        setJustCompletedId(id);

        captureAndShow({
          action: "Mission Secured",
          actionType: "mission",
          xp: result.xpEarned ?? xpReward,
          evidenceLabel: "Directive Executed — Evidence Added to Vault",
          alignmentType: "general",
        });
        void trackAnalyticsEvent("mission_completed", {
          xpEarned: result.xpEarned ?? xpReward,
          streak: result.newStreak ?? stats?.streak ?? 0,
        });
        if (result.xpEarned > 0) {
          trackProjectEvent("mission_completed", {
            xp_earned: result.xpEarned,
            streak: result.newStreak,
            location: "missions",
          });
          if (result.leveledUp) {
            trackProjectEvent("level_up", { level: result.newLevel, location: "missions" });
          }
        }
        void trackAnalyticsEvent("activation_completed", { milestone: "mission_completed" });
        applyMissionCompletionToCache(queryClient, result, user?.id);

        queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });

        if (result.promoted && result.newIdentity) {
          setTimeout(() => {
            setPromotionData({ identity: result.newIdentity! });
            setTimeout(() => setPromotionData(null), 4000);
          }, 300);
        } else if (result.leveledUp) {
          const levelName = LEVEL_NAMES[result.newLevel] ?? `Level ${result.newLevel}`;
          setTimeout(() => {
            setLevelUpData({ level: result.newLevel, levelName });
            setTimeout(() => setLevelUpData(null), 2800);
          }, 400);
        }

        setTimeout(() => setJustCompletedId(null), 2000);
      },
      onError: () => {
        setCompletingId(null);
      },
    });
  };

  const todayMissions = missionsForDay(missions ?? [], todayKey);
  const pending = todayMissions.filter(m => !m.completed);
  const done = todayMissions.filter(m => m.completed);

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5 animate-in fade-in duration-500 pb-28">

      {/* PROMOTION OVERLAY — full screen, identity change */}
      {promotionData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 animate-in fade-in duration-300">
          <div className="text-center space-y-6 animate-in zoom-in-50 duration-500 px-8">
            <div className="text-xs uppercase tracking-[0.4em] text-primary font-bold">Vital Sync Command</div>
            <div className="text-5xl md:text-7xl font-black uppercase tracking-tight text-white drop-shadow-[0_0_60px_rgba(0,255,0,0.4)]">
              PROMOTION<br />GRANTED
            </div>
            <div className="w-32 h-1 bg-primary mx-auto shadow-[0_0_20px_rgba(0,255,0,0.8)]" />
            <div className="text-2xl md:text-3xl font-bold uppercase tracking-widest text-primary">
              NEW IDENTITY: {promotionData.identity}
            </div>
            <div className="text-sm text-muted-foreground uppercase tracking-widest animate-pulse">Updating records...</div>
          </div>
        </div>
      )}

      {/* LEVEL-UP OVERLAY — compact card, slides from top */}
      {levelUpData && (
        <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-6 px-4 pointer-events-none">
          <div className="bg-[#080808] border border-primary/60 rounded-2xl px-8 py-5 shadow-[0_0_50px_rgba(0,255,0,0.25)] animate-in slide-in-from-top-4 fade-in duration-400 text-center max-w-xs w-full">
            <div className="text-[9px] font-black uppercase tracking-[0.4em] text-primary/70 mb-2">Vital Sync Command</div>
            <div className="text-3xl font-black uppercase tracking-tight text-white drop-shadow-[0_0_20px_rgba(0,255,0,0.5)]">
              LEVEL UP
            </div>
            <div className="w-12 h-0.5 bg-primary mx-auto my-2.5 shadow-[0_0_8px_rgba(0,255,0,0.8)]" />
            <div className="text-base font-bold uppercase tracking-widest text-primary">
              {levelUpData.levelName}
            </div>
            <div className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1.5">
              Rank {levelUpData.level} Achieved
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="pt-4">
        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] mb-3">DAILY DIRECTIVES</p>
        <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-none">
          Active Missions
        </h1>
        <p className="text-[10px] text-primary uppercase tracking-[0.3em] font-black mt-3">
          EXECUTE DIRECTIVES · EARN XP · PROTECT THE STREAK
        </p>

        {/* Summary strip */}
        {!isLoading && todayMissions.length > 0 && (
          <div className="flex items-center gap-2.5 mt-4">
            <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-3 py-2">
              <Circle className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-sm font-black text-white">{pending.length}</span>
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Active</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-3 py-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-black text-primary">{done.length}</span>
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Secured</span>
            </div>
            {pending.length > 0 && (
              <div className="flex items-center gap-1.5 bg-primary/[0.08] border border-primary/[0.15] rounded-2xl px-3 py-2 ml-auto">
                <Zap className="w-3.5 h-3.5 text-primary" />
                <span className="text-[9px] font-bold text-primary uppercase tracking-wider">
                  +{pending.reduce((s, m) => s + m.xpReward, 0)} XP available
                </span>
              </div>
            )}
          </div>
        )}
      </header>

      {/* IDENTITY STATS BAR — scoreboard effect before the work */}
      {stats && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-card border border-white/[0.08] rounded-2xl px-3 py-4 flex flex-col items-center gap-2">
            <Flame className="w-5 h-5 text-orange-400" />
            <span className="text-2xl font-black text-white leading-none">{stats.streak}</span>
            <span className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground">Day Streak</span>
          </div>
          <div className="bg-card border border-white/[0.08] rounded-2xl px-3 py-4 flex flex-col items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            <span className="text-2xl font-black text-primary leading-none">{stats.xp.toLocaleString()}</span>
            <span className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground">Total XP</span>
          </div>
          <div className="bg-card border border-white/[0.08] rounded-2xl px-3 py-4 flex flex-col items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            <span className="text-[12px] font-black text-white leading-none text-center">
              {LEVEL_NAMES[stats.level] ?? `Lv.${stats.level}`}
            </span>
            <span className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground">Rank</span>
          </div>
        </div>
      )}

      {/* CONSISTENCY CALENDAR */}
      {missions && missions.length > 0 && (
        <ConsistencyCalendar missions={missions} />
      )}

      {/* MISSION LIST */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : todayMissions.length > 0 ? (
        <div className="space-y-3">
          {/* ALL MISSIONS COMPLETE — victory banner */}
          {pending.length === 0 && done.length > 0 && (
            <AllMissionsVictoryBanner
              xpEarned={done.reduce((sum, m) => sum + m.xpReward, 0)}
              streak={stats?.streak ?? 0}
            />
          )}

          {/* PENDING MISSIONS — full emphasis */}
          {pending.map((mission, index) => {
            const isExecuting = completingId === mission.id;
            const justDone = justCompletedId === mission.id;
            return (
              <div
                key={mission.id}
                className={cn(
                  "bg-card border p-5 md:p-6 rounded-2xl transition-all duration-500 animate-in slide-in-from-bottom-4",
                  justDone
                    ? "border-primary/60 shadow-[0_0_30px_rgba(0,255,0,0.15)] scale-[1.01]"
                    : "border-card-border hover:border-primary/40"
                )}
                style={{ animationDelay: `${index * 80}ms`, animationFillMode: "both" }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 space-y-2.5">
                    {/* Title row */}
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300",
                        justDone
                          ? "bg-primary/20 border-2 border-primary shadow-[0_0_10px_rgba(0,255,0,0.4)]"
                          : "bg-white/[0.04] border border-white/10"
                      )}>
                        {justDone
                          ? <CheckCircle2 className="w-4 h-4 text-primary" />
                          : <Circle className="w-4 h-4 text-muted-foreground" />
                        }
                      </div>
                      <div>
                        <h3 className="text-lg font-black uppercase tracking-tight text-white leading-snug">
                          {mission.title}
                        </h3>
                        <p className="text-muted-foreground text-sm mt-0.5 leading-relaxed">
                          {mission.description}
                        </p>
                      </div>
                    </div>

                    {/* Tags */}
                    <div className="pl-11 flex flex-wrap gap-1.5">
                      {(() => {
                        const cat = CATEGORY_COLORS[mission.category?.toUpperCase()] ?? { color: "text-muted-foreground", border: "border-white/10", bg: "bg-secondary" };
                        return (
                          <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border", cat.bg, cat.color, cat.border)}>
                            {mission.category}
                          </span>
                        );
                      })()}
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                        <Zap className="w-3 h-3 mr-1" /> {mission.xpReward} XP
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleComplete(mission.id, mission.xpReward)}
                    disabled={isExecuting || completeMission.isPending}
                    className={cn(
                      "w-full sm:w-auto h-12 font-bold uppercase tracking-wider transition-all shrink-0",
                      isExecuting
                        ? "bg-primary text-black shadow-[0_0_20px_rgba(0,255,0,0.4)]"
                        : "bg-secondary hover:bg-primary hover:text-black hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
                    )}
                  >
                    {isExecuting ? (
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4 animate-pulse" /> Executing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Zap className="w-4 h-4" /> +{mission.xpReward} XP
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}

          {/* COMPLETED MISSIONS — below, dimmed */}
          {done.length > 0 && (
            <>
              <div className="flex items-center gap-3 pt-2">
                <div className="h-px flex-1 bg-border" />
                <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/50">
                  Secured ({done.length})
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-2 opacity-50">
                {done.map((mission, index) => (
                  <div
                    key={mission.id}
                    className="bg-card border border-primary/10 p-4 rounded-2xl flex items-center gap-3 animate-in slide-in-from-bottom-2"
                    style={{ animationDelay: `${index * 60}ms`, animationFillMode: "both" }}
                  >
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold uppercase tracking-tight text-primary/70 line-through truncate">
                        {mission.title}
                      </h3>
                      <span className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider">
                        {mission.category} · +{mission.xpReward} XP
                      </span>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-primary/40 shrink-0" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <Target className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest">No active missions. Stand by.</p>
        </div>
      )}
    </div>
  );
}
