import { useEffect, useState, useRef } from "react";
import { X, Zap, Shield, Utensils, Dumbbell, Droplets, Heart, Target, Sword, TrendingUp, Users, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useGetAlignment, useGetStats, useGetMySquad } from "@workspace/api-client-react";
import { useActionReward, type ActionType } from "@/hooks/use-action-reward";
import { cn } from "@/lib/utils";

const DISMISS_MS = 5500;

const ACTION_ICONS: Record<ActionType, React.FC<{ className?: string }>> = {
  meal: Utensils,
  workout: Dumbbell,
  water: Droplets,
  mobility: Heart,
  challenge: Sword,
  mission: Target,
};

const ACTION_COLORS: Record<ActionType, string> = {
  meal: "text-emerald-400",
  workout: "text-primary",
  water: "text-sky-400",
  mobility: "text-rose-400",
  challenge: "text-amber-400",
  mission: "text-primary",
};

export function ActionRewardSheet() {
  const { reward, clearReward } = useActionReward();
  const { data: alignment, isFetching: alignmentFetching } = useGetAlignment();
  const { data: stats } = useGetStats();
  const { data: mySquad } = useGetMySquad();
  const [progress, setProgress] = useState(100);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!reward) {
      setVisible(false);
      return;
    }

    setVisible(true);
    setProgress(100);
    const start = Date.now();

    intervalRef.current = setInterval(() => {
      const pct = Math.max(0, 100 - ((Date.now() - start) / DISMISS_MS) * 100);
      setProgress(pct);
    }, 40);

    timeoutRef.current = setTimeout(() => {
      setVisible(false);
      setTimeout(clearReward, 300);
    }, DISMISS_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [reward, clearReward]);

  if (!reward) return null;

  const ActionIcon = ACTION_ICONS[reward.actionType] ?? Zap;
  const iconColor = ACTION_COLORS[reward.actionType] ?? "text-primary";

  const newFutureAlignment = alignment?.futureAlignmentScore;
  const newAlignmentScore =
    reward.alignmentType === "nutrition"
      ? alignment?.nutritionScore
      : reward.alignmentType === "recovery"
        ? alignment?.recoveryScore
        : alignment?.futureAlignmentScore;

  const futureAlignmentDelta =
    newFutureAlignment != null ? newFutureAlignment - reward.prevFutureAlignment : null;
  const scoreDelta =
    newAlignmentScore != null ? newAlignmentScore - reward.prevAlignmentScore : null;

  const todayDone = stats?.todayCompleted ?? false;
  const alignmentLabel =
    reward.alignmentType === "nutrition"
      ? "Nutrition"
      : reward.alignmentType === "recovery"
        ? "Recovery"
        : "Alignment";

  return (
    <div
      className={cn(
        "fixed bottom-[76px] left-0 right-0 z-40 px-3 transition-all duration-300",
        visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none",
      )}
    >
      <div className="max-w-md mx-auto bg-[#0a0a0a] border border-primary/40 rounded-2xl shadow-[0_0_40px_rgba(0,200,50,0.15)] overflow-hidden">
        {/* Header row */}
        <div className="flex items-center justify-between px-4 pt-3.5 pb-0">
          <Link
            href="/evidence"
            onClick={() => { setVisible(false); setTimeout(clearReward, 300); }}
            className="flex items-center gap-2 hover:opacity-75 transition-opacity"
          >
            <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10 border border-primary/20")}>
              <ActionIcon className={cn("w-3.5 h-3.5", iconColor)} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">
              Promise Kept
            </span>
            <ChevronRight className="w-3 h-3 text-primary/50" />
          </Link>
          <button
            onClick={() => { setVisible(false); setTimeout(clearReward, 300); }}
            className="w-6 h-6 flex items-center justify-center rounded-md text-muted-foreground hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main content */}
        <div className="px-4 pt-2.5 pb-3 space-y-2.5">
          {/* XP earned */}
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[28px] font-black text-white leading-none">+{reward.xp}</span>
              <span className="text-base font-black text-primary leading-none">XP</span>
            </div>
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              {reward.action}
            </span>
          </div>

          {/* Promise kept label */}
          <div className="flex items-center gap-2 text-xs">
            <TrendingUp className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-muted-foreground">{reward.evidenceLabel}</span>
          </div>

          {/* Promise Kept + Streak Protected badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1">
              <Shield className="w-3 h-3" /> Promise Kept ✓
            </span>
            {stats && (stats.streak ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-orange-400 bg-orange-400/10 border border-orange-400/20 rounded-full px-2.5 py-1">
                🔥 Streak Protected — Day {stats.streak}
              </span>
            )}
          </div>

          {/* Alignment scores row */}
          <div className="grid grid-cols-2 gap-2">
            {/* Future Alignment */}
            <div className="bg-white/[0.03] border border-white/8 rounded-xl px-3 py-2">
              <div className="flex items-center gap-1 mb-0.5">
                <Shield className="w-3 h-3 text-primary" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Future</span>
              </div>
              {alignmentFetching ? (
                <span className="text-sm font-black text-muted-foreground">—</span>
              ) : newFutureAlignment != null ? (
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-black text-white">{newFutureAlignment}%</span>
                  {futureAlignmentDelta !== null && futureAlignmentDelta !== 0 && (
                    <span className={cn("text-[10px] font-bold", futureAlignmentDelta > 0 ? "text-primary" : "text-red-400")}>
                      {futureAlignmentDelta > 0 ? "+" : ""}{futureAlignmentDelta}%
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-sm font-black text-muted-foreground">—</span>
              )}
            </div>

            {/* Nutrition/Recovery Score */}
            {reward.alignmentType !== "general" && (
              <div className="bg-white/[0.03] border border-white/8 rounded-xl px-3 py-2">
                <div className="flex items-center gap-1 mb-0.5">
                  <ActionIcon className={cn("w-3 h-3", iconColor)} />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {alignmentLabel}
                  </span>
                </div>
                {alignmentFetching ? (
                  <span className="text-sm font-black text-muted-foreground">—</span>
                ) : newAlignmentScore != null ? (
                  <div className="flex items-baseline gap-1">
                    <span className="text-lg font-black text-white">{newAlignmentScore}%</span>
                    {scoreDelta !== null && scoreDelta !== 0 && (
                      <span className={cn("text-[10px] font-bold", scoreDelta > 0 ? "text-primary" : "text-red-400")}>
                        {scoreDelta > 0 ? "+" : ""}{scoreDelta}%
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-sm font-black text-muted-foreground">—</span>
                )}
              </div>
            )}

            {/* Mission status if general alignment */}
            {reward.alignmentType === "general" && (
              <div className="bg-white/[0.03] border border-white/8 rounded-xl px-3 py-2">
                <div className="flex items-center gap-1 mb-0.5">
                  <Target className="w-3 h-3 text-primary" />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Mission</span>
                </div>
                <span className={cn("text-lg font-black", todayDone ? "text-primary" : "text-muted-foreground")}>
                  {todayDone ? "Done ✓" : "Active"}
                </span>
              </div>
            )}
          </div>

          {/* Squad contribution — fires whenever user is in a squad */}
          {mySquad?.joined && mySquad.squad && (
            <div className="bg-white/[0.03] border border-white/8 rounded-xl px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Users className="w-3 h-3 text-primary shrink-0" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                  {(mySquad.squad as any).name ?? "Squad"} Progress
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-white">{(mySquad.squad as any).completionPct ?? 0}%</span>
                <span className="text-[10px] font-black text-primary">+1 ↑</span>
              </div>
            </div>
          )}
        </div>

        {/* Countdown progress bar */}
        <div className="h-[3px] bg-white/5">
          <div
            className="h-full bg-primary transition-none shadow-[0_0_8px_rgba(0,200,50,0.6)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
