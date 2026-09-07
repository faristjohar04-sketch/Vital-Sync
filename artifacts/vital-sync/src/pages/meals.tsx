import { useState } from "react";
import {
  useGetMeals, useCreateMeal, useCheckInMeal,
  useGetGoals, useUpdateGoals,
  useGetWaterStatus, useLogWater, useGetAlignment,
  getGetMealsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey,
  getGetWaterStatusQueryKey, getGetAlignmentQueryKey, getGetGoalsQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Utensils, Plus, Zap, Droplets, Target, CheckCircle2, X, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, isToday } from "date-fns";
import { useActionReward } from "@/hooks/use-action-reward";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

const WATER_QUICK_AMOUNTS = [8, 12, 16, 20];

const QUICK_LOG_PRESETS = [
  { emoji: "🥤", name: "Protein Shake",    calories: 200, protein: 30, carbs:  8, fat:  4 },
  { emoji: "🍗", name: "Chicken & Rice",   calories: 520, protein: 45, carbs: 60, fat:  8 },
  { emoji: "🥚", name: "Eggs & Toast",     calories: 380, protein: 22, carbs: 30, fat: 14 },
  { emoji: "🥣", name: "Oatmeal",          calories: 300, protein: 10, carbs: 54, fat:  5 },
  { emoji: "🥩", name: "Steak & Veg",      calories: 480, protein: 40, carbs: 20, fat: 18 },
  { emoji: "🫙", name: "Greek Yogurt",     calories: 170, protein: 17, carbs: 20, fat:  0 },
  { emoji: "🌯", name: "Tuna Wrap",        calories: 440, protein: 35, carbs: 45, fat: 10 },
  { emoji: "🥦", name: "Beef & Broccoli",  calories: 450, protein: 38, carbs: 30, fat: 16 },
] as const;

export function MealsPage() {
  const { data: meals, isLoading } = useGetMeals();
  const { data: goals, isLoading: goalsLoading } = useGetGoals();
  const { data: water, isLoading: waterLoading } = useGetWaterStatus();
  const { data: alignment } = useGetAlignment();
  const createMeal = useCreateMeal();
  const checkInMeal = useCheckInMeal();
  const logWater = useLogWater();
  const updateGoals = useUpdateGoals();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { captureAndShow } = useActionReward();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showGoalsEdit, setShowGoalsEdit] = useState(false);
  const [pendingCheckinMealId, setPendingCheckinMealId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: "", calories: "", protein: "", carbs: "", fat: "", notes: "" });
  const [goalsForm, setGoalsForm] = useState({ proteinTarget: "", waterTarget: "" });
  const [quickLoggingName, setQuickLoggingName] = useState<string | null>(null);

  const todayMeals = meals?.filter(m => isToday(new Date(m.loggedAt))) ?? [];
  const totalProtein = todayMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const proteinTarget = goals?.proteinTarget ?? 150;
  const proteinPct = Math.min(100, Math.round((totalProtein / proteinTarget) * 100));

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetMealsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
  };

  const handleQuickLog = (preset: typeof QUICK_LOG_PRESETS[number]) => {
    if (quickLoggingName) return;
    setQuickLoggingName(preset.name);
    createMeal.mutate({
      data: {
        name: preset.name,
        calories: preset.calories,
        protein: preset.protein,
        carbs: preset.carbs,
        fat: preset.fat,
        notes: "",
      }
    }, {
      onSuccess: (meal) => {
        setQuickLoggingName(null);
        captureAndShow({ action: "Meal Logged", actionType: "meal", xp: 10, evidenceLabel: "Nutrition Evidence Added to Vault", alignmentType: "nutrition" });
        void trackAnalyticsEvent("nutrition_logged", { mealType: "quick_log" });
        invalidateAll();
        setPendingCheckinMealId(meal.id);
      },
      onError: () => setQuickLoggingName(null),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMeal.mutate({
      data: {
        name: formData.name,
        calories: Number(formData.calories) || 0,
        protein: Number(formData.protein) || 0,
        carbs: Number(formData.carbs) || 0,
        fat: Number(formData.fat) || 0,
        notes: formData.notes,
      }
    }, {
      onSuccess: (meal) => {
        setIsFormOpen(false);
        setFormData({ name: "", calories: "", protein: "", carbs: "", fat: "", notes: "" });
        captureAndShow({ action: "Meal Logged", actionType: "meal", xp: 10, evidenceLabel: "Nutrition Evidence Added to Vault", alignmentType: "nutrition" });
        void trackAnalyticsEvent("nutrition_logged", { mealType: "manual_log" });
        invalidateAll();
        setPendingCheckinMealId(meal.id);
      }
    });
  };

  const handleCheckin = (mealId: number, aligned: boolean) => {
    checkInMeal.mutate({ mealId, data: { aligned } }, {
      onSuccess: () => {
        setPendingCheckinMealId(null);
        invalidateAll();
        toast({
          title: aligned ? "Aligned ✓" : "Logged",
          description: aligned ? "Your future self thanks you." : "Awareness is the first step.",
          className: cn(
            "border",
            aligned ? "border-primary bg-primary/10 text-primary" : "border-amber-500 bg-amber-500/10 text-amber-400"
          ),
        });
      }
    });
  };

  const handleWaterLog = (oz: number) => {
    const prevTotal = water?.totalOz ?? 0;
    const goalOz = water?.goalOz ?? 64;
    logWater.mutate({ data: { amount: oz } }, {
      onSuccess: () => {
        const newTotal = prevTotal + oz;
        const goalHit = prevTotal < goalOz && newTotal >= goalOz;
        if (goalHit) {
          captureAndShow({ action: "Hydration Goal Hit", actionType: "water", xp: 25, evidenceLabel: "Hydration Evidence Added to Vault", alignmentType: "recovery" });
        }
        queryClient.invalidateQueries({ queryKey: getGetWaterStatusQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      }
    });
  };

  const handleGoalsSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updates: { proteinTarget?: number; waterTarget?: number } = {};
    if (goalsForm.proteinTarget) updates.proteinTarget = parseInt(goalsForm.proteinTarget);
    if (goalsForm.waterTarget) updates.waterTarget = parseInt(goalsForm.waterTarget);
    updateGoals.mutate({ data: updates }, {
      onSuccess: () => {
        setShowGoalsEdit(false);
        setGoalsForm({ proteinTarget: "", waterTarget: "" });
        queryClient.invalidateQueries({ queryKey: getGetGoalsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
        toast({ title: "Goals Updated", description: "Targets recalibrated." });
      }
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">
      <header className="flex justify-between items-start mb-2 pt-4">
        <div>
          <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] mb-2">NUTRITION TERMINAL</p>
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-none">
            Fuel Log
          </h1>
          <p className="text-[10px] text-primary uppercase tracking-[0.3em] font-black mt-3">PROTEIN · HYDRATION · ALIGNMENT</p>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setShowGoalsEdit(v => !v);
              setIsFormOpen(false);
              setGoalsForm({ proteinTarget: String(goals?.proteinTarget ?? 150), waterTarget: String(goals?.waterTarget ?? 64) });
            }}
            className="border-border text-muted-foreground hover:text-primary hover:border-primary/30 h-9 px-3"
          >
            <Settings className="w-4 h-4" />
          </Button>
          {!isFormOpen && (
            <Button
              onClick={() => { setIsFormOpen(true); setShowGoalsEdit(false); }}
              className="bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_15px_rgba(0,255,0,0.3)] transition-all"
            >
              <Plus className="w-4 h-4 mr-2" /> Add Fuel
            </Button>
          )}
        </div>
      </header>

      {/* FUTURE ALIGNMENT — every meal logged builds this */}
      {alignment && (
        <div className="bg-card border border-primary/30 rounded-2xl p-4 flex items-center justify-between shadow-[0_0_15px_rgba(0,255,0,0.05)]">
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold mb-1">Future Alignment</div>
            <div className="text-3xl font-black text-primary tabular-nums leading-none">{alignment.futureAlignmentScore}%</div>
            <div className="text-[11px] text-muted-foreground mt-1">Nutrition score: {alignment.nutritionScore ?? 0}%</div>
          </div>
          <div className="w-16 h-16 shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <circle
                cx="32" cy="32" r="26" fill="none" stroke="hsl(135 100% 45%)" strokeWidth="6" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 26}`}
                strokeDashoffset={`${(2 * Math.PI * 26 * (1 - (alignment.nutritionScore ?? 0) / 100)).toFixed(1)}`}
                className="transition-all duration-700"
              />
            </svg>
          </div>
        </div>
      )}

      {/* GOALS EDIT FORM */}
      {showGoalsEdit && (
        <form onSubmit={handleGoalsSave} className="bg-card border border-primary/30 p-5 rounded-2xl space-y-4 animate-in slide-in-from-top-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" /> Daily Targets
            </div>
            <button type="button" onClick={() => setShowGoalsEdit(false)} className="text-muted-foreground hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Protein Target (g)</Label>
              <Input
                type="number" min="10" max="500" value={goalsForm.proteinTarget}
                onChange={e => setGoalsForm(p => ({ ...p, proteinTarget: e.target.value }))}
                placeholder={String(goals?.proteinTarget ?? 150)}
                className="bg-background border-border"
              />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Water Target (oz)</Label>
              <Input
                type="number" min="8" max="256" value={goalsForm.waterTarget}
                onChange={e => setGoalsForm(p => ({ ...p, waterTarget: e.target.value }))}
                placeholder={String(goals?.waterTarget ?? 64)}
                className="bg-background border-border"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowGoalsEdit(false)} className="uppercase font-bold tracking-wider">Cancel</Button>
            <Button type="submit" size="sm" disabled={updateGoals.isPending} className="bg-primary text-black uppercase font-bold tracking-wider hover:bg-primary/90">
              {updateGoals.isPending ? "Saving..." : "Save Targets"}
            </Button>
          </div>
        </form>
      )}

      {/* PROTEIN + WATER PROGRESS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Protein */}
        <div className="bg-card border border-card-border p-5 rounded-2xl">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-sm font-black uppercase tracking-wider text-white">Protein</span>
            </div>
            <div className="text-right">
              <span className={cn("font-black tabular-nums text-xl", proteinPct >= 100 ? "text-primary" : "text-white")}>
                {Math.round(totalProtein)}g
              </span>
              <span className="text-muted-foreground text-xs"> / {proteinTarget}g</span>
            </div>
          </div>
          <Progress
            value={proteinPct}
            className="h-2 bg-white/[0.06]"
            indicatorClassName={cn("transition-all", proteinPct >= 100 ? "bg-primary shadow-[0_0_14px_rgba(0,255,0,0.6)]" : "bg-primary/80 shadow-[0_0_8px_rgba(0,255,0,0.3)]")}
          />
          <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground mt-1.5">
            <span>{proteinPct}% complete</span>
            {proteinPct < 100 && <span>{Math.round(proteinTarget - totalProtein)}g remaining</span>}
            {proteinPct >= 100 && <span className="text-primary">Goal reached ✓</span>}
          </div>
        </div>

        {/* Water */}
        <div className="bg-card border border-card-border p-5 rounded-2xl">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-black uppercase tracking-wider text-white">Hydration</span>
            </div>
            <div className="text-right">
              <span className={cn("font-black tabular-nums text-xl", (water?.percentage ?? 0) >= 100 ? "text-blue-400" : "text-white")}>
                {water?.totalOz ?? 0}oz
              </span>
              <span className="text-muted-foreground text-xs"> / {water?.goalOz ?? 64}oz</span>
            </div>
          </div>
          <Progress
            value={water?.percentage ?? 0}
            className="h-2 bg-white/[0.06]"
            indicatorClassName={cn("transition-all", (water?.percentage ?? 0) >= 100 ? "bg-blue-400 shadow-[0_0_14px_rgba(96,165,250,0.5)]" : "bg-blue-400/70 shadow-[0_0_8px_rgba(96,165,250,0.2)]")}
          />
          <div className="flex gap-1.5 mt-3 flex-wrap">
            {WATER_QUICK_AMOUNTS.map(oz => (
              <button
                key={oz}
                onClick={() => handleWaterLog(oz)}
                disabled={logWater.isPending}
                className="text-[10px] font-bold uppercase tracking-wider border border-blue-400/30 text-blue-400 hover:bg-blue-400/10 rounded-xl px-3 py-2 transition-all"
              >
                +{oz}oz
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* QUICK LOG PRESETS — one tap to log a common meal */}
      {!isFormOpen && !showGoalsEdit && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/60">
              Quick Log — 1 tap
            </span>
            <button
              type="button"
              onClick={() => { setIsFormOpen(true); setShowGoalsEdit(false); }}
              className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 hover:text-primary transition-colors flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Custom
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {QUICK_LOG_PRESETS.map((preset) => {
              const isLogging = quickLoggingName === preset.name;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleQuickLog(preset)}
                  disabled={!!quickLoggingName}
                  className={cn(
                    "flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all duration-200",
                    isLogging
                      ? "border-primary/60 bg-primary/10 scale-[0.98]"
                      : "border-card-border bg-card hover:border-primary/40 hover:bg-primary/5 active:scale-[0.97]"
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xl leading-none">{preset.emoji}</span>
                    {isLogging
                      ? <Zap className="w-3 h-3 text-primary animate-pulse" />
                      : <span className="text-[9px] font-black text-primary/60 uppercase tracking-widest">+10 XP</span>
                    }
                  </div>
                  <div className="text-xs font-black uppercase tracking-tight text-white leading-tight">{preset.name}</div>
                  <div className="text-[9px] text-muted-foreground uppercase tracking-wider font-bold">
                    {preset.protein}g pro · {preset.calories} cal
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* FUTURE SELF CHECKIN PROMPT — shows after logging a new meal */}
      {pendingCheckinMealId && (
        <div className="bg-card border border-amber-500/40 p-6 rounded-2xl shadow-[0_0_20px_rgba(251,191,36,0.08)] animate-in slide-in-from-bottom-4 duration-300 space-y-3">
          <div className="text-[10px] uppercase tracking-[0.3em] text-amber-400 font-bold">Future Self Check-In</div>
          <p className="text-white font-bold text-lg leading-tight">Will Future You thank you for that meal?</p>
          <p className="text-muted-foreground text-sm">Did this meal move you closer to your goal?</p>
          <div className="flex gap-3 pt-1">
            <Button
              onClick={() => handleCheckin(pendingCheckinMealId, true)}
              disabled={checkInMeal.isPending}
              className="flex-1 h-13 bg-primary text-black font-bold uppercase tracking-wider hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.35)] transition-all"
            >
              Yes — Aligned
            </Button>
            <Button
              onClick={() => handleCheckin(pendingCheckinMealId, false)}
              disabled={checkInMeal.isPending}
              variant="outline"
              className="flex-1 h-13 border-amber-500/40 text-amber-400 font-bold uppercase tracking-wider hover:bg-amber-500/10 transition-all"
            >
              Not This Time
            </Button>
          </div>
        </div>
      )}

      {/* ADD MEAL FORM */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-card border border-primary/30 p-6 rounded-2xl shadow-[0_0_20px_rgba(0,255,0,0.05)] space-y-4 animate-in slide-in-from-top-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Meal Designation</Label>
              <Input required value={formData.name} onChange={e => handleInputChange('name', e.target.value)} placeholder="e.g. Grilled Chicken & Rice" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Calories</Label>
              <Input type="number" required value={formData.calories} onChange={e => handleInputChange('calories', e.target.value)} placeholder="e.g. 650" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Protein (g)</Label>
              <Input type="number" required value={formData.protein} onChange={e => handleInputChange('protein', e.target.value)} placeholder="e.g. 45" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Carbs (g)</Label>
              <Input type="number" required value={formData.carbs} onChange={e => handleInputChange('carbs', e.target.value)} placeholder="e.g. 60" className="bg-background border-border" />
            </div>
            <div className="space-y-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Fat (g)</Label>
              <Input type="number" required value={formData.fat} onChange={e => handleInputChange('fat', e.target.value)} placeholder="e.g. 15" className="bg-background border-border" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Notes (Optional)</Label>
              <Input value={formData.notes} onChange={e => handleInputChange('notes', e.target.value)} placeholder="e.g. Post-workout meal" className="bg-background border-border" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} className="uppercase font-bold tracking-wider">Cancel</Button>
            <Button type="submit" disabled={createMeal.isPending} className="bg-primary text-black uppercase font-bold tracking-wider hover:bg-primary/90">
              {createMeal.isPending ? "Logging..." : "Log Fuel +10 XP"}
            </Button>
          </div>
        </form>
      )}

      {/* MEALS LIST */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : meals && meals.length > 0 ? (
        <div className="space-y-4">
          {meals.map((meal, index) => {
            const isTodayMeal = isToday(new Date(meal.loggedAt));
            const needsCheckin = isTodayMeal && meal.aligned === null && meal.id !== pendingCheckinMealId;
            return (
              <div
                key={meal.id}
                className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/20 transition-colors animate-in slide-in-from-bottom-4"
                style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-lg uppercase tracking-tight text-white flex items-center gap-2 flex-wrap">
                      {meal.name}
                      <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded font-bold border border-primary/30">
                        <Zap className="w-3 h-3 inline mr-1" />+10 XP
                      </span>
                      {meal.aligned === true && (
                        <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-bold border border-primary/20 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Aligned
                        </span>
                      )}
                    </h3>
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mt-1">
                      {format(new Date(meal.loggedAt), "MMM d, yyyy • HH:mm")}
                    </div>
                    {meal.notes && <p className="text-sm text-muted-foreground mt-2">{meal.notes}</p>}
                  </div>
                  <div className="flex items-center gap-3 bg-background p-3 rounded-xl border border-border shrink-0">
                    <div className="text-center">
                      <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Cals</div>
                      <div className="font-mono font-bold text-white">{meal.calories}</div>
                    </div>
                    <div className="w-px h-8 bg-border" />
                    <div className="text-center">
                      <div className="text-xs font-bold text-primary uppercase tracking-widest">Pro</div>
                      <div className="font-mono font-bold text-white">{meal.protein}g</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-orange-400 uppercase tracking-widest">Carb</div>
                      <div className="font-mono font-bold text-white">{meal.carbs}g</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-blue-400 uppercase tracking-widest">Fat</div>
                      <div className="font-mono font-bold text-white">{meal.fat}g</div>
                    </div>
                  </div>
                </div>

                {/* Inline check-in for today's unchecked meals */}
                {needsCheckin && (
                  <div className="mt-4 pt-4 border-t border-border/60">
                    <p className="text-xs text-muted-foreground uppercase tracking-widest mb-3">Did this meal move you closer to your goal?</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCheckin(meal.id, true)}
                        disabled={checkInMeal.isPending}
                        className="flex-1 sm:flex-none text-xs font-bold uppercase tracking-wider border border-primary/40 text-primary hover:bg-primary/10 rounded-lg px-4 py-2 transition-all"
                      >
                        Yes ✓
                      </button>
                      <button
                        onClick={() => handleCheckin(meal.id, false)}
                        disabled={checkInMeal.isPending}
                        className="flex-1 sm:flex-none text-xs font-bold uppercase tracking-wider border border-border text-muted-foreground hover:border-amber-500/40 hover:text-amber-400 rounded-lg px-4 py-2 transition-all"
                      >
                        No
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <Utensils className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest mb-4">No fuel logged yet.</p>
          <Button onClick={() => setIsFormOpen(true)} variant="outline" className="uppercase font-bold tracking-wider border-border hover:border-primary hover:text-primary">
            Initialize Log
          </Button>
        </div>
      )}
    </div>
  );
}
