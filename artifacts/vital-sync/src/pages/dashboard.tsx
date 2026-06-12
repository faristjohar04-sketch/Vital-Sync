import {
  useGetStats, useGetTodayMission, useCompleteMission,
  useGetDailyReward, useClaimDailyReward, useGetMissions, useGetAlignment, useGetMySquad,
  useActivateStreakFreeze,
  getGetStatsQueryKey, getGetTodayMissionQueryKey, getGetProfileQueryKey,
  getGetDailyRewardQueryKey, getGetMissionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, Target, Zap, ChevronRight, CheckCircle2, Award, Gift, Flame, AlertTriangle, Heart, Droplets, Users } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useRef } from "react";
import { StreakChain } from "@/components/streak-chain";
import { ProGate } from "@/components/pro-gate";
import { useProStatus } from "@/hooks/use-pro-status";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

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

function StreakAtRiskBanner({
  streak,
  onComplete,
  freezeAvailable,
  freezePending,
  onFreeze,
}: {
  streak: number;
  onComplete: () => void;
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
      {/* Pulsing danger edge */}
      <div className={cn(
        "absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl",
        isUrgent ? "bg-red-500 animate-pulse" : "bg-orange-500 animate-pulse"
      )} />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 pl-2">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
            isUrgent ? "bg-red-500/20 border border-red-500/40" : "bg-orange-500/20 border border-orange-500/40"
          )}>
            <Flame className={cn("w-5 h-5", isUrgent ? "text-red-400" : "text-orange-400")} />
          </div>
          <div className="space-y-0.5">
            <div className={cn(
              "text-sm font-black uppercase tracking-wider flex items-center gap-2",
              isUrgent ? "text-red-400" : "text-orange-400"
            )}>
              <AlertTriangle className="w-3.5 h-3.5" />
              {isUrgent ? "STREAK ENDANGERED" : "STREAK AT RISK"}
            </div>
            <div className="text-xs text-muted-foreground">
              Your <span className={cn("font-black", isUrgent ? "text-red-300" : "text-orange-300")}>{streak}-day streak</span> resets in{" "}
              <span className={cn("font-mono font-bold", isUrgent ? "text-red-300" : "text-orange-300")}>
                {pad(hours)}:{pad(minutes)}:{pad(seconds)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pl-12 sm:pl-0 shrink-0">
          {freezeAvailable && onFreeze && (
            <Button
              size="sm"
              variant="outline"
              onClick={onFreeze}
              disabled={freezePending}
              className="h-9 font-bold uppercase tracking-wider text-xs border-primary/40 text-primary hover:bg-primary/10 hover:border-primary/60 transition-all gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" />
              {freezePending ? "Activating…" : "Shield"}
            </Button>
          )}
          <Button
            size="sm"
            onClick={onComplete}
            className={cn(
              "h-9 font-bold uppercase tracking-wider text-xs shrink-0 transition-all",
              isUrgent
                ? "bg-red-500 text-white hover:bg-red-400 hover:shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                : "bg-orange-500 text-black hover:bg-orange-400 hover:shadow-[0_0_20px_rgba(249,115,22,0.4)]"
            )}
          >
            Complete Mission →
          </Button>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: mission, isLoading: missionLoading } = useGetTodayMission();
  const { data: missions } = useGetMissions();
  const { data: dailyReward } = useGetDailyReward();
  const { data: alignment } = useGetAlignment();
  const { data: mySquad } = useGetMySquad();
  const completeMission = useCompleteMission();
  const claimReward = useClaimDailyReward();
  const activateFreeze = useActivateStreakFreeze();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [promotionData, setPromotionData] = useState<{ identity: string } | null>(null);
  const [isAnimatingXP, setIsAnimatingXP] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const missionRef = useRef<HTMLDivElement>(null);

  const showStreakWarning =
    !statsLoading &&
    !missionLoading &&
    stats &&
    stats.streak > 0 &&
    !(stats.todayCompleted ?? mission?.completed ?? false);

  const handleStreakProtect = () => {
    missionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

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
    if (!mission || mission.completed) return;
    completeMission.mutate({ missionId: mission.id }, {
      onSuccess: (result) => {
        setLastXpEarned(result.xpEarned ?? 0);
        setIsAnimatingXP(true);
        setTimeout(() => setIsAnimatingXP(false), 2500);
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });

        if (result.promoted && result.newIdentity) {
          setPromotionData({ identity: result.newIdentity });
          setTimeout(() => setPromotionData(null), 4000);
        } else {
          toast({
            title: "Mission Accomplished!",
            description: `+${result.xpEarned} XP Earned. Discipline Score: ${result.newDisciplineScore}`,
            className: "border-primary bg-primary/10 text-primary",
          });
        }
      }
    });
  };

  const handleClaimReward = () => {
    claimReward.mutate(undefined, {
      onSuccess: (reward) => {
        queryClient.invalidateQueries({ queryKey: getGetDailyRewardQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        toast({
          title: reward.crateType ? `${reward.crateType} Acquired!` : "Daily Reward Claimed!",
          description: `+${reward.xpBonus} XP added to your profile.`,
          className: "border-primary bg-primary/10 text-primary",
        });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">

      {/* PROMOTION OVERLAY */}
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

      {/* STREAK AT RISK BANNER — top priority, shown before everything */}
      {showStreakWarning && (
        <StreakAtRiskBanner
          streak={stats!.streak}
          onComplete={handleStreakProtect}
          freezeAvailable={stats?.streakFreezeAvailable}
          freezePending={activateFreeze.isPending}
          onFreeze={handleStreakFreeze}
        />
      )}

      {/* STREAK SHIELD ACTIVE */}
      {stats?.streakFrozenToday && (
        <div className="bg-primary/5 border border-primary/30 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-top-4 duration-500">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <div className="text-sm font-black uppercase tracking-wider text-primary">Streak Shield Active</div>
            <div className="text-xs text-muted-foreground">
              Your <span className="font-bold text-primary">{stats.streak}-day streak</span> is protected today. Complete tomorrow's mission to continue.
            </div>
          </div>
        </div>
      )}

      {/* DAILY REWARD BANNER */}
      {dailyReward?.canClaim && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between gap-4 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Daily Reward Available — Day {dailyReward.loginDay}
              </div>
              <div className="text-xs text-muted-foreground">
                {dailyReward.crateType ? `${dailyReward.crateType} incoming` : `+${dailyReward.xpBonus} XP waiting`}
              </div>
            </div>
          </div>
          <Button
            size="sm"
            onClick={handleClaimReward}
            disabled={claimReward.isPending}
            className="shrink-0 bg-amber-500 text-black font-bold uppercase tracking-wider hover:bg-amber-400 transition-all text-xs h-9"
          >
            Claim +{dailyReward.xpBonus} XP
          </Button>
        </div>
      )}

      <header className="flex justify-between items-end pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white">Status Report</h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1">Ready for action</p>
        </div>
      </header>

      {statsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <div className="grid grid-cols-3 gap-4">
            {[1,2,3].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
        </div>
      ) : stats ? (
        <div className="space-y-4">
          {/* OPERATIVE IDENTITY — full width */}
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

          {/* STREAK CHAIN — full width, primary retention mechanic */}
          <StreakChain
            missions={missions ?? []}
            streak={stats.streak}
            todayCompleted={stats.todayCompleted ?? mission?.completed ?? false}
          />

          {/* STAT CARDS ROW — Discipline, Rank, XP */}
          <div className="grid grid-cols-3 gap-4">
            {/* Discipline Score */}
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

            {/* Level/Rank */}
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

            {/* XP */}
            <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between relative overflow-hidden">
              {/* Floating +XP burst on completion */}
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
                {stats.xpToNextLevel} to next level
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ALIGNMENT SCORES */}
      {!alignment && !statsLoading && (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
        </div>
      )}
      {alignment && (
        <div className="mt-6 space-y-3">
          {/* Future Alignment Score — headline number */}
          <div className="bg-card border border-primary/30 p-5 rounded-2xl shadow-[0_0_30px_rgba(0,255,0,0.04)] relative overflow-hidden">
            <div className="absolute top-0 right-0 opacity-5 pointer-events-none p-4">
              <Heart className="w-24 h-24 text-primary" />
            </div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold mb-2">Future Alignment Score</div>
            <div className="flex items-end gap-3 mb-3">
              <div className={cn(
                "text-5xl font-black tabular-nums drop-shadow-[0_0_20px_rgba(0,255,0,0.3)]",
                alignment.futureAlignmentScore >= 70 ? "text-primary" :
                alignment.futureAlignmentScore >= 40 ? "text-amber-400" : "text-red-400"
              )}>
                {alignment.futureAlignmentScore}
              </div>
              <div className="text-muted-foreground text-sm font-bold pb-1">/ 100</div>
              <div className={cn(
                "ml-auto text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border",
                alignment.futureAlignmentScore >= 70
                  ? "text-primary border-primary/40 bg-primary/10"
                  : alignment.futureAlignmentScore >= 40
                  ? "text-amber-400 border-amber-400/40 bg-amber-400/10"
                  : "text-red-400 border-red-400/40 bg-red-400/10"
              )}>
                {alignment.futureAlignmentScore >= 70 ? "On Track" : alignment.futureAlignmentScore >= 40 ? "Progressing" : "Needs Focus"}
              </div>
            </div>
            <Progress
              value={alignment.futureAlignmentScore}
              className="h-2 bg-secondary"
              indicatorClassName={cn(
                "transition-all",
                alignment.futureAlignmentScore >= 70 ? "bg-primary shadow-[0_0_8px_rgba(0,255,0,0.4)]" :
                alignment.futureAlignmentScore >= 40 ? "bg-amber-400" : "bg-red-400"
              )}
            />
          </div>

          {/* Nutrition + Recovery sub-scores */}
          <div className="grid grid-cols-2 gap-3">
            <Link href="/meals">
              <div className="bg-card border border-card-border p-4 rounded-2xl hover:border-amber-500/30 transition-colors cursor-pointer">
                <div className="flex items-center gap-2 mb-2">
                  <Droplets className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Nutrition</span>
                </div>
                <div className="text-2xl font-black text-amber-400 tabular-nums mb-2">{alignment.nutritionScore}</div>
                <Progress value={alignment.nutritionScore} className="h-1.5 bg-secondary" indicatorClassName="bg-amber-400" />
                <div className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1.5">Protein · Water · Meals</div>
              </div>
            </Link>
            <Link href="/recovery">
              <div className="bg-card border border-card-border p-4 rounded-2xl hover:border-blue-400/30 transition-colors cursor-pointer">
                <div className="flex items-center gap-2 mb-2">
                  <Heart className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Recovery</span>
                </div>
                <div className="text-2xl font-black text-blue-400 tabular-nums mb-2">{alignment.recoveryScore}</div>
                <Progress value={alignment.recoveryScore} className="h-1.5 bg-secondary" indicatorClassName="bg-blue-400" />
                <div className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1.5">Sleep · Mobility · Water</div>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* SQUAD ACCOUNTABILITY BLOCK */}
      {mySquad?.joined && mySquad.squad && (() => {
        const squad = mySquad.squad!;
        const c =
          squad.color === "red"    ? { text: "text-red-400",    border: "border-red-400/30",    bg: "bg-red-400/10",    bar: "bg-red-400"    } :
          squad.color === "amber"  ? { text: "text-amber-400",  border: "border-amber-400/30",  bg: "bg-amber-400/10",  bar: "bg-amber-400"  } :
          squad.color === "violet" ? { text: "text-violet-400", border: "border-violet-400/30", bg: "bg-violet-400/10", bar: "bg-violet-400" } :
                                     { text: "text-primary",    border: "border-primary/30",    bg: "bg-primary/10",    bar: "bg-primary"    };
        return (
          <Link href="/squad" className="block mt-8">
            <div className={cn("bg-card border p-5 rounded-2xl transition-all hover:scale-[1.005]", c.border)}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Users className={cn("w-4 h-4", c.text)} />
                  <span className={cn("text-[10px] uppercase tracking-widest font-black", c.text)}>{squad.name}</span>
                </div>
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-orange-400 font-bold">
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

      {/* TODAY'S MISSION */}
      <div className="mt-8" ref={missionRef}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" /> Today's Primary Mission
          </h2>
          <Link href="/missions" className="text-xs uppercase font-bold text-muted-foreground hover:text-primary transition-colors flex items-center">
            View All <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {missionLoading ? (
          <Skeleton className="h-48 rounded-3xl" />
        ) : mission ? (
          <div className={cn(
            "bg-card border p-6 md:p-8 rounded-3xl relative overflow-hidden shadow-[0_0_30px_rgba(0,255,0,0.05)] transition-all duration-500",
            showStreakWarning ? "border-orange-500/40" : "border-primary/30"
          )}>
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Shield className="w-32 h-32 text-primary" />
            </div>
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center px-3 py-1 rounded-full border border-primary/50 bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-4">
                {mission.category} • +{mission.xpReward} XP
              </div>
              <h3 className="text-2xl md:text-3xl font-black uppercase leading-tight mb-2">{mission.title}</h3>

              {/* Inline briefing — the operative's orders. No modal needed. */}
              <div className="border-l-2 border-primary/40 pl-4 mb-6">
                <div className="text-[10px] uppercase tracking-[0.3em] text-primary/70 font-bold mb-1">Vital Sync Command</div>
                <p className="text-muted-foreground text-sm leading-relaxed italic">
                  {(mission as any).briefing || mission.description}
                </p>
              </div>

              {mission.completed ? (
                <div className="space-y-4">
                  <div className="inline-flex items-center px-6 py-3 rounded-xl bg-primary/20 text-primary border border-primary/50 font-bold uppercase tracking-wider">
                    <CheckCircle2 className="w-5 h-5 mr-2" /> Mission Accomplished
                  </div>
                  {/* Post-completion nudge */}
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Link href="/workouts">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors cursor-pointer">
                        + Log Workout
                      </span>
                    </Link>
                    <Link href="/meals">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors cursor-pointer">
                        + Log Meal
                      </span>
                    </Link>
                    <Link href="/challenges">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors cursor-pointer">
                        Boss Battles →
                      </span>
                    </Link>
                  </div>
                </div>
              ) : (
                <Button
                  size="lg"
                  onClick={handleAcceptMission}
                  disabled={completeMission.isPending}
                  className="w-full sm:w-auto h-14 px-8 text-base font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl"
                >
                  {completeMission.isPending ? "Executing..." : "Complete Mission →"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-card border border-border p-8 rounded-3xl text-center">
            <p className="text-muted-foreground font-medium">No active mission for today. Stand by.</p>
          </div>
        )}

        {/* Pro-locked: Advanced Insights */}
        <AdvancedInsightsCard />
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

  return (
    <div className="mt-4">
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
                <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${value}%` }} />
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
