import { useState } from "react";
import { useActionReward } from "@/hooks/use-action-reward";
import {
  useGetRecovery, useUpdateRecovery, useCompleteMobilityMission,
  useGetWaterStatus, useGetAlignment,
  getGetRecoveryQueryKey, getGetAlignmentQueryKey, getGetStatsQueryKey, getGetProfileQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Moon, Sun, Zap, Activity, CheckCircle2, Heart, Droplets, TrendingUp, Battery, Wind } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

const MORNING_FEELS = [
  { value: "fresh",    label: "Fresh",    emoji: "⚡", color: "text-primary border-primary/50 bg-primary/10 hover:bg-primary/20" },
  { value: "good",     label: "Good",     emoji: "💪", color: "text-blue-400 border-blue-400/50 bg-blue-400/10 hover:bg-blue-400/20" },
  { value: "average",  label: "Average",  emoji: "😐", color: "text-amber-400 border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20" },
  { value: "exhausted",label: "Exhausted",emoji: "😴", color: "text-red-400 border-red-400/50 bg-red-400/10 hover:bg-red-400/20" },
] as const;

const ENERGY_OPTIONS  = ["low", "normal", "high"] as const;
const SORENESS_OPTIONS = ["low", "moderate", "high"] as const;
const STRESS_OPTIONS   = ["low", "moderate", "high"] as const;

const SLEEP_QUICK = [5, 6, 7, 8, 9];

type TriOption = "low" | "normal" | "moderate" | "high";

function TriPicker({
  label, icon, value, options, onChange, disabled, goodSide,
}: {
  label: string;
  icon: React.ReactNode;
  value: string | null | undefined;
  options: readonly string[];
  onChange: (v: string) => void;
  disabled?: boolean;
  goodSide: "left" | "right"; // which end is "good"
}) {
  const colors: Record<string, string> = {
    low:      "text-primary border-primary/50 bg-primary/10",
    normal:   "text-blue-400 border-blue-400/50 bg-blue-400/10",
    moderate: "text-amber-400 border-amber-400/50 bg-amber-400/10",
    high:     "text-red-400 border-red-400/50 bg-red-400/10",
  };
  // For stress/soreness (goodSide="left"): low=green, moderate=amber, high=red
  // For energy (goodSide="right"): low=red, normal=blue, high=green
  const energyColors: Record<string, string> = {
    low:    "text-red-400 border-red-400/50 bg-red-400/10",
    normal: "text-blue-400 border-blue-400/50 bg-blue-400/10",
    high:   "text-primary border-primary/50 bg-primary/10",
  };
  const getColor = (opt: string) => goodSide === "right" ? (energyColors[opt] ?? colors[opt]) : colors[opt];

  return (
    <div className="bg-card border border-card-border p-5 rounded-2xl space-y-3">
      <div className="flex items-center gap-2">
        {icon}
        <div className="text-sm font-black uppercase tracking-wider text-white">{label}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map(opt => {
          const sel = value === opt;
          return (
            <button
              key={opt}
              disabled={disabled}
              onClick={() => onChange(opt)}
              className={cn(
                "py-3 rounded-xl border-2 font-bold uppercase tracking-wider text-xs transition-all duration-200",
                sel ? getColor(opt) : "border-border text-muted-foreground hover:border-border/80 bg-background/60"
              )}
            >
              {opt}
              {sel && <CheckCircle2 className="w-3 h-3 mx-auto mt-1 opacity-70" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ScoreRing({ score, label, color }: { score: number; label: string; color: string }) {
  const circumference = 2 * Math.PI * 36;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
          <circle
            cx="40" cy="40" r="36" fill="none" strokeWidth="6"
            stroke="currentColor" className={color}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 1s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn("text-2xl font-black tabular-nums", color)}>{score}</span>
        </div>
      </div>
      <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{label}</span>
    </div>
  );
}

export function RecoveryPage() {
  const { data: recovery, isLoading } = useGetRecovery();
  const { data: water } = useGetWaterStatus();
  const { data: alignment } = useGetAlignment();
  const updateRecovery = useUpdateRecovery();
  const completeMobility = useCompleteMobilityMission();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { captureAndShow } = useActionReward();

  const [sleepInput, setSleepInput] = useState("");
  const [savingSleep, setSavingSleep] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetRecoveryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
  };

  const handleField = (field: string, value: string) => {
    updateRecovery.mutate({ data: { [field]: value } as any }, {
      onSuccess: () => {
        invalidate();
        void trackAnalyticsEvent("recovery_checkin_completed", { completedFields: 1 });
      },
    });
  };

  const handleMorningFeel = (feel: string) => {
    if (recovery?.morningFeel === feel) return;
    handleField("morningFeel", feel);
  };

  const handleSleepSave = (hours: number) => {
    setSavingSleep(true);
    updateRecovery.mutate({ data: { sleepHours: hours } }, {
      onSuccess: () => {
        invalidate();
        void trackAnalyticsEvent("recovery_checkin_completed", { completedFields: 1 });
        setSleepInput("");
        setSavingSleep(false);
        toast({
          title: "Sleep Logged",
          description: `${hours}h recorded. Recovery score updated.`,
          className: "border-primary bg-primary/10 text-primary",
        });
      },
      onError: () => setSavingSleep(false),
    });
  };

  const handleMobility = () => {
    completeMobility.mutate(undefined, {
      onSuccess: () => {
        captureAndShow({ action: "Mobility Complete", actionType: "mobility", xp: 30, evidenceLabel: "Recovery Evidence Added to Vault", alignmentType: "recovery" });
        invalidate();
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 pb-24">
        <Skeleton className="h-12 w-64 rounded-xl mt-4" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  // v2 scores from alignment
  const alignmentScore  = (alignment as any)?.alignmentScore  ?? alignment?.futureAlignmentScore ?? 0;
  const nutritionScore  = (alignment as any)?.nutritionScore  ?? alignment?.nutritionScore       ?? 0;
  const recoveryScoreV2 = (alignment as any)?.recoveryScore;
  const recoveryScore   = recoveryScoreV2 ?? recovery?.recoveryScore ?? 0;

  const recoveryState   = (recovery as any)?.recoveryState as string | null | undefined;
  const stateColor =
    recoveryState === "READY"        ? "text-primary border-primary/40 bg-primary/10" :
    recoveryState === "NORMAL"       ? "text-blue-400 border-blue-400/40 bg-blue-400/10" :
    recoveryState === "RECOVER"      ? "text-amber-400 border-amber-400/40 bg-amber-400/10" :
    recoveryState === "LOW_READINESS"? "text-red-400 border-red-400/40 bg-red-400/10" : null;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">
      <header className="flex justify-between items-end mb-2 pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Heart className="w-8 h-8 text-primary" /> Recovery
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Daily restoration protocol</p>
        </div>
        {recoveryState && stateColor && (
          <span className={cn("text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border", stateColor)}>
            {recoveryState.replace("_", " ")}
          </span>
        )}
      </header>

      {/* ALIGNMENT SCORES */}
      <div className="bg-card border border-primary/30 p-6 rounded-2xl shadow-[0_0_30px_rgba(0,255,0,0.04)]">
        <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold mb-4">Today's Alignment</div>
        <div className="flex items-center justify-around">
          <ScoreRing score={alignmentScore} label="Alignment" color="text-primary" />
          <div className="w-px h-20 bg-border" />
          <ScoreRing score={nutritionScore ?? 0} label="Nutrition" color="text-amber-400" />
          <div className="w-px h-20 bg-border" />
          <ScoreRing score={recoveryScore} label="Recovery" color="text-blue-400" />
        </div>
      </div>

      {/* MORNING CHECK-IN */}
      <div className="bg-card border border-card-border p-6 rounded-2xl space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sun className="w-4 h-4 text-amber-400" />
            <div className="text-sm font-black uppercase tracking-wider text-white">Morning Feel</div>
          </div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest">Overall feeling today</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {MORNING_FEELS.map(({ value, label, emoji, color }) => {
            const isSelected = recovery?.morningFeel === value;
            return (
              <button
                key={value}
                onClick={() => handleMorningFeel(value)}
                disabled={updateRecovery.isPending}
                className={cn(
                  "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 font-bold uppercase tracking-wider text-xs",
                  isSelected
                    ? cn(color, "border-2 scale-[1.02] shadow-lg")
                    : "border-border text-muted-foreground hover:border-border/80 bg-background/60"
                )}
              >
                <span className="text-2xl">{emoji}</span>
                <span>{label}</span>
                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 opacity-70" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* SLEEP TRACKING */}
      <div className="bg-card border border-card-border p-6 rounded-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-blue-400" />
            <div className="text-sm font-black uppercase tracking-wider text-white">Sleep</div>
          </div>
          {recovery?.sleepHours != null && (
            <div className="flex items-center gap-2 text-blue-400 font-black text-xl tabular-nums">
              {recovery.sleepHours}h
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-normal">logged</div>
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground uppercase tracking-widest">Hours slept last night</p>
        <div className="flex gap-2 flex-wrap">
          {SLEEP_QUICK.map(h => (
            <button
              key={h}
              onClick={() => handleSleepSave(h)}
              disabled={savingSleep}
              className={cn(
                "w-12 h-12 rounded-xl border-2 font-black text-sm transition-all",
                recovery?.sleepHours === h
                  ? "border-blue-400 bg-blue-400/20 text-blue-300"
                  : "border-border text-muted-foreground hover:border-blue-400/50 hover:text-blue-300 bg-background/60"
              )}
            >
              {h}h
            </button>
          ))}
          <div className="flex gap-2 flex-1 min-w-0">
            <input
              type="number" min="1" max="12" step="0.5"
              value={sleepInput}
              onChange={e => setSleepInput(e.target.value)}
              placeholder="Custom"
              className="flex-1 min-w-0 h-12 px-3 rounded-xl border-2 border-border bg-background text-white text-sm font-bold focus:outline-none focus:border-blue-400/50 placeholder:text-muted-foreground/50"
            />
            {sleepInput && (
              <Button
                onClick={() => handleSleepSave(parseFloat(sleepInput))}
                disabled={savingSleep}
                className="h-12 px-4 bg-blue-500 text-white font-bold uppercase tracking-wider hover:bg-blue-400 transition-all"
              >
                Log
              </Button>
            )}
          </div>
        </div>
        {recovery?.sleepHours != null && (
          <div>
            <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">
              <span>Sleep Score</span>
              <span>{Math.min(100, Math.round((recovery.sleepHours / 8) * 100))}%</span>
            </div>
            <Progress
              value={Math.min(100, (recovery.sleepHours / 8) * 100)}
              className="h-2 bg-secondary"
              indicatorClassName="bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.5)]"
            />
          </div>
        )}
      </div>

      {/* ENERGY */}
      <TriPicker
        label="Energy"
        icon={<Battery className="w-4 h-4 text-primary" />}
        value={(recovery as any)?.energy}
        options={ENERGY_OPTIONS}
        onChange={v => handleField("energy", v)}
        disabled={updateRecovery.isPending}
        goodSide="right"
      />

      {/* SORENESS */}
      <TriPicker
        label="Muscle Soreness"
        icon={<Activity className="w-4 h-4 text-amber-400" />}
        value={(recovery as any)?.soreness}
        options={SORENESS_OPTIONS}
        onChange={v => handleField("soreness", v)}
        disabled={updateRecovery.isPending}
        goodSide="left"
      />

      {/* STRESS */}
      <TriPicker
        label="Stress"
        icon={<Wind className="w-4 h-4 text-violet-400" />}
        value={(recovery as any)?.stress}
        options={STRESS_OPTIONS}
        onChange={v => handleField("stress", v)}
        disabled={updateRecovery.isPending}
        goodSide="left"
      />

      {/* HYDRATION (read-only) */}
      <div className="bg-card border border-card-border p-5 rounded-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-blue-400" />
            <div className="text-sm font-black uppercase tracking-wider text-white">Hydration</div>
          </div>
          <div className="text-right">
            <span className="text-blue-400 font-black tabular-nums">{water?.totalOz ?? 0}</span>
            <span className="text-muted-foreground text-xs"> / {water?.goalOz ?? 64} oz</span>
          </div>
        </div>
        <Progress value={water?.percentage ?? 0} className="h-2 bg-secondary" indicatorClassName="bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.4)]" />
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-2">Log water on the Fuel page</p>
      </div>

      {/* MOBILITY MISSION */}
      <div className={cn(
        "border p-6 rounded-2xl transition-all",
        recovery?.mobilityCompleted
          ? "bg-primary/10 border-primary/40 shadow-[0_0_20px_rgba(0,255,0,0.06)]"
          : "bg-card border-card-border"
      )}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-4 h-4 text-primary" />
              <div className="text-sm font-black uppercase tracking-wider text-white">Mobility Mission</div>
              <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full font-bold border border-primary/30">+30 XP</span>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed mb-1">
              10 minutes of stretching, mobility work, or light walking.
            </p>
            <p className="text-xs text-muted-foreground/70 italic">
              Operative, your body is your primary weapon. Maintain it.
            </p>
          </div>
        </div>
        <div className="mt-4">
          {recovery?.mobilityCompleted ? (
            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary/20 text-primary border border-primary/50 font-bold uppercase tracking-wider text-sm">
              <CheckCircle2 className="w-4 h-4" /> Mission Accomplished
            </div>
          ) : (
            <Button
              onClick={handleMobility}
              disabled={completeMobility.isPending}
              className="h-12 px-8 bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.3)] transition-all"
            >
              {completeMobility.isPending ? "Executing..." : <><Zap className="w-4 h-4 mr-2" />Complete Mobility Mission</>}
            </Button>
          )}
        </div>
      </div>

      {/* RECOVERY SCORE BREAKDOWN */}
      <div className="bg-card border border-card-border p-5 rounded-2xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold">Recovery Score Breakdown</div>
          <div className="text-[9px] text-muted-foreground/60 uppercase tracking-wider">Weight %</div>
        </div>
        <div className="space-y-2.5">
          {[
            { label: "Sleep",      value: recovery?.sleepHours != null ? Math.min(100, Math.round((recovery.sleepHours / 8) * 100)) : null, weight: 30, color: "bg-blue-400" },
            { label: "Energy",     value: (recovery as any)?.energy ? ({ low: 25, normal: 65, high: 100 } as Record<string, number>)[(recovery as any).energy] ?? null : null, weight: 20, color: "bg-primary" },
            { label: "Soreness",   value: (recovery as any)?.soreness ? ({ low: 100, moderate: 55, high: 15 } as Record<string, number>)[(recovery as any).soreness] ?? null : null, weight: 15, color: "bg-amber-400" },
            { label: "Stress",     value: (recovery as any)?.stress ? ({ low: 100, moderate: 55, high: 15 } as Record<string, number>)[(recovery as any).stress] ?? null : null, weight: 15, color: "bg-violet-400" },
            { label: "Morning Feel",value: recovery?.morningFeel ? ({ fresh: 100, good: 75, average: 45, exhausted: 15 } as Record<string, number>)[recovery.morningFeel ?? ""] ?? null : null, weight: 10, color: "bg-emerald-400" },
            { label: "Mobility",   value: recovery?.mobilityCompleted ? 100 : null, weight: 10, color: "bg-cyan-400" },
          ].map(({ label, value, weight, color }) => (
            <div key={label}>
              <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                <span>{label}</span>
                {value != null
                  ? <span className="text-white font-bold">{value}</span>
                  : <span className="text-muted-foreground/50 italic">Not logged</span>}
              </div>
              <Progress
                value={value ?? 0}
                className="h-1.5 bg-secondary"
                indicatorClassName={cn(color, value == null && "opacity-20")}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
