import {
  useGetStats, useGetTodayMission, useCompleteMission,
  useGetDailyReward, useClaimDailyReward, useGetMissions, useGetAlignment, useGetMySquad,
  useActivateStreakFreeze, useGetBossBattles, useCheckInBossBattle,
  useGetOnboarding,
  useGetTodayDirective, getGetTodayDirectiveQueryKey,
  getGetStatsQueryKey, getGetTodayMissionQueryKey, getGetProfileQueryKey,
  getGetDailyRewardQueryKey, getGetMissionsQueryKey, getGetBossBattlesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, Target, Zap, ChevronRight, CheckCircle2, Award, Gift, Flame, AlertTriangle, TrendingUp, Heart, Droplets, Users, Utensils, Lock, Trophy, Skull, RefreshCw } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useActionReward } from "@/hooks/use-action-reward";
import { useState, useEffect } from "react";
import { StreakChain } from "@/components/streak-chain";
import { ProGate } from "@/components/pro-gate";
import { useProStatus } from "@/hooks/use-pro-status";
import { CATEGORY_COLORS } from "@/lib/category-colors";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { useDirectiveTracking } from "@/hooks/use-directive-tracking";
import { BellRing } from "lucide-react";
import { applyMissionCompletionToCache } from "@/lib/mission-completion-cache";
import { useUser } from "@clerk/react";
import { useUtcDateKey } from "@/hooks/use-utc-date-key";
import { trackProjectEvent } from "@/lib/project-analytics";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

// XP required to reach each identity tier (mirrors profile.ts thresholds)
const IDENTITY_XP_MIN: Record<string, number> = {
  Cadet: 5000, Operative: 30000, Warrior: 50000, Champion: 100000,
};
const IDENTITY_GLYPH: Record<string, string> = {
  Civilian: "○", Cadet: "▲", Operative: "◈", Warrior: "⚔", Spartan: "Ψ", Champion: "★",
};

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

const PRIMARY_GOAL_MATCHES: Record<string, { label: string; categories: string[] }> = {
  lose_weight: { label: "Lose Weight", categories: ["MOVEMENT", "NUTRITION", "FITNESS"] },
  build_muscle: { label: "Build Muscle", categories: ["STRENGTH", "NUTRITION", "FITNESS"] },
  improve_endurance: { label: "Improve Endurance", categories: ["FITNESS", "MOVEMENT"] },
  improve_flexibility: { label: "Improve Flexibility", categories: ["RECOVERY", "MOVEMENT"] },
  athletic_performance: { label: "Athletic Performance", categories: ["FITNESS", "STRENGTH", "NUTRITION"] },
};

function getMissionGoalMatch(primaryGoal?: string | null, category?: string | null) {
  if (!primaryGoal || !category) return null;
  const match = PRIMARY_GOAL_MATCHES[primaryGoal];
  return match?.categories.includes(category.toUpperCase()) ? match.label : null;
}

const STREAK_MILESTONES: Record<number, { headline: string; subline: string }> = {
  3:   { headline: "3-Day Streak", subline: "Most people quit by now. You didn't." },
  7:   { headline: "7-Day Streak", subline: "One full week of discipline. This is how it starts." },
  14:  { headline: "14-Day Streak", subline: "Two weeks in. The habit is becoming identity." },
  30:  { headline: "30-Day Streak", subline: "30 days. You are not the same person you were." },
  60:  { headline: "60-Day Streak", subline: "Elite territory. Most never make it here." },
  100: { headline: "100-Day Streak", subline: "Legendary operator. You are the exception." },
};

function getTimeUntilMidnight() {
  const now = new Date();
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const diff = midnight.getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  return { hours, minutes, seconds, totalMs: diff };
}

function useTimeUntilMidnight() {
  const [time, setTime] = useState(getTimeUntilMidnight);
  useEffect(() => {
    const id = setInterval(() => setTime(getTimeUntilMidnight()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

const TOMORROW_DIRECTIVE_POOL = [
  { category: "MOVEMENT",   ...CATEGORY_COLORS.MOVEMENT,   title: "████ PROTOCOL",   xp: 60 },
  { category: "MOVEMENT",   ...CATEGORY_COLORS.MOVEMENT,   title: "SHADOW ██████",   xp: 50 },
  { category: "STRENGTH",   ...CATEGORY_COLORS.STRENGTH,   title: "IRON ████ DRILL", xp: 75 },
  { category: "STRENGTH",   ...CATEGORY_COLORS.STRENGTH,   title: "████ FORGE OPS",  xp: 80 },
  { category: "STRENGTH",   ...CATEGORY_COLORS.STRENGTH,   title: "CLASSIFIED DRILL", xp: 70 },
  { category: "NUTRITION",  ...CATEGORY_COLORS.NUTRITION,  title: "FUEL ████ INIT",  xp: 45 },
  { category: "NUTRITION",  ...CATEGORY_COLORS.NUTRITION,  title: "████ LOAD ORDER", xp: 55 },
  { category: "FITNESS",    ...CATEGORY_COLORS.FITNESS,    title: "APEX ████ TEST",  xp: 65 },
  { category: "FITNESS",    ...CATEGORY_COLORS.FITNESS,    title: "████ THRESHOLD",  xp: 70 },
  { category: "RECOVERY",   ...CATEGORY_COLORS.RECOVERY,   title: "DELTA ████ REST", xp: 40 },
  { category: "RECOVERY",   ...CATEGORY_COLORS.RECOVERY,   title: "████ RESET OPS",  xp: 35 },
  { category: "DISCIPLINE", ...CATEGORY_COLORS.DISCIPLINE, title: "ZERO ████ CODE",  xp: 80 },
  { category: "DISCIPLINE", ...CATEGORY_COLORS.DISCIPLINE, title: "████ LOCKDOWN",   xp: 75 },
  { category: "DISCIPLINE", ...CATEGORY_COLORS.DISCIPLINE, title: "CLASSIFIED ████", xp: 85 },
];

function getTomorrowDirective(seed: number) {
  return TOMORROW_DIRECTIVE_POOL[seed % TOMORROW_DIRECTIVE_POOL.length];
}

function StreakAtRiskBanner({
  streak,
  freezeAvailable,
  freezePending,
  onFreeze,
}: {
  streak: number;
  freezeAvailable?: boolean;
  freezePending?: boolean;
  onFreeze?: () => void;
}) {
  const { hours, minutes, seconds } = useTimeUntilMidnight();
  const isUrgent = hours < 3;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl border p-4 animate-in slide-in-from-top-4 duration-500",
      isUrgent
        ? "bg-red-500/10 border-red-500/40 shadow-[0_0_30px_rgba(239,68,68,0.12)]"
        : "bg-orange-500/10 border-orange-500/40 shadow-[0_0_30px_rgba(249,115,22,0.08)]"
    )}>
      <div className={cn(
        "absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl",
        isUrgent ? "bg-red-500 animate-pulse" : "bg-orange-500 animate-pulse"
      )} />

      <div className="flex items-center justify-between gap-3 pl-2">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
            isUrgent ? "bg-red-500/20 border border-red-500/40" : "bg-orange-500/20 border border-orange-500/40"
          )}>
            <Flame className={cn("w-4 h-4", isUrgent ? "text-red-400" : "text-orange-400")} />
          </div>
          <div>
            <div className={cn(
              "text-xs font-black uppercase tracking-wider flex items-center gap-1.5",
              isUrgent ? "text-red-400" : "text-orange-400"
            )}>
              <AlertTriangle className="w-3 h-3" />
              {isUrgent ? "STREAK ENDANGERED" : "STREAK AT RISK"}
            </div>
            <div className="text-xs text-muted-foreground">
              <span className={cn("font-black", isUrgent ? "text-red-300" : "text-orange-300")}>{streak}d</span>{" "}
              resets in{" "}
              <span className={cn("font-mono font-bold", isUrgent ? "text-red-300" : "text-orange-300")}>
                {pad(hours)}:{pad(minutes)}:{pad(seconds)}
              </span>
            </div>
          </div>
        </div>

        {freezeAvailable && onFreeze && (
          <Button
            size="sm"
            variant="outline"
            onClick={onFreeze}
            disabled={freezePending}
            className="h-8 font-bold uppercase tracking-wider text-xs border-primary/40 text-primary hover:bg-primary/10 hover:border-primary/60 transition-all gap-1.5 shrink-0"
          >
            <Shield className="w-3 h-3" />
            {freezePending ? "…" : "Shield"}
          </Button>
        )}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useUser();
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const {
    data: directive,
    isLoading: directiveLoading,
    isError: directiveError,
    isFetching: directiveFetching,
    refetch: refetchDirective,
  } = useGetTodayDirective();
  const {
    data: mission,
    isLoading: missionLoading,
    isError: missionError,
    isFetching: missionFetching,
    refetch: refetchMission,
  } = useGetTodayMission();
  const { data: missions } = useGetMissions();
  const { data: dailyReward } = useGetDailyReward();
  const { data: alignment } = useGetAlignment();
  const { data: mySquad } = useGetMySquad();
  const { data: onboarding } = useGetOnboarding();
  const completeMission = useCompleteMission();
  const claimReward = useClaimDailyReward();
  const activateFreeze = useActivateStreakFreeze();
  const { data: bossBattles } = useGetBossBattles();
  const checkInBoss = useCheckInBossBattle();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { captureAndShow } = useActionReward();

  const missionCountdown = useTimeUntilMidnight();
  const bossTodayKey = useUtcDateKey();

  // todayKey — tracks the current LOCAL calendar date ("YYYY-MM-DD") and refreshes at every
  // local midnight. The streak forecast reads this value so day labels and the "NOW" dot always
  // reflect the correct date even when the tab stays open across midnight without a page reload.
  // Uses local getFullYear/Month/Date (not toISOString/UTC) so users in all timezones see the
  // right day. Schedules itself recursively so it continues working on nights 2, 3, …
  function getLocalDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  const [todayKey, setTodayKey] = useState(getLocalDateKey);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const refreshDailyData = () => {
      setTodayKey(getLocalDateKey());
      void queryClient.invalidateQueries({ queryKey: getGetTodayDirectiveQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetDailyRewardQueryKey() });
    };
    function scheduleNextMidnight() {
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      const ms = midnight.getTime() - Date.now();
      id = setTimeout(() => {
        refreshDailyData();
        scheduleNextMidnight(); // reschedule for every subsequent midnight
      }, ms);
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshDailyData();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    scheduleNextMidnight();
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [queryClient]);

  // Midnight unlock — persist to localStorage so a refresh within the same day keeps the card revealed
  const [isMidnightUnlocked, setIsMidnightUnlocked] = useState<boolean>(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      return localStorage.getItem("vs_directiveUnlocked") === today;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const msUntilMidnight = midnight.getTime() - Date.now();
    const id = setTimeout(() => {
      const today = new Date().toISOString().slice(0, 10);
      try { localStorage.setItem("vs_directiveUnlocked", today); } catch { /* ignore */ }
      setIsMidnightUnlocked(true);
    }, msUntilMidnight);
    return () => clearTimeout(id);
  }, []);

  // Comeback card — track last known streak in localStorage so we can detect a reset
  const [previousStreak, setPreviousStreak] = useState<number>(() => {
    try { return parseInt(localStorage.getItem("vs_lastStreak") ?? "0", 10); } catch { return 0; }
  });
  useEffect(() => {
    if (stats?.streak && stats.streak > 0) {
      localStorage.setItem("vs_lastStreak", String(stats.streak));
      setPreviousStreak(stats.streak);
    }
  }, [stats?.streak]);

  const [streakMilestoneData, setStreakMilestoneData] = useState<{ days: number; headline: string; subline: string } | null>(null);
  const [promotionData, setPromotionData] = useState<{ identity: string } | null>(null);
  const [levelUpData, setLevelUpData] = useState<{ level: number; levelName: string } | null>(null);
  const [isAnimatingXP, setIsAnimatingXP] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const [streakRecovered, setStreakRecovered] = useState(false);
  const [completedStreak, setCompletedStreak] = useState<number | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);
  const [missionCelebration, setMissionCelebration] = useState<{
    xp: number;
    streak: number;
    streakRecovered: boolean;
  } | null>(null);

  // The completion mutation has already succeeded when this flag is set. Keep
  // the primary action truthful while cache observers and background refetches
  // catch up, then reset it when the local date rolls over.
  useEffect(() => {
    setJustCompleted(false);
  }, [todayKey]);

  // Keep the headline completion moment brief, then hand control back to the
  // dashboard and any secondary level/streak milestones.
  useEffect(() => {
    if (!missionCelebration) return;
    const timeout = setTimeout(() => setMissionCelebration(null), 2200);
    return () => clearTimeout(timeout);
  }, [missionCelebration]);

  const missionCompleted = justCompleted || mission?.completed === true;
  const todayCompleted = missionCompleted || stats?.todayCompleted === true;
  const missionGoalMatch = getMissionGoalMatch(onboarding?.primaryGoal, mission?.category);

  const { supported: pushSupported, permission: pushPermission, isSubscribed: pushSubscribed, isLoading: pushLoading, subscribe: subscribeToPush } = usePushNotifications();
  const [reminderBannerDismissed, setReminderBannerDismissed] = useState<boolean>(() => {
    try { return localStorage.getItem("vs_reminderBannerDismissed") === "1"; } catch { return false; }
  });
  const dismissReminderBanner = () => {
    try { localStorage.setItem("vs_reminderBannerDismissed", "1"); } catch { /* ignore */ }
    setReminderBannerDismissed(true);
  };
  // Top banner: only before mission completion — post-completion prompt takes over
  const showReminderPrompt =
    pushSupported && pushPermission === "default" && !pushSubscribed && !reminderBannerDismissed && !todayCompleted;

  // In-card prompt: surfaces at peak engagement right after completing the mission
  const showPostMissionReminderPrompt =
    pushSupported && pushPermission === "default" && !pushSubscribed && !reminderBannerDismissed;

  useDirectiveTracking(directive);

  const showStreakWarning =
    !statsLoading &&
    !missionLoading &&
    stats &&
    stats.streak > 0 &&
    !todayCompleted &&
    missionCountdown.hours < 8;  // Banner only when risk is real — prevents alarm fatigue all day

  // Use server-side longestStreak as fallback so the comeback card works cross-device
  // (localStorage-only previousStreak is absent on new devices / cleared storage).
  const effectivePreviousStreak = Math.max(previousStreak, stats?.longestStreak ?? 0);

  const showComebackCard =
    !statsLoading &&
    !missionLoading &&
    stats?.streak === 0 &&
    !todayCompleted &&
    effectivePreviousStreak > 0;

  const handleStreakFreeze = () => {
    activateFreeze.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        toast({
          title: "🛡️ Streak Shield Activated",
          description: `Your ${stats?.streak}-day streak is protected. Complete tomorrow's mission to keep it.`,
          className: "border-primary bg-primary/10 text-primary",
        });
      },
      onError: () => {
        toast({
          title: "Shield Unavailable",
          description: "Streak Shield is on cooldown. Complete today's mission to protect your streak.",
          variant: "destructive",
        });
      },
    });
  };

  const handleAcceptMission = () => {
    if (!mission || missionCompleted) return;
    completeMission.mutate({ missionId: mission.id }, {
      onSuccess: (result) => {
        const earnedXp = result.xpEarned ?? 0;
        if (earnedXp > 0) {
          trackProjectEvent("mission_completed", {
            xp_earned: earnedXp,
            streak: result.newStreak,
            location: "dashboard",
          });
          if (result.leveledUp) {
            trackProjectEvent("level_up", { level: result.newLevel, location: "dashboard" });
          }
        }
        const newStreak = Math.max(1, result.newStreak ?? 0);
        setJustCompleted(true);
        setStreakRecovered(result.streakRecovered ?? false);
        setCompletedStreak(result.newStreak);
        setMissionCelebration({
          xp: earnedXp,
          streak: newStreak,
          streakRecovered: result.streakRecovered ?? false,
        });
        // Capture alignment "before" values first, then fire the reward sheet
        captureAndShow({
          action: "Mission Accomplished",
          actionType: "mission",
          xp: earnedXp,
          evidenceLabel: "Daily Directive Secured — Streak Maintained",
          alignmentType: "general",
        });
        applyMissionCompletionToCache(queryClient, result, user?.id);

        // XP card burst animation
        setLastXpEarned(earnedXp);
        setIsAnimatingXP(true);
        setTimeout(() => setIsAnimatingXP(false), 2500);

        // Invalidate after captureAndShow so the sheet shows deltas correctly
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayDirectiveQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });

        // Secondary overlays wait for the headline completion moment to finish
        // so they don't compete for attention with the mission celebration.
        if (result.promoted && result.newIdentity) {
          setTimeout(() => {
            setPromotionData({ identity: result.newIdentity! });
            setTimeout(() => setPromotionData(null), 4000);
          }, 2400);
        } else if (result.leveledUp) {
          // Level-up banner — compact, appears at top while ActionRewardSheet is at bottom
          const levelName = LEVEL_NAMES[result.newLevel] ?? `Level ${result.newLevel}`;
          setTimeout(() => {
            setLevelUpData({ level: result.newLevel, levelName });
            setTimeout(() => setLevelUpData(null), 2800);
          }, 2400);
        }

        // Streak milestone celebration — fires for days 3, 7, 14, 30, 60, 100
        const milestoneStreak = result.newStreak;
        const milestone = STREAK_MILESTONES[milestoneStreak];
        if (milestone) {
          const delay = result.promoted
            ? 6600
            : result.leveledUp
              ? 5400
              : 2400;
          setTimeout(() => {
            setStreakMilestoneData({ days: milestoneStreak, ...milestone });
            setTimeout(() => setStreakMilestoneData(null), 3800);
          }, delay);
        }
      }
    });
  };

  const handleClaimReward = () => {
    const wasClaimable = dailyReward?.canClaim === true;
    claimReward.mutate(undefined, {
      onSuccess: (reward) => {
        if (wasClaimable) {
          trackProjectEvent("daily_reward_claimed", {
            login_day: reward.loginDay,
            xp_bonus: reward.xpBonus,
            crate: Boolean(reward.crateType),
          });
        }
        captureAndShow({
          action: reward.crateType ? `${reward.crateType} Secured` : "Daily Reward",
          actionType: "mission",
          xp: reward.xpBonus,
          evidenceLabel: reward.crateType
            ? `${reward.crateType} Added to Armory — Day ${reward.loginDay}`
            : `Day ${reward.loginDay} Login Reward — Streak Maintained`,
          alignmentType: "general",
        });
        queryClient.invalidateQueries({ queryKey: getGetDailyRewardQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-4 animate-in fade-in duration-500 pb-24">

      {/* MISSION COMPLETION CELEBRATION — the headline moment, matching mobile */}
      {missionCelebration && (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Mission complete. Plus ${missionCelebration.xp} XP. Day ${missionCelebration.streak} chain ${missionCelebration.streakRecovered ? "recovered" : "secured"}.`}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/[0.78] px-4 pointer-events-none animate-[mission-celebration-overlay_2.2s_ease-out_forwards]"
        >
          <div className="w-full max-w-xs rounded-3xl border-[1.5px] border-primary/60 bg-[#080808] px-8 py-8 text-center shadow-[0_0_44px_rgba(0,230,71,0.45)] animate-[mission-celebration-card_2.2s_ease-out_forwards]">
            <div className="mb-4 text-[9px] font-black uppercase tracking-[0.4em] text-primary/70">
              Vital Sync Command
            </div>
            <div className="flex items-center justify-center gap-2">
              <Zap className="h-[22px] w-[22px] text-primary" />
              <span className="text-[clamp(2.75rem,12vw,3.25rem)] font-black leading-none tracking-tight text-white">
                +{missionCelebration.xp} <span className="text-primary">XP</span>
              </span>
            </div>
            <div className="mx-auto my-5 h-px w-16 bg-primary shadow-[0_0_10px_rgba(0,230,71,0.8)]" />
            <div className="text-2xl font-black uppercase tracking-tight text-white">
              Mission Complete
            </div>
            <div className="mt-2 text-[11px] font-black uppercase tracking-[0.18em] text-primary">
              Day {missionCelebration.streak} Chain{" "}
              {missionCelebration.streakRecovered ? "Recovered" : "Secured"}
            </div>
          </div>
        </div>
      )}

      {/* PROMOTION OVERLAY — full screen, identity change (rare) */}
      {promotionData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 animate-in fade-in duration-300">
          <div className="text-center space-y-6 animate-in zoom-in-50 duration-500">
            <div className="text-xs uppercase tracking-[0.4em] text-primary font-bold mb-2">Vital Sync Command</div>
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

      {/* STREAK MILESTONE OVERLAY — fires on days 3, 7, 14, 30, 60, 100 */}
      {streakMilestoneData && (
        <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-6 px-4 pointer-events-none">
          <div className="bg-[#080808] border border-orange-500/60 rounded-2xl px-8 py-5 shadow-[0_0_50px_rgba(251,146,60,0.25)] animate-in slide-in-from-top-4 fade-in duration-400 text-center max-w-xs w-full">
            <div className="text-[9px] font-black uppercase tracking-[0.4em] text-orange-400/70 mb-2">Vital Sync Records</div>
            <div className="flex items-center justify-center gap-2">
              <Flame className="w-7 h-7 text-orange-400 drop-shadow-[0_0_12px_rgba(251,146,60,0.8)]" />
              <span className="text-4xl font-black text-white drop-shadow-[0_0_20px_rgba(251,146,60,0.5)]">
                {streakMilestoneData.days}
              </span>
            </div>
            <div className="w-12 h-0.5 bg-orange-400 mx-auto my-2.5 shadow-[0_0_8px_rgba(251,146,60,0.8)]" />
            <div className="text-base font-bold uppercase tracking-widest text-orange-400">
              {streakMilestoneData.headline}
            </div>
            <div className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1.5 leading-relaxed">
              {streakMilestoneData.subline}
            </div>
          </div>
        </div>
      )}

      {/* LEVEL-UP OVERLAY — compact card at top, level increase within identity (every ~10 missions) */}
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

      {/* COMEBACK CARD — fires when streak reset but user returns */}
      {showComebackCard && (
        <div className="bg-orange-500/5 border border-orange-500/30 rounded-2xl p-5 space-y-3 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="text-sm font-black uppercase tracking-wider text-orange-400">
                {effectivePreviousStreak}-Day Streak Ended
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                You built {effectivePreviousStreak} consecutive days. Personal best:{" "}
                <span className="text-orange-400 font-bold">
                  {Math.max(previousStreak, stats?.longestStreak ?? 0)} days
                </span>{" "}
                — can you beat it?
              </div>
            </div>
          </div>
          <div className="text-[10px] text-orange-400/60 uppercase tracking-[0.12em] font-black border-t border-orange-500/10 pt-3">
            Complete today's mission → Day 1 of your next streak → rebuild from here
          </div>
        </div>
      )}

      {/* ENABLE REMINDERS PROMPT — closes the "Return Tomorrow" gap for web users */}
      {showReminderPrompt && (
        <div className="bg-primary/5 border border-primary/30 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-top-4 duration-500">
          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-black uppercase tracking-wider text-primary">
              Never lose a streak to a missed reminder
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Get a one-time nightly alert if today's mission isn't done yet.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={subscribeToPush}
              disabled={pushLoading}
              className="h-8 font-bold uppercase tracking-wider text-xs bg-primary text-black hover:bg-primary/90"
            >
              {pushLoading ? "…" : "Enable"}
            </Button>
            <button
              onClick={dismissReminderBanner}
              className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-white transition-colors px-1"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {/* STREAK AT RISK BANNER */}
      {showStreakWarning && (
        <StreakAtRiskBanner
          streak={stats!.streak}
          freezeAvailable={stats?.streakFreezeAvailable}
          freezePending={activateFreeze.isPending}
          onFreeze={handleStreakFreeze}
        />
      )}

      {/* APPROACHING PERSONAL BEST */}
      {showStreakWarning && stats && (stats.longestStreak ?? 0) > 0 && stats.streak >= (stats.longestStreak ?? 0) - 2 && stats.streak < (stats.longestStreak ?? 0) && (
        <div className="bg-yellow-500/5 border border-yellow-500/30 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-top-4 duration-500">
          <div className="w-9 h-9 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4 text-yellow-400" />
          </div>
          <div>
            <div className="text-sm font-black uppercase tracking-wider text-yellow-400">
              {(stats.longestStreak ?? 0) - stats.streak} day{(stats.longestStreak ?? 0) - stats.streak !== 1 ? "s" : ""} from your personal best
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Record: <span className="text-yellow-400 font-bold">{stats.longestStreak} days</span> — complete today's mission to keep the chase alive.
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE BOSS BATTLE — surfaces check-in on the dashboard so users never forget */}
      {(() => {
        const activeBoss = bossBattles?.find(b => b.enrolled && b.status !== "completed" && b.lastCheckIn !== bossTodayKey);
        if (!activeBoss) return null;
        const pct = Math.round((activeBoss.completedDays / activeBoss.durationDays) * 100);
        return (
          <div className="bg-red-500/5 border border-red-500/30 rounded-2xl p-5 space-y-3 animate-in slide-in-from-top-4 duration-500">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0">
                  <Skull className="w-5 h-5 text-red-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-widest text-red-500/60 mb-0.5">Active Boss Battle</div>
                  <div className="text-sm font-black uppercase tracking-wider text-red-400 truncate">{activeBoss.title}</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Day</div>
                <div className="text-sm font-black text-red-400">{activeBoss.completedDays + 1}/{activeBoss.durationDays}</div>
              </div>
            </div>
            <div className="w-full bg-red-500/10 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)] transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
            <Button
              onClick={() => checkInBoss.mutate({ bossId: activeBoss.id }, {
                onSuccess: (result) => {
                  queryClient.invalidateQueries({ queryKey: getGetBossBattlesQueryKey() });
                  queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
                  const msg = result.status === "completed"
                    ? "BOSS DEFEATED — Badge and XP awarded."
                    : `Day ${result.completedDays}/${result.durationDays} confirmed. Keep going.`;
                  toast({ title: "Battle Check-In Recorded", description: msg, className: "border-red-500/50 bg-red-500/10 text-red-400" });
                }
              })}
              disabled={checkInBoss.isPending}
              className="w-full h-9 bg-red-600 hover:bg-red-500 text-white font-bold uppercase tracking-wider text-xs transition-all hover:shadow-[0_0_20px_rgba(239,68,68,0.4)]"
            >
              <Skull className="w-3.5 h-3.5 mr-2" />
              {checkInBoss.isPending ? "Confirming…" : "Check In Today"}
            </Button>
          </div>
        );
      })()}

      {/* STREAK SHIELD ACTIVE */}
      {stats?.streakFrozenToday && (
        <div className="bg-primary/5 border border-primary/30 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-top-4 duration-500">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <div className="text-sm font-black uppercase tracking-wider text-primary">Streak Shield Active</div>
            <div className="text-xs text-muted-foreground">
              Your <span className="font-bold text-primary">{stats.streak}-day streak</span> is protected today.
            </div>
          </div>
        </div>
      )}

      {/* DAILY LOGIN REWARD CALENDAR — always visible, even after claiming */}
      {dailyReward && (
        <DailyLoginCalendar
          loginDay={dailyReward.loginDay}
          xpBonus={dailyReward.xpBonus}
          crateType={dailyReward.crateType ?? null}
          canClaim={dailyReward.canClaim}
          onClaim={handleClaimReward}
          isPending={claimReward.isPending}
        />
      )}

      {/* ─────────────────────────────────────────
          ALIGNMENT — permanent hero metric
          Shows v2 breakdown: Training/Nutrition/Recovery + confidence
      ───────────────────────────────────────── */}
      {alignment ? (() => {
        const displayScore = alignment.alignmentScore ?? alignment.futureAlignmentScore ?? 0;
        const confidence = (alignment as any).confidence as string | undefined;
        const trainingScore = (alignment as any).trainingScore as number | null | undefined;
        const nutritionScore = (alignment as any).nutritionScore as number | null | undefined;
        const recoveryScore = (alignment as any).recoveryScore as number | null | undefined;
        const trainingAvailable = (alignment as any).trainingAvailable as boolean | undefined;
        const nutritionAvailable = (alignment as any).nutritionAvailable as boolean | undefined;
        const recoveryAvailable = (alignment as any).recoveryAvailable as boolean | undefined;
        const confidenceColor =
          confidence === "HIGH_CONFIDENCE" ? "text-primary border-primary/40 bg-primary/10" :
          confidence === "PARTIAL_DATA"    ? "text-amber-400 border-amber-400/40 bg-amber-400/10" :
                                             "text-muted-foreground border-border bg-secondary";
        const confidenceLabel =
          confidence === "HIGH_CONFIDENCE" ? "High Confidence" :
          confidence === "PARTIAL_DATA"    ? "Partial Data" : "Low Data";
        return (
          <div className="bg-card border border-primary/20 rounded-2xl p-5 shadow-[0_0_30px_rgba(0,255,0,0.04)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold mb-1">Performance Alignment</div>
                <div className="flex items-baseline gap-3">
                  <div className="text-5xl font-black text-primary drop-shadow-[0_0_20px_rgba(0,255,0,0.4)] leading-none tabular-nums">
                    {displayScore}
                  </div>
                  {confidence && (
                    <span className={cn("text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border", confidenceColor)}>
                      {confidenceLabel}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1.5 uppercase tracking-wide font-bold">
                  {displayScore >= 80 ? "Elite form — maintain the edge" :
                   displayScore >= 50 ? "Log training, meals & recovery to improve" :
                   "Feed your data → build your future self"}
                </div>
              </div>
              <div className="w-[68px] h-[68px] shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 68 68">
                  <circle cx="34" cy="34" r="28" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7" />
                  <circle
                    cx="34" cy="34" r="28"
                    fill="none"
                    stroke="hsl(135 100% 45%)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${(2 * Math.PI * 28).toFixed(1)}`}
                    strokeDashoffset={`${(2 * Math.PI * 28 * (1 - displayScore / 100)).toFixed(1)}`}
                    style={{ filter: "drop-shadow(0 0 5px hsl(135 100% 45%))", transition: "stroke-dashoffset 1.2s ease-out" }}
                  />
                </svg>
              </div>
            </div>
            <div className="space-y-2">
              {/* Training */}
              <div>
                <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">
                  <span className="flex items-center gap-1.5"><TrendingUp className="w-2.5 h-2.5" /> Training</span>
                  {trainingAvailable ? (
                    <span className="font-bold text-white">{trainingScore}</span>
                  ) : (
                    <Link href="/workouts" className="text-muted-foreground/60 hover:text-primary transition-colors">Log workout →</Link>
                  )}
                </div>
                {trainingAvailable
                  ? <Progress value={trainingScore ?? 0} className="h-1.5 bg-secondary" indicatorClassName="bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.5)]" />
                  : <div className="h-1.5 bg-secondary rounded-full" />}
              </div>
              {/* Nutrition */}
              <div>
                <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">
                  <span className="flex items-center gap-1.5"><Utensils className="w-2.5 h-2.5" /> Nutrition</span>
                  {nutritionAvailable ? (
                    <span className="font-bold text-white">{nutritionScore}</span>
                  ) : (
                    <Link href="/meals" className="text-muted-foreground/60 hover:text-amber-400 transition-colors">Log meal →</Link>
                  )}
                </div>
                {nutritionAvailable
                  ? <Progress value={nutritionScore ?? 0} className="h-1.5 bg-secondary" indicatorClassName="bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]" />
                  : <div className="h-1.5 bg-secondary rounded-full" />}
              </div>
              {/* Recovery */}
              <div>
                <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">
                  <span className="flex items-center gap-1.5"><Heart className="w-2.5 h-2.5" /> Recovery</span>
                  {recoveryAvailable ? (
                    <span className="font-bold text-white">{recoveryScore}</span>
                  ) : (
                    <Link href="/recovery" className="text-muted-foreground/60 hover:text-sky-400 transition-colors">Check in →</Link>
                  )}
                </div>
                {recoveryAvailable
                  ? <Progress value={recoveryScore ?? 0} className="h-1.5 bg-secondary" indicatorClassName="bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.5)]" />
                  : <div className="h-1.5 bg-secondary rounded-full" />}
              </div>
            </div>
          </div>
        );
      })() : (
        <div className="bg-card border border-primary/10 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="space-y-2">
              <Skeleton className="h-3 w-28 rounded" />
              <Skeleton className="h-10 w-20 rounded" />
            </div>
            <Skeleton className="w-[68px] h-[68px] rounded-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-1.5 rounded-full" />
            <Skeleton className="h-1.5 rounded-full" />
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────
          TODAY'S MISSION — ALWAYS FIRST
          The one action that drives the entire loop
      ───────────────────────────────────────── */}
      <header className="flex justify-between items-end pt-2">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white">
            {todayCompleted ? "Status Report" : "Priority Order"}
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1">
            {todayCompleted ? "Mission secured. Expand your edge." : "Complete your directive. Everything else waits."}
          </p>
        </div>
      </header>

      {/* MISSION CARD — leads the screen */}
      {missionLoading ? (
        <Skeleton className="h-48 rounded-3xl" />
      ) : missionError && !mission ? (
        <div
          role="alert"
          className="bg-card border border-orange-500/30 p-6 md:p-8 rounded-3xl text-center space-y-4"
        >
          <div className="w-11 h-11 mx-auto rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-orange-400" />
          </div>
          <div>
            <h3 className="text-lg font-black uppercase tracking-wide text-white">Directive unavailable</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Your mission did not load. Retry now so today&apos;s XP and streak stay within reach.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void refetchMission()}
            disabled={missionFetching}
            className="h-11 px-6 bg-primary text-black hover:bg-primary/90 font-black uppercase tracking-wider"
          >
            {missionFetching ? (
              "Retrying..."
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry Mission
              </>
            )}
          </Button>
        </div>
      ) : mission ? (
        <div className={cn(
          "bg-card border p-6 md:p-8 rounded-3xl relative overflow-hidden transition-all duration-500",
          todayCompleted
            ? "border-primary/30 shadow-[0_0_30px_rgba(0,255,0,0.06)]"
            : "border-primary/50 shadow-[0_0_40px_rgba(0,255,0,0.08)]"
        )}>
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <Shield className="w-32 h-32 text-primary" />
          </div>
          <div className="relative z-10">
            {directiveLoading ? (
              <div className="mb-6 border-b border-primary/10 pb-6 space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-20 rounded" />
                </div>
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : directive ? (
              <div className="mb-6 border-b border-primary/10 pb-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                      Daily Directive
                    </span>
                  </div>
                  <span className={cn(
                    "text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border",
                    directive.confidence === "HIGH_CONFIDENCE" ? "text-primary border-primary/40 bg-primary/10" :
                    directive.confidence === "PARTIAL_DATA"    ? "text-amber-400 border-amber-400/40 bg-amber-400/10" :
                    "text-muted-foreground border-border bg-secondary"
                  )}>
                    {directive.confidence.replace("_", " ")}
                  </span>
                </div>
                <h2 className="text-4xl md:text-5xl font-black uppercase leading-none tracking-tighter text-white drop-shadow-[0_0_15px_rgba(0,255,0,0.15)] mb-3">
                  {directive.directive}
                </h2>
                <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
                  {directive.reason}
                </p>
              </div>
            ) : (
              <div className="inline-flex items-center justify-center px-3 py-1 rounded-full border border-primary/50 bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-4">
                {mission.category} • +{mission.xpReward} XP
              </div>
            )}

            <div className={cn(directive ? "mb-6" : "")}>
              <div className="text-[10px] uppercase tracking-[0.3em] text-primary/70 font-bold mb-1">
                {directive ? "Action Plan" : "Vital Sync Command"}
              </div>
              <div className="flex items-baseline gap-3 mb-2">
                <h3 className="text-xl md:text-2xl font-black uppercase leading-tight">{mission.title}</h3>
                {directive && (
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">+{mission.xpReward} XP</span>
                )}
              </div>
              <div className="border-l-2 border-primary/40 pl-4 mb-6">
                <p className="text-muted-foreground text-sm leading-relaxed italic">
                  {(mission as any).briefing || mission.description}
                </p>
              </div>
              {missionGoalMatch && (
                <Link
                  href="/onboarding"
                  aria-label={`Matched to your ${missionGoalMatch} goal. Edit mission profile.`}
                  className="mb-6 inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/[0.06] px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-primary/80 transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                >
                  <Target className="h-3.5 w-3.5" />
                  Matched to: {missionGoalMatch}
                  <span className="text-primary/50">Edit</span>
                </Link>
              )}
            </div>

            {missionCompleted ? (
              <div className="space-y-3">
                <div className="inline-flex items-center px-6 py-3 rounded-xl bg-primary/20 text-primary border border-primary/50 font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-5 h-5 mr-2" /> Mission Accomplished
                </div>

                {dailyReward?.canClaim && (
                  <Button
                    onClick={handleClaimReward}
                    disabled={claimReward.isPending}
                    className="w-full sm:w-auto min-h-11 bg-amber-500 text-black hover:bg-amber-400 font-black uppercase tracking-wider shadow-[0_0_22px_rgba(245,158,11,0.2)]"
                    aria-label={`Claim today's ${dailyReward.crateType ? `${dailyReward.crateType} crate and ` : ""}${dailyReward.xpBonus} XP reward`}
                  >
                    <Gift className="w-4 h-4 mr-2" />
                    {claimReward.isPending
                      ? "Claiming Reward…"
                      : dailyReward.crateType
                        ? `Claim ${dailyReward.crateType} + ${dailyReward.xpBonus} XP`
                        : `Claim +${dailyReward.xpBonus} XP`}
                  </Button>
                )}

                {/* ── RETURN TOMORROW HOOK ── */}
                <div className="bg-black/50 border border-primary/20 rounded-xl p-4 space-y-3">
                  {/* Streak locked */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-orange-400" />
                      <span className="text-sm font-black text-white uppercase tracking-wide">
                        Day {completedStreak ?? Math.max(1, stats?.streak ?? 0)} Streak {streakRecovered ? "Recovered" : "Secured"}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-primary uppercase tracking-widest">
                      {streakRecovered ? "Shield used ✓" : "Locked ✓"}
                    </span>
                  </div>
                  {/* PERSONAL BEST BADGE */}
                  {(stats?.longestStreak ?? 0) > 0 && (stats?.streak ?? 0) >= (stats?.longestStreak ?? 0) && (
                    <div className="flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-lg px-3 py-1.5">
                      <Trophy className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-yellow-400">
                        New Personal Best — {stats?.streak} days
                      </span>
                    </div>
                  )}

                  {/* ── XP LEVEL PROGRESS — Earn XP → Level Up link at peak engagement ── */}
                  {stats && (
                    <div className="border border-primary/15 bg-primary/[0.03] rounded-xl px-4 py-3 space-y-2">
                      {/* Header row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-primary/70">
                          <Zap className="w-3 h-3 text-primary" />
                          Lv.{stats.level} · {stats.rank}
                        </div>
                        {lastXpEarned > 0 ? (
                          <span className={cn(
                            "text-[10px] font-black text-primary uppercase tracking-widest transition-all duration-500",
                            isAnimatingXP && "drop-shadow-[0_0_8px_rgba(0,255,0,0.9)]"
                          )}>
                            +{lastXpEarned} XP earned
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            XP Progress
                          </span>
                        )}
                      </div>

                      {/* Glowing fill bar */}
                      <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-1000 ease-out",
                            isAnimatingXP
                              ? "bg-primary shadow-[0_0_14px_rgba(0,255,0,0.9)]"
                              : "bg-primary shadow-[0_0_8px_rgba(0,255,0,0.5)]"
                          )}
                          style={{ width: `${stats.xpProgress}%` }}
                        />
                      </div>

                      {/* Footer */}
                      <div className="text-[10px] text-primary/40 uppercase tracking-widest font-bold text-right">
                        {stats.xpToNextLevel > 0
                          ? `${stats.xpToNextLevel.toLocaleString()} XP to next level`
                          : "Max level reached"}
                      </div>
                    </div>
                  )}

                  {/* STREAK CHAIN — visual nodes at peak emotional moment */}
                  <StreakChain
                    compact
                    missions={missions ?? []}
                    streak={stats?.streak ?? 0}
                    todayCompleted={todayCompleted}
                  />

                  {/* 7-DAY STREAK FORECAST — shows what's at stake over the next week */}
                  {/* todayKey is derived from state that resets at midnight, so this re-evaluates */}
                  {/* correctly when the user crosses midnight without refreshing the page.       */}
                  {(() => {
                    const streak = stats?.streak ?? 0;
                    // Build 7 nodes: today + next 6 days.
                    // Use todayKey (a "YYYY-MM-DD" state value updated at midnight) so the day
                    // labels and the "NOW" dot always reflect the current calendar date, even
                    // when the tab has been open since yesterday.
                    const today = new Date(todayKey + "T00:00:00");
                    const nodes = Array.from({ length: 7 }, (_, i) => {
                      const d = new Date(today);
                      d.setDate(today.getDate() + i);
                      const dayLabel = ["SUN","MON","TUE","WED","THU","FRI","SAT"][d.getDay()];
                      return { dayLabel, isToday: i === 0, isFuture: i > 0 };
                    });
                    const nextMilestone = [3, 7, 14, 21, 30, 50, 75, 100].find(m => m > streak);
                    const daysToMilestone = nextMilestone != null ? nextMilestone - streak : null;
                    return (
                      <div className="border-t border-white/5 pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                            7-Day Forecast
                          </span>
                          {daysToMilestone != null && daysToMilestone <= 7 && (
                            <span className="text-[9px] font-black uppercase tracking-widest text-primary/70">
                              {daysToMilestone === 1 ? "milestone tomorrow →" : `milestone in ${daysToMilestone}d →`}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          {nodes.map((node, i) => (
                            <div key={i} className="flex-1 flex flex-col items-center gap-1 relative">
                              {/* connector */}
                              {i < nodes.length - 1 && (
                                <div
                                  className={`absolute top-[11px] left-[calc(50%+8px)] right-0 h-px ${
                                    node.isToday ? "bg-primary/30" : "bg-border/30"
                                  }`}
                                  style={{ width: "calc(100% - 16px)" }}
                                />
                              )}
                              <div className={`
                                relative w-5 h-5 rounded-full flex items-center justify-center z-10 shrink-0
                                ${node.isToday
                                  ? "bg-primary/20 border-2 border-primary shadow-[0_0_8px_rgba(0,255,0,0.4)]"
                                  : "bg-background border border-border/40 opacity-35"
                                }
                              `}>
                                {node.isToday && (
                                  <div className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_5px_rgba(0,255,0,0.8)]" />
                                )}
                              </div>
                              <span className={`text-[7px] font-bold uppercase tracking-wide ${
                                node.isToday ? "text-primary" : "text-muted-foreground/30"
                              }`}>
                                {node.isToday ? "NOW" : node.dayLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="text-[9px] text-muted-foreground/60 uppercase tracking-widest font-bold text-center">
                          {streak > 0
                            ? `${streak}-day streak — return tomorrow or it resets`
                            : "return tomorrow to build your chain"}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Live countdown */}
                  <div className="flex items-center justify-between border-t border-white/5 pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Next mission drops in
                    </span>
                    <span className="font-mono text-base font-black text-white tabular-nums tracking-wider">
                      {String(missionCountdown.hours).padStart(2, "0")}:{String(missionCountdown.minutes).padStart(2, "0")}:{String(missionCountdown.seconds).padStart(2, "0")}
                    </span>
                  </div>

                  {/* IDENTITY UPGRADE COUNTDOWN */}
                  {stats?.nextIdentityName && IDENTITY_XP_MIN[stats.nextIdentityName] && (() => {
                    const xpNeeded = IDENTITY_XP_MIN[stats.nextIdentityName!];
                    const xpRemaining = Math.max(0, xpNeeded - (stats?.xp ?? 0));
                    const pct = Math.min(99, Math.round(((stats?.xp ?? 0) / xpNeeded) * 100));
                    const currentGlyph = IDENTITY_GLYPH[stats?.identityName ?? "Civilian"] ?? "○";
                    const nextGlyph = IDENTITY_GLYPH[stats.nextIdentityName] ?? "▲";
                    return (
                      <div className="border-t border-white/5 pt-3 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <span className="text-primary/70">{currentGlyph}</span> {stats?.identityName}
                          </span>
                          <span className="text-primary/60 flex items-center gap-1.5">
                            {stats.nextIdentityName} <span className="text-primary">{nextGlyph}</span>
                          </span>
                        </div>
                        <div className="w-full bg-white/5 rounded-full h-1 overflow-hidden">
                          <div
                            className="h-full bg-primary/70 shadow-[0_0_6px_rgba(0,255,0,0.4)] transition-all duration-700"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-primary/50 uppercase tracking-widest font-bold text-right">
                          {xpRemaining.toLocaleString()} XP to unlock {stats.nextIdentityName}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Tomorrow's Directive Preview */}
                {(() => {
                  const seed = Math.floor(Date.now() / 86400000) + 1;
                  const directive = getTomorrowDirective(seed);
                  return isMidnightUnlocked ? (
                    <div className="directive-unlocked-card bg-black/60 border border-primary/60 rounded-xl p-4 space-y-3">
                      {/* Header row — unlocked state */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-primary" />
                          <span className="text-[10px] font-black text-primary uppercase tracking-widest">New Directive Ready</span>
                        </div>
                        <span className={cn("text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border", directive.color, directive.border, directive.bg)}>
                          {directive.category}
                        </span>
                      </div>

                      {/* Unlocked title */}
                      <div className="text-center py-2">
                        <span
                          className="directive-unlocked-text font-mono text-lg font-black uppercase"
                          style={{ color: "rgba(74,222,128,1)", textShadow: "0 0 20px rgba(74,222,128,0.6)", display: "inline-block" }}
                        >
                          UNLOCKED
                        </span>
                      </div>

                      {/* CTA to refresh */}
                      <div className="flex items-center justify-between border-t border-primary/20 pt-2.5">
                        <span className="text-xs font-black text-primary">+{directive.xp} XP</span>
                        <button
                          onClick={() => {
                            try { localStorage.removeItem("vs_directiveUnlocked"); } catch { /* ignore */ }
                            window.location.reload();
                          }}
                          className="font-mono text-[10px] font-bold text-primary uppercase tracking-widest bg-primary/10 border border-primary/40 rounded-md px-2.5 py-1 hover:bg-primary/20 transition-colors animate-pulse"
                        >
                          Start Mission →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-black/60 border border-dashed border-primary/15 rounded-xl p-4 space-y-3">
                      {/* Header row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Lock className="w-3 h-3 text-primary/60" />
                          <span className="text-[10px] font-black text-primary/60 uppercase tracking-widest">Tomorrow's Directive</span>
                        </div>
                        <span className={cn("text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border", directive.color, directive.border, directive.bg)}>
                          {directive.category}
                        </span>
                      </div>

                      {/* Redacted title with drip-reveal in final 60 s */}
                      <div className="text-center py-2">
                        {(() => {
                          const totalSeconds = missionCountdown.hours * 3600 + missionCountdown.minutes * 60 + missionCountdown.seconds;
                          const isTeaser = totalSeconds <= 60 && missionCountdown.totalMs > 0;
                          const revealCount = isTeaser ? Math.floor((60 - totalSeconds) / 6) : 0;
                          let revealed = 0;
                          const displayTitle = directive.title.split("").map((char) => {
                            if (char === " ") return " ";
                            if (revealed < revealCount) { revealed++; return char; }
                            return "█";
                          }).join("");
                          return (
                            <span
                              className="font-mono text-lg font-black tracking-[0.2em] uppercase"
                              style={{ color: "rgba(74,222,128,0.55)", textShadow: "0 0 12px rgba(74,222,128,0.25)" }}
                            >
                              {displayTitle}
                            </span>
                          );
                        })()}
                      </div>

                      {/* Footer row */}
                      {(() => {
                        const totalSeconds = missionCountdown.hours * 3600 + missionCountdown.minutes * 60 + missionCountdown.seconds;
                        const isFinal = totalSeconds <= 10 && missionCountdown.totalMs > 0;
                        const intensity = isFinal ? Math.max(0, (10 - totalSeconds) / 10) : 0;
                        const glowAlpha = 0.25 + intensity * 0.75;
                        const glowRadius = 6 + intensity * 18;
                        const scaleFactor = 1 + intensity * 0.22;
                        return (
                          <div className="flex items-center justify-between border-t border-white/5 pt-2.5">
                            <span className="text-xs font-black text-primary">+{directive.xp} XP</span>
                            <span
                              className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                              style={{
                                color: isFinal
                                  ? `rgba(74,222,128,${0.55 + intensity * 0.45})`
                                  : undefined,
                                textShadow: isFinal
                                  ? `0 0 ${glowRadius}px rgba(74,222,128,${glowAlpha}), 0 0 ${glowRadius * 2}px rgba(74,222,128,${glowAlpha * 0.4})`
                                  : undefined,
                                transform: isFinal ? `scale(${scaleFactor})` : undefined,
                                transformOrigin: "right center",
                                transition: "color 0.9s ease-out, text-shadow 0.9s ease-out, transform 0.9s ease-out",
                                animation: isFinal && intensity > 0.4 ? "pulse 0.8s ease-in-out infinite" : undefined,
                              }}
                            >
                              {isFinal ? "DROPS IN " : "Drops in "}
                              {String(missionCountdown.hours).padStart(2, "0")}:{String(missionCountdown.minutes).padStart(2, "0")}:{String(missionCountdown.seconds).padStart(2, "0")}
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {/* ── MISSION ALERT — notification ask at peak engagement ── */}
                {showPostMissionReminderPrompt && (
                  <div className="bg-black/60 border border-primary/20 rounded-xl p-3 flex items-center gap-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-500 delay-700">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center shrink-0">
                      <BellRing className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-widest text-primary">Alert me when it drops</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">
                        Get pinged the moment tomorrow's directive unlocks.
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        onClick={subscribeToPush}
                        disabled={pushLoading}
                        className="h-7 px-2.5 font-bold uppercase tracking-wider text-[10px] bg-primary text-black hover:bg-primary/90"
                      >
                        {pushLoading ? "…" : "Enable"}
                      </Button>
                      <button
                        onClick={dismissReminderBanner}
                        className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground hover:text-white transition-colors"
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                )}

                {/* ── STACK MORE XP ── */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-primary" />
                    <span className="text-[10px] font-black uppercase tracking-[0.25em] text-primary">Stack More XP Today</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <Link href="/workouts">
                      <div className="group relative bg-card border border-primary/20 rounded-2xl p-4 cursor-pointer hover:border-primary/60 hover:shadow-[0_0_20px_rgba(0,255,0,0.1)] transition-all duration-300 overflow-hidden">
                        <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/5 transition-all duration-300 rounded-2xl" />
                        <div className="relative z-10 flex flex-col items-center text-center gap-2">
                          <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center group-hover:bg-primary/25 transition-colors">
                            <Target className="w-4.5 h-4.5 text-primary" style={{width: "1.125rem", height: "1.125rem"}} />
                          </div>
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-white">Log Workout</div>
                            <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">Earn XP</div>
                          </div>
                        </div>
                      </div>
                    </Link>
                    <Link href="/meals">
                      <div className="group relative bg-card border border-orange-500/20 rounded-2xl p-4 cursor-pointer hover:border-orange-500/60 hover:shadow-[0_0_20px_rgba(249,115,22,0.1)] transition-all duration-300 overflow-hidden">
                        <div className="absolute inset-0 bg-orange-500/0 group-hover:bg-orange-500/5 transition-all duration-300 rounded-2xl" />
                        <div className="relative z-10 flex flex-col items-center text-center gap-2">
                          <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center group-hover:bg-orange-500/25 transition-colors">
                            <Utensils className="w-4 h-4 text-orange-400" />
                          </div>
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-white">Log Fuel</div>
                            <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">Earn XP</div>
                          </div>
                        </div>
                      </div>
                    </Link>
                    <Link href="/challenges">
                      <div className="group relative bg-card border border-red-500/20 rounded-2xl p-4 cursor-pointer hover:border-red-500/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.1)] transition-all duration-300 overflow-hidden">
                        <div className="absolute inset-0 bg-red-500/0 group-hover:bg-red-500/5 transition-all duration-300 rounded-2xl" />
                        <div className="relative z-10 flex flex-col items-center text-center gap-2">
                          <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center group-hover:bg-red-500/25 transition-colors">
                            <Skull className="w-4 h-4 text-red-400" />
                          </div>
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-white">Boss Battles</div>
                            <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">+Bonus XP</div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* ── STREAK STAKES — tiered deadline always visible next to the action button ── */}
                {(stats?.streak ?? 0) > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {missionCountdown.hours < 6
                      ? <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      : <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    }
                    <span className={cn(
                      "text-xs font-black uppercase tracking-wider",
                      missionCountdown.hours < 6
                        ? "text-orange-400"
                        : "text-amber-400"
                    )}>
                      {stats?.streak}-day streak on the line
                    </span>
                    <span className={cn(
                      "text-xs font-bold tabular-nums",
                      missionCountdown.hours < 6
                        ? "text-orange-400"
                        : missionCountdown.hours < 12
                        ? "text-amber-400"
                        : "text-muted-foreground/70"
                    )}>
                      · {String(missionCountdown.hours).padStart(2, "0")}h {String(missionCountdown.minutes).padStart(2, "0")}m left
                    </span>
                  </div>
                )}
                <Button
                  size="lg"
                  onClick={handleAcceptMission}
                  disabled={completeMission.isPending}
                  className="w-full sm:w-auto h-14 px-8 text-base font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl"
                >
                  {completeMission.isPending ? "Executing..." : "Complete Mission →"}
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        !missionLoading && (
          <div className="bg-card border border-border p-8 rounded-3xl text-center">
            <p className="text-muted-foreground font-medium">No active mission for today. Stand by.</p>
          </div>
        )
      )}

      {/* ─────────────────────────────────────────
          STATS — revealed below the mission
          Dimmed until mission is complete
      ───────────────────────────────────────── */}
      <div className="space-y-4 transition-all duration-700">
        {!todayCompleted && !statsLoading && (
          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/50">
              Complete mission to earn XP &amp; boost alignment
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
        )}

        {statsLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <div className="grid grid-cols-3 gap-4">
              {[1,2,3].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
            </div>
          </div>
        ) : stats ? (
          <>
            {/* OPERATIVE IDENTITY */}
            <div className="bg-card border border-primary/30 p-5 rounded-2xl shadow-[0_0_30px_rgba(0,255,0,0.04)]">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold mb-1">Identity</div>
                  <div className="text-3xl font-black uppercase tracking-tight text-primary drop-shadow-[0_0_20px_rgba(0,255,0,0.4)]">
                    {stats.identityName}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Next</div>
                  <div className="text-sm font-bold text-white mt-0.5">{stats.nextIdentityName ?? "MAXIMUM"}</div>
                </div>
              </div>
              <Progress
                value={stats.identityProgress}
                className="h-2.5 bg-secondary"
                indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]"
              />
              <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mt-2">
                <span>{stats.identityProgress}% to promotion</span>
                {stats.nextIdentityName && <span>→ {stats.nextIdentityName}</span>}
              </div>
            </div>

            {/* STREAK CHAIN */}
            <StreakChain
              missions={missions ?? []}
              streak={stats.streak}
              todayCompleted={todayCompleted}
            />

            {/* STAT CARDS */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-card p-4 rounded-2xl border border-amber-500/20 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute inset-0 bg-amber-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="flex items-center gap-2 text-muted-foreground mb-2 relative z-10">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span className="text-xs uppercase font-bold tracking-wider">Discipline</span>
                </div>
                <div className="relative z-10">
                  <div className="text-2xl font-black text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.4)]">{stats.disciplineScore}</div>
                  <div className="text-[9px] text-amber-400/60 font-bold uppercase tracking-widest mt-1">Never Resets</div>
                </div>
              </div>

              <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Shield className="w-4 h-4 text-primary" />
                  <span className="text-xs uppercase font-bold tracking-wider">Rank</span>
                </div>
                <div>
                  <div className="text-xl font-black">{stats.rank}</div>
                  <div className="text-xs text-primary font-bold mt-1 uppercase">Lv.{stats.level}</div>
                </div>
              </div>

              <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between relative overflow-hidden">
                {isAnimatingXP && lastXpEarned > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="text-xl font-black text-primary drop-shadow-[0_0_20px_rgba(0,255,0,1)] animate-[float-up_2.5s_ease-out_forwards]">
                      +{lastXpEarned} XP
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-primary" /> XP
                  </span>
                  <span className={cn(
                    "text-xs font-bold text-primary transition-all duration-300",
                    isAnimatingXP && "drop-shadow-[0_0_10px_rgba(0,255,0,0.9)]"
                  )}>
                    {stats.xp}
                  </span>
                </div>
                <Progress
                  value={stats.xpProgress}
                  className="h-2 bg-secondary"
                  indicatorClassName={cn(
                    "bg-primary transition-all duration-1000 ease-out",
                    isAnimatingXP ? "shadow-[0_0_16px_rgba(0,255,0,0.9)]" : "shadow-[0_0_8px_rgba(0,255,0,0.5)]"
                  )}
                />
                <div className="text-right text-[9px] uppercase tracking-widest text-muted-foreground mt-1.5">
                  {stats.xpToNextLevel > 0
                    ? `${stats.xpToNextLevel} XP → ${(() => { const keys = [1,2,3,4,5,6,7,8,9,10,20,50]; const next = keys.find(k => k > stats.level); return next ? (LEVEL_NAMES[next] ?? `Lv.${next}`) : "Max"; })()}`
                    : "Max Rank"}
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* ALIGNMENT SCORES — v2 breakdown */}
        {alignment && (() => {
          const displayScore = (alignment as any).alignmentScore ?? alignment.futureAlignmentScore ?? 0;
          const confidence = (alignment as any).confidence as string | undefined;
          const trainingScore = (alignment as any).trainingScore as number | null | undefined;
          const nutritionScore = (alignment as any).nutritionScore as number | null | undefined;
          const recoveryScore  = (alignment as any).recoveryScore  as number | null | undefined;
          const trainingAvail  = (alignment as any).trainingAvailable  as boolean | undefined;
          const nutritionAvail = (alignment as any).nutritionAvailable as boolean | undefined;
          const recoveryAvail  = (alignment as any).recoveryAvailable  as boolean | undefined;
          const sm             = (alignment as any).supportingMetrics as Record<string, any> | undefined;

          const confColor =
            confidence === "HIGH_CONFIDENCE" ? "text-primary border-primary/40 bg-primary/10" :
            confidence === "PARTIAL_DATA"    ? "text-amber-400 border-amber-400/40 bg-amber-400/10" :
                                               "text-muted-foreground border-border bg-secondary";
          const confLabel =
            confidence === "HIGH_CONFIDENCE" ? "High Confidence" :
            confidence === "PARTIAL_DATA"    ? "Partial Data" : "Low Data";

          const scoreColor = displayScore >= 70 ? "text-primary" : displayScore >= 40 ? "text-amber-400" : "text-red-400";
          const barColor   = displayScore >= 70 ? "bg-primary shadow-[0_0_8px_rgba(0,255,0,0.4)]" : displayScore >= 40 ? "bg-amber-400" : "bg-red-400";

          return (
            <div className="space-y-3">
              {/* Main score card */}
              <div className="bg-card border border-primary/30 p-5 rounded-2xl shadow-[0_0_30px_rgba(0,255,0,0.04)] relative overflow-hidden">
                <div className="absolute top-0 right-0 opacity-5 pointer-events-none p-4">
                  <TrendingUp className="w-24 h-24 text-primary" />
                </div>
                <div className="flex items-start justify-between mb-1">
                  <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold">Performance Alignment</div>
                  {confidence && (
                    <span className={cn("text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border", confColor)}>
                      {confLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-end gap-3 mb-3">
                  <div className={cn("text-5xl font-black tabular-nums drop-shadow-[0_0_20px_rgba(0,255,0,0.3)]", scoreColor)}>
                    {displayScore}
                  </div>
                  <div className="text-muted-foreground text-sm font-bold pb-1">/ 100</div>
                </div>
                <Progress value={displayScore} className="h-2 bg-secondary" indicatorClassName={cn("transition-all", barColor)} />

                {/* Supporting metrics row */}
                {sm && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
                    {sm.proteinPct   != null && <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Protein {sm.proteinPct}%</span>}
                    {sm.hydrationPct != null && <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Hydration {sm.hydrationPct}%</span>}
                    {sm.workoutsThisWeek != null && <span className="text-[9px] text-muted-foreground uppercase tracking-wider">{sm.workoutsThisWeek} workout{sm.workoutsThisWeek !== 1 ? "s" : ""} this week</span>}
                    {sm.recoveryState && <span className="text-[9px] text-muted-foreground uppercase tracking-wider">{sm.recoveryState.replace("_", " ")}</span>}
                  </div>
                )}
              </div>

              {/* Pillar cards */}
              <div className="grid grid-cols-3 gap-2">
                <Link href="/workouts">
                  <div className="bg-card border border-card-border p-3 rounded-2xl hover:border-violet-400/30 transition-colors cursor-pointer">
                    <div className="flex items-center gap-1.5 mb-2">
                      <TrendingUp className="w-3 h-3 text-violet-400" />
                      <span className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground">Training</span>
                    </div>
                    {trainingAvail
                      ? <>
                          <div className="text-xl font-black text-violet-400 tabular-nums mb-2">{trainingScore}</div>
                          <Progress value={trainingScore ?? 0} className="h-1 bg-secondary" indicatorClassName="bg-violet-400" />
                        </>
                      : <div className="text-[9px] text-muted-foreground/60 uppercase tracking-wider leading-tight">Not Enough<br/>Data</div>}
                  </div>
                </Link>
                <Link href="/meals">
                  <div className="bg-card border border-card-border p-3 rounded-2xl hover:border-amber-500/30 transition-colors cursor-pointer">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Utensils className="w-3 h-3 text-amber-400" />
                      <span className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground">Nutrition</span>
                    </div>
                    {nutritionAvail
                      ? <>
                          <div className="text-xl font-black text-amber-400 tabular-nums mb-2">{nutritionScore}</div>
                          <Progress value={nutritionScore ?? 0} className="h-1 bg-secondary" indicatorClassName="bg-amber-400" />
                        </>
                      : <div className="text-[9px] text-muted-foreground/60 uppercase tracking-wider leading-tight">Log Meals<br/>to Score</div>}
                  </div>
                </Link>
                <Link href="/recovery">
                  <div className="bg-card border border-card-border p-3 rounded-2xl hover:border-blue-400/30 transition-colors cursor-pointer">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Heart className="w-3 h-3 text-blue-400" />
                      <span className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground">Recovery</span>
                    </div>
                    {recoveryAvail
                      ? <>
                          <div className="text-xl font-black text-blue-400 tabular-nums mb-2">{recoveryScore}</div>
                          <Progress value={recoveryScore ?? 0} className="h-1 bg-secondary" indicatorClassName="bg-blue-400" />
                        </>
                      : <div className="text-[9px] text-muted-foreground/60 uppercase tracking-wider leading-tight">Check In<br/>Today</div>}
                  </div>
                </Link>
              </div>
            </div>
          );
        })()}

        {/* SQUAD ACCOUNTABILITY */}
        {mySquad?.joined && mySquad.squad && (() => {
          const squad = mySquad.squad!;
          const c =
            squad.color === "red"    ? { text: "text-red-400",    border: "border-red-400/30",    bg: "bg-red-400/10",    bar: "bg-red-400"    } :
            squad.color === "amber"  ? { text: "text-amber-400",  border: "border-amber-400/30",  bg: "bg-amber-400/10",  bar: "bg-amber-400"  } :
            squad.color === "violet" ? { text: "text-violet-400", border: "border-violet-400/30", bg: "bg-violet-400/10", bar: "bg-violet-400" } :
                                       { text: "text-primary",    border: "border-primary/30",    bg: "bg-primary/10",    bar: "bg-primary"    };
          return (
            <Link href="/squad" className="block">
              <div className={cn("bg-card border p-5 rounded-2xl transition-all hover:scale-[1.005]", c.border)}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Users className={cn("w-4 h-4", c.text)} />
                    <span className={cn("text-xs font-black uppercase tracking-wider", c.text)}>{squad.name}</span>
                  </div>
                  <div className={cn("flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full border", c.text, c.border, c.bg)}>
                    <Flame className="w-3 h-3" />{squad.weeklyStreak}d streak
                  </div>
                </div>
                {mySquad.accountabilityMessage && (
                  <p className="text-sm text-muted-foreground mb-3 italic">{mySquad.accountabilityMessage}</p>
                )}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span>Squad completion today</span>
                    <span className={cn("font-bold", c.text)}>{squad.completedToday}/{squad.memberCount} ({squad.completionPct}%)</span>
                  </div>
                  <Progress value={squad.completionPct} className="h-2 bg-secondary" indicatorClassName={c.bar} />
                </div>
              </div>
            </Link>
          );
        })()}

        {/* PRO-LOCKED: Advanced Insights */}
        <AdvancedInsightsCard />
      </div>
    </div>
  );
}

function DailyLoginCalendar({
  loginDay,
  xpBonus,
  crateType,
  canClaim,
  onClaim,
  isPending,
}: {
  loginDay: number;
  xpBonus: number;
  crateType: string | null;
  canClaim: boolean;
  onClaim: () => void;
  isPending: boolean;
}) {
  const xpForDay = (day: number) => {
    const map: Record<number, number> = { 1: 50, 2: 75, 3: 100, 7: 150, 14: 200, 30: 300 };
    return map[day] ?? 50;
  };
  const crateForDay = (day: number) => {
    const map: Record<number, string> = { 7: "Supply", 14: "Tactical", 30: "Legendary" };
    return map[day] ?? null;
  };

  const claimedToday = !canClaim;

  // 2 days of history + today + 4 upcoming = 7-cell window
  const windowStart = Math.max(1, loginDay - 2);
  const days = Array.from({ length: 7 }, (_, i) => windowStart + i);

  // Next crate milestone
  const nextMilestone = [7, 14, 30].find(m => m > loginDay) ?? null;
  const daysToMilestone = nextMilestone ? nextMilestone - loginDay : null;

  // Countdown to midnight
  const midnight = new Date();
  midnight.setDate(midnight.getDate() + 1);
  midnight.setHours(0, 0, 0, 0);
  const msLeft = midnight.getTime() - Date.now();
  const hLeft = Math.floor(msLeft / 3600000);
  const mLeft = Math.floor((msLeft % 3600000) / 60000);

  const nextXp = xpForDay(loginDay + 1);
  const nextCrate = crateForDay(loginDay + 1);

  return (
    <div className="bg-card border border-amber-500/25 rounded-2xl overflow-hidden animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-black uppercase tracking-wider text-amber-400">Login Rewards</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Day {loginDay}
        </span>
      </div>

      {/* 7-day calendar strip */}
      <div className="px-3 pb-3">
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const isClaimed = day < loginDay || (day === loginDay && claimedToday);
            const isToday = day === loginDay;
            const isFuture = day > loginDay;
            const crate = crateForDay(day);

            return (
              <div
                key={day}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl py-2 px-0.5 transition-all",
                  isToday && !claimedToday && "bg-amber-500/15 border border-amber-500/40",
                  isToday && claimedToday && "bg-amber-500/10 border border-amber-500/15",
                  isFuture && "opacity-35",
                )}
              >
                <div className={cn(
                  "text-[8px] font-black uppercase tracking-widest",
                  isToday ? "text-amber-400" : isClaimed ? "text-amber-400/60" : "text-muted-foreground"
                )}>
                  D{day}
                </div>
                <div className={cn(
                  "w-7 h-7 rounded-lg flex items-center justify-center",
                  isClaimed ? "bg-amber-500/20" : isToday ? "bg-amber-500/25" : "bg-secondary"
                )}>
                  {isClaimed ? (
                    <CheckCircle2 className="w-4 h-4 text-amber-400" />
                  ) : crate ? (
                    <Gift className={cn("w-3.5 h-3.5", isToday ? "text-amber-400" : "text-muted-foreground/50")} />
                  ) : (
                    <Zap className={cn("w-3 h-3", isToday ? "text-amber-400" : "text-muted-foreground/50")} />
                  )}
                </div>
                <div className={cn(
                  "text-[7px] font-bold uppercase text-center leading-tight",
                  isToday ? "text-amber-400" : isClaimed ? "text-amber-400/50" : "text-muted-foreground/40"
                )}>
                  {crate ? crate : `+${xpForDay(day)}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action footer */}
      <div className="border-t border-amber-500/15 px-4 py-3">
        {canClaim ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-white uppercase tracking-wider">
                {crateType ? `${crateType} Ready` : `+${xpBonus} XP Ready`}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {daysToMilestone !== null && daysToMilestone > 0 && daysToMilestone <= 7
                  ? `${crateForDay(nextMilestone!)} Crate unlocks in ${daysToMilestone} day${daysToMilestone !== 1 ? "s" : ""}`
                  : "Consecutive login reward"
                }
              </div>
            </div>
            <Button
              size="sm"
              onClick={onClaim}
              disabled={isPending}
              className="shrink-0 bg-amber-500 text-black font-bold uppercase tracking-wider hover:bg-amber-400 transition-all text-xs h-9 px-5"
            >
              {isPending ? "..." : "Claim"}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-400/80 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Secured
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                Day {loginDay + 1}: +{nextXp} XP{nextCrate ? ` + ${nextCrate} Crate` : ""} in {hLeft}h {mLeft}m
              </div>
            </div>
            {daysToMilestone !== null && daysToMilestone > 0 && (
              <div className="text-right shrink-0">
                <div className="text-[9px] font-black text-amber-400/70 uppercase tracking-widest">
                  {daysToMilestone}d → {crateForDay(nextMilestone!)} Crate
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AdvancedInsightsCard() {
  const { openUpgrade } = useProStatus();

  const fakeInsights = [
    { label: "Training Consistency", value: 78, color: "bg-primary" },
    { label: "Nutrition Score", value: 64, color: "bg-blue-500" },
    { label: "Recovery Efficiency", value: 52, color: "bg-purple-500" },
    { label: "Stress Load Index", value: 83, color: "bg-amber-400" },
  ];

  function cn2(...classes: (string | undefined | null | false)[]) {
    return classes.filter(Boolean).join(" ");
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Advanced Insights</h2>
        <div className="flex items-center gap-1 bg-amber-400/10 border border-amber-400/25 rounded-md px-1.5 py-0.5">
          <Shield className="w-2.5 h-2.5 text-amber-400" />
          <span className="text-[8px] font-black text-amber-400 uppercase tracking-wider">Pro</span>
        </div>
      </div>

      <ProGate
        feature="Advanced Insights"
        description="Deep analytics on your training patterns, nutrition consistency, and recovery trends"
        className="rounded-3xl"
      >
        <div className="bg-card border border-border rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-wide text-white">Performance Breakdown</p>
            <span className="text-[10px] text-muted-foreground">Last 30 days</span>
          </div>
          {fakeInsights.map(({ label, value, color }) => (
            <div key={label} className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-xs text-muted-foreground font-bold">{label}</span>
                <span className="text-xs font-black text-white">{value}%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className={cn2("h-full rounded-full transition-all", color)} style={{ width: `${value}%` }} />
              </div>
            </div>
          ))}
          <div className="pt-2 border-t border-border grid grid-cols-3 gap-3 text-center">
            {[
              { label: "Weak Points", value: "2" },
              { label: "Trend", value: "↑ 12%" },
              { label: "Vs. Goal", value: "−8%" },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-base font-black text-white">{value}</p>
                <p className="text-[9px] text-muted-foreground uppercase tracking-wide">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </ProGate>
    </div>
  );
}
