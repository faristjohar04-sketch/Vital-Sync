import { useState } from "react";
import {
  useGetWorkouts, useCreateWorkout,
  useGetStats, useGetAlignment, useGetEvidence,
  getGetWorkoutsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey,
  getGetAlignmentQueryKey, getGetEvidenceQueryKey,
  normalizeAnalyticsCategory, trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dumbbell, Plus, Zap, Clock, Flame, Shield, Target,
  TrendingUp, ChevronRight, X,
} from "lucide-react";
import { formatDistanceToNow, isToday, isWithinInterval, subDays } from "date-fns";
import { useActionReward } from "@/hooks/use-action-reward";
import { cn } from "@/lib/utils";

const WEEKLY_GOAL = 5;
const XP_PER_WORKOUT = 50;

const TYPE_COLORS: Record<string, string> = {
  Strength: "text-amber-400",
  Cardio: "text-sky-400",
  HIIT: "text-rose-400",
  Mobility: "text-emerald-400",
  Sport: "text-violet-400",
};

const QUICK_WORKOUT_PRESETS = [
  { emoji: "💪", name: "Push Day",   type: "Strength", duration: 45 },
  { emoji: "🏋️", name: "Pull Day",   type: "Strength", duration: 45 },
  { emoji: "🦵", name: "Leg Day",    type: "Strength", duration: 60 },
  { emoji: "🏃", name: "Run",        type: "Cardio",   duration: 30 },
  { emoji: "⚡", name: "HIIT",       type: "HIIT",     duration: 25 },
  { emoji: "🧘", name: "Mobility",   type: "Mobility", duration: 30 },
  { emoji: "🚴", name: "Bike",       type: "Cardio",   duration: 45 },
  { emoji: "🏅", name: "Full Body",  type: "Strength", duration: 50 },
] as const;

export function WorkoutsPage() {
  const { data: workouts, isLoading } = useGetWorkouts();
  const { data: stats } = useGetStats();
  const { data: alignment } = useGetAlignment();
  const { data: evidence } = useGetEvidence();
  const createWorkout = useCreateWorkout();
  const queryClient = useQueryClient();
  const { captureAndShow } = useActionReward();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", duration: "", type: "", notes: "" });
  const [quickLoggingName, setQuickLoggingName] = useState<string | null>(null);

  const allWorkouts = workouts ?? [];
  const todayWorkouts = allWorkouts.filter((w) => isToday(new Date(w.loggedAt)));
  const weeklyWorkouts = allWorkouts.filter((w) =>
    isWithinInterval(new Date(w.loggedAt), { start: subDays(new Date(), 7), end: new Date() }),
  );
  const hasDoneToday = todayWorkouts.length > 0;
  const weeklyCount = weeklyWorkouts.length;
  const weeklyPct = Math.min(100, Math.round((weeklyCount / WEEKLY_GOAL) * 100));
  const streak = stats?.streak ?? 0;
  const futureAlignment = alignment?.futureAlignmentScore ?? 0;
  const lifetimeWorkouts = evidence?.lifetime?.workoutsLogged ?? 0;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetWorkoutsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetEvidenceQueryKey() });
  };

  const handleQuickLog = (preset: typeof QUICK_WORKOUT_PRESETS[number]) => {
    if (quickLoggingName) return;
    setQuickLoggingName(preset.name);
    createWorkout.mutate(
      { data: { name: preset.name, duration: preset.duration, type: preset.type, notes: "" } },
      {
        onSuccess: () => {
          setQuickLoggingName(null);
          captureAndShow({
            action: "Workout Logged",
            actionType: "workout",
            xp: XP_PER_WORKOUT,
            evidenceLabel: "Training Evidence Added to Vault",
            alignmentType: "general",
          });
          void trackAnalyticsEvent("training_logged", {
            type: normalizeAnalyticsCategory(preset.type),
            durationBucket: preset.duration >= 45 ? "45_plus" : "under_45",
          });
          invalidateAll();
        },
        onError: () => setQuickLoggingName(null),
      },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createWorkout.mutate(
      {
        data: {
          name: formData.name,
          duration: Number(formData.duration) || 0,
          type: formData.type,
          notes: formData.notes,
        },
      },
      {
        onSuccess: () => {
          setIsFormOpen(false);
          setFormData({ name: "", duration: "", type: "", notes: "" });
          captureAndShow({
            action: "Workout Logged",
            actionType: "workout",
            xp: XP_PER_WORKOUT,
            evidenceLabel: "Training Evidence Added to Vault",
            alignmentType: "general",
          });
          void trackAnalyticsEvent("training_logged", {
            type: normalizeAnalyticsCategory(formData.type || "other"),
            durationBucket: Number(formData.duration) >= 45 ? "45_plus" : "under_45",
          });
          invalidateAll();
        },
      },
    );
  };

  return (
    <div className="p-5 max-w-lg mx-auto space-y-5 animate-in fade-in duration-500 pb-28 pt-5">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <header>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] mb-2">TRAINING PROTOCOL</p>
            <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-none">
              Training Log
            </h1>
            <p className="text-[10px] text-primary uppercase tracking-[0.3em] font-black mt-3">
              FUTURE YOU IS WATCHING
            </p>
          </div>
          {!isFormOpen && (
            <Button
              onClick={() => setIsFormOpen(true)}
              className="bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.35)] transition-all shrink-0 h-11 px-5"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Log Session
            </Button>
          )}
        </div>

        {/* Stats strip */}
        <div className="flex items-center gap-2.5 mt-4">
          <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-3 py-2">
            <Flame className="w-3.5 h-3.5 text-primary" />
            <span className="text-sm font-black text-white">{streak}</span>
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Day Streak</span>
          </div>
          <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-3 py-2">
            <Shield className="w-3.5 h-3.5 text-primary" />
            <span className="text-sm font-black text-white">{futureAlignment}%</span>
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Future Align</span>
          </div>
          <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-3 py-2 ml-auto">
            <TrendingUp className="w-3.5 h-3.5 text-primary" />
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">+3% per session</span>
          </div>
        </div>
      </header>

      {/* ── Quick Log Presets ──────────────────────────────────────── */}
      {!isFormOpen && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/60">
              Quick Log — 1 tap
            </span>
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 hover:text-primary transition-colors flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Custom
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_WORKOUT_PRESETS.map((preset) => {
              const isLogging = quickLoggingName === preset.name;
              const typeColor = TYPE_COLORS[preset.type] ?? "text-muted-foreground";
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleQuickLog(preset)}
                  disabled={!!quickLoggingName}
                  className={cn(
                    "flex flex-col items-start gap-1.5 p-3 rounded-2xl border text-left transition-all duration-200",
                    isLogging
                      ? "border-primary/60 bg-primary/10 scale-[0.97]"
                      : "border-card-border bg-card hover:border-primary/40 hover:bg-primary/5 active:scale-[0.96]",
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-lg leading-none">{preset.emoji}</span>
                    {isLogging && <Zap className="w-2.5 h-2.5 text-primary animate-pulse" />}
                  </div>
                  <div className="text-[10px] font-black uppercase tracking-tight text-white leading-tight">{preset.name}</div>
                  <div className={cn("text-[8px] font-bold uppercase tracking-wider", typeColor)}>
                    {preset.duration}m
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Log form ───────────────────────────────────────────────── */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-card border border-primary/40 p-5 rounded-2xl shadow-[0_0_24px_rgba(0,255,0,0.07)] space-y-4 animate-in slide-in-from-top-3 duration-200"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-black uppercase tracking-widest text-primary">Log Training Session</span>
            <button type="button" onClick={() => setIsFormOpen(false)} className="text-muted-foreground hover:text-white p-1 rounded-lg transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label className="uppercase text-[10px] font-bold tracking-wider text-muted-foreground">Session Name</Label>
              <Input required value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Upper Body Power" className="bg-background border-border" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="uppercase text-[10px] font-bold tracking-wider text-muted-foreground">Type</Label>
                <Select value={formData.type} onValueChange={(val) => setFormData((p) => ({ ...p, type: val }))} required>
                  <SelectTrigger className="bg-background border-border">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Strength">Strength</SelectItem>
                    <SelectItem value="Cardio">Cardio</SelectItem>
                    <SelectItem value="HIIT">HIIT</SelectItem>
                    <SelectItem value="Mobility">Mobility</SelectItem>
                    <SelectItem value="Sport">Sport</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="uppercase text-[10px] font-bold tracking-wider text-muted-foreground">Minutes</Label>
                <Input type="number" required value={formData.duration} onChange={(e) => setFormData((p) => ({ ...p, duration: e.target.value }))} placeholder="45" className="bg-background border-border" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-[10px] font-bold tracking-wider text-muted-foreground">Notes (optional)</Label>
              <Input value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} placeholder="e.g. New PR on squats" className="bg-background border-border" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} className="flex-1 uppercase font-bold tracking-wider text-xs h-12">Cancel</Button>
            <Button type="submit" disabled={createWorkout.isPending} className="flex-1 bg-primary text-black uppercase font-bold tracking-wider text-xs hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.3)] h-12">
              {createWorkout.isPending ? "Logging..." : `Complete +${XP_PER_WORKOUT} XP`}
            </Button>
          </div>
        </form>
      )}

      {/* ── Weekly Progress ────────────────────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Weekly Training Progress</span>
          <span className={cn("text-xs font-black", weeklyCount >= WEEKLY_GOAL ? "text-primary" : "text-white")}>
            {weeklyCount} / {WEEKLY_GOAL} Sessions
          </span>
        </div>
        <div className="space-y-1.5">
          <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
                weeklyCount >= WEEKLY_GOAL
                  ? "bg-primary shadow-[0_0_12px_rgba(0,255,0,0.6)]"
                  : "bg-primary/80 shadow-[0_0_8px_rgba(0,255,0,0.3)]",
              )}
              style={{ width: `${weeklyPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>{weeklyCount === 0 ? "Keep The Streak Alive" : weeklyCount >= WEEKLY_GOAL ? "Weekly Goal Hit ✓" : `${WEEKLY_GOAL - weeklyCount} more to hit weekly goal`}</span>
            <span>{weeklyPct}%</span>
          </div>
        </div>
        {/* 7 day dots */}
        <div className="flex gap-1.5 pt-0.5">
          {Array.from({ length: 7 }).map((_, i) => {
            const dayOffset = 6 - i;
            const dayStart = subDays(new Date(), dayOffset);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(dayStart);
            dayEnd.setHours(23, 59, 59, 999);
            const hasWorkout = allWorkouts.some((w) =>
              isWithinInterval(new Date(w.loggedAt), { start: dayStart, end: dayEnd }),
            );
            const isCurrentDay = dayOffset === 0;
            return (
              <div
                key={i}
                className={cn(
                  "flex-1 h-1.5 rounded-full",
                  hasWorkout
                    ? "bg-primary shadow-[0_0_6px_rgba(0,255,0,0.4)]"
                    : isCurrentDay
                      ? "bg-white/20 border border-white/20"
                      : "bg-white/8",
                )}
              />
            );
          })}
        </div>
      </div>

      {/* ── Today's Mission card ───────────────────────────────────── */}
      {!hasDoneToday && !isFormOpen && (
        <div className="bg-card border border-primary/30 rounded-2xl p-5 shadow-[0_0_30px_rgba(0,255,0,0.06)] space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Target className="w-4 h-4 text-primary" />
                <span className="text-[10px] font-black uppercase tracking-widest text-primary">Today's Training Mission</span>
              </div>
              <p className="text-xl font-black text-white uppercase tracking-tight">Complete 1 Workout</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5 text-primary" />
            </div>
          </div>

          {/* Rewards */}
          <div className="flex gap-2 flex-wrap">
            {[
              { icon: Zap, label: `+${XP_PER_WORKOUT} XP` },
              { icon: Shield, label: "+3% Alignment" },
              { icon: TrendingUp, label: "+1 Evidence" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-1.5 bg-primary/8 border border-primary/15 rounded-lg px-2.5 py-1.5">
                <Icon className="w-3 h-3 text-primary" />
                <span className="text-[10px] font-black text-primary uppercase tracking-wider">{label}</span>
              </div>
            ))}
          </div>

          <Button
            onClick={() => setIsFormOpen(true)}
            className="w-full bg-primary text-black font-black uppercase tracking-widest hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.3)] transition-all"
          >
            <Dumbbell className="w-4 h-4 mr-2" /> Start Workout
          </Button>
        </div>
      )}

      {/* Done today — positive reinforcement */}
      {hasDoneToday && (
        <div className="bg-primary/8 border border-primary/30 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-black text-white uppercase tracking-wide">Training Mission Complete</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">
              {todayWorkouts.length} session{todayWorkouts.length > 1 ? "s" : ""} logged today · Streak maintained
            </p>
          </div>
          <Button
            onClick={() => setIsFormOpen(true)}
            variant="outline"
            size="sm"
            className="ml-auto shrink-0 uppercase text-[10px] font-bold tracking-wider border-primary/30 text-primary hover:bg-primary/10"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> More
          </Button>
        </div>
      )}

      {/* ── Evidence strip ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Today's Evidence</div>
          <div className="text-3xl font-black text-white">{todayWorkouts.length}</div>
          <div className="text-[9px] text-muted-foreground mt-1 uppercase tracking-wider font-bold">
            {todayWorkouts.length === 0 ? "One more session" : todayWorkouts.length === 1 ? "Mission done ✓" : "Extra reps count"}
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Lifetime Evidence</div>
          <div className="text-3xl font-black text-white">{lifetimeWorkouts}</div>
          <div className="text-[9px] text-muted-foreground mt-1 uppercase tracking-wider font-bold">Build Evidence</div>
        </div>
      </div>

      {/* ── Recent Training ─────────────────────────────────────────── */}
      <section>
        <h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3">
          Recent Training
        </h2>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
          </div>
        ) : allWorkouts.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-2xl p-8 text-center">
            <Dumbbell className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm font-bold uppercase tracking-wider">No sessions logged yet</p>
            <p className="text-muted-foreground/50 text-xs mt-1">Your first rep starts the streak</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {allWorkouts.slice(0, 10).map((workout, index) => {
              const typeColor = TYPE_COLORS[workout.type] ?? "text-muted-foreground";
              const daysAgo = formatDistanceToNow(new Date(workout.loggedAt), { addSuffix: true });
              const wasToday = isToday(new Date(workout.loggedAt));
              return (
                <div
                  key={workout.id}
                  className="bg-card border border-border rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-primary/20 transition-colors animate-in slide-in-from-bottom-2"
                  style={{ animationDelay: `${index * 40}ms`, animationFillMode: "both" }}
                >
                  <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.03] border border-white/8")}>
                    <Dumbbell className={cn("w-4 h-4", typeColor)} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white truncate uppercase tracking-tight">
                        {workout.name}
                      </span>
                      {wasToday && (
                        <span className="text-[9px] font-black text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">
                          Today
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider", typeColor)}>{workout.type}</span>
                      <span className="w-1 h-1 rounded-full bg-border shrink-0" />
                      <span className="text-[10px] text-muted-foreground">{daysAgo}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <div className="flex items-center gap-1 text-[10px] font-black text-primary">
                      <Zap className="w-3 h-3" />+{XP_PER_WORKOUT} XP
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-bold">
                      <Clock className="w-3 h-3" />{workout.duration}m
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Bottom motivational strip ──────────────────────────────── */}
      {!isFormOpen && (
        <button
          onClick={() => setIsFormOpen(true)}
          className="w-full bg-white/[0.02] border border-dashed border-white/10 hover:border-primary/30 hover:bg-primary/5 rounded-2xl py-4 flex items-center justify-center gap-2 transition-all group"
        >
          <Plus className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground group-hover:text-primary transition-colors">
            One More Session
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      )}
    </div>
  );
}
