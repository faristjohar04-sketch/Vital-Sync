import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Shield, ChevronLeft, Check, ArrowRight } from "lucide-react";
import {
  useGetOnboarding,
  useUpdateOnboarding,
  getGetOnboardingQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

// ── Step definitions ──────────────────────────────────────────────────────────

const OPTION_STEPS = [
  {
    field: "primaryGoal" as const,
    eyebrow: "PRIMARY MISSION",
    question: "What is your primary mission?",
    options: [
      { value: "lose_weight",          label: "Lose Weight",           desc: "Burn fat, improve body composition" },
      { value: "build_muscle",         label: "Build Muscle",          desc: "Gain strength and muscle mass" },
      { value: "improve_endurance",    label: "Improve Endurance",     desc: "Build cardiovascular capacity" },
      { value: "improve_flexibility",  label: "Improve Flexibility",   desc: "Enhance mobility and range of motion" },
      { value: "general_fitness",      label: "General Fitness",       desc: "Stay active, feel better overall" },
      { value: "athletic_performance", label: "Athletic Performance",  desc: "Train like an elite athlete" },
    ],
  },
  {
    field: "experienceLevel" as const,
    eyebrow: "EXPERIENCE LEVEL",
    question: "What is your current experience level?",
    options: [
      { value: "beginner",     label: "Beginner",     desc: "Less than 1 year of consistent training" },
      { value: "intermediate", label: "Intermediate", desc: "1–3 years of training experience" },
      { value: "advanced",     label: "Advanced",     desc: "3+ years, structured programming" },
    ],
  },
  {
    field: "trainingFrequency" as const,
    eyebrow: "TRAINING FREQUENCY",
    question: "How many days per week can you train?",
    options: [
      { value: "1_2x",  label: "1–2 Days / Week",  desc: "Maintenance and recovery focus" },
      { value: "3_4x",  label: "3–4 Days / Week",  desc: "Balanced performance and recovery" },
      { value: "5_6x",  label: "5–6 Days / Week",  desc: "High-frequency training block" },
      { value: "daily", label: "Every Day",          desc: "Elite daily commitment" },
    ],
  },
  {
    field: "trainingStyle" as const,
    eyebrow: "TRAINING STYLE",
    question: "How do you prefer to train?",
    options: [
      { value: "weights",       label: "Weights / Gym",   desc: "Barbell, dumbbells, machines" },
      { value: "bodyweight",    label: "Bodyweight",       desc: "Calisthenics, no equipment needed" },
      { value: "cardio",        label: "Cardio / Running", desc: "Endurance and aerobic training" },
      { value: "mixed",         label: "Mixed",            desc: "Variety of modalities" },
      { value: "yoga_mobility", label: "Yoga / Mobility",  desc: "Flexibility and mindful movement" },
    ],
  },
  {
    field: "equipment" as const,
    eyebrow: "AVAILABLE EQUIPMENT",
    question: "What equipment do you have access to?",
    options: [
      { value: "none",     label: "No Equipment",     desc: "Bodyweight only" },
      { value: "minimal",  label: "Minimal",          desc: "Resistance bands, dumbbells" },
      { value: "home_gym", label: "Home Gym",          desc: "Squat rack, bench, cables" },
      { value: "full_gym", label: "Full Gym Access",   desc: "Commercial or elite facility" },
    ],
  },
  {
    field: "nutritionGoal" as const,
    eyebrow: "NUTRITION OBJECTIVE",
    question: "What is your nutrition objective?",
    options: [
      { value: "lose_fat",             label: "Lose Body Fat",         desc: "Caloric deficit, body recomposition" },
      { value: "maintain",             label: "Maintain & Optimise",   desc: "Sustain performance, improve quality" },
      { value: "build_muscle",         label: "Build Muscle Mass",     desc: "Caloric surplus, high protein intake" },
      { value: "athletic_performance", label: "Fuel Performance",      desc: "Support training and competition" },
    ],
  },
  {
    field: "activityLevel" as const,
    eyebrow: "ACTIVITY LEVEL",
    question: "How active are you outside of training?",
    options: [
      { value: "sedentary",         label: "Sedentary",          desc: "Desk job, minimal daily movement" },
      { value: "lightly_active",    label: "Lightly Active",     desc: "Some walking, light activity" },
      { value: "moderately_active", label: "Moderately Active",  desc: "On your feet, regular movement" },
      { value: "very_active",       label: "Very Active",        desc: "Physical job or competitive sport" },
    ],
  },
  {
    field: "recoveryPriority" as const,
    eyebrow: "RECOVERY PRIORITY",
    question: "What is your biggest recovery focus?",
    options: [
      { value: "sleep",           label: "Better Sleep",           desc: "Optimise rest and recovery cycles" },
      { value: "stress",          label: "Stress Management",      desc: "Reduce cortisol, improve clarity" },
      { value: "active_recovery", label: "Active Recovery",        desc: "Light sessions and mobility work" },
      { value: "flexibility",     label: "Flexibility & Mobility", desc: "Range of motion, injury prevention" },
    ],
  },
];

const TIME_OPTIONS = [
  { value: "morning",   label: "Morning",   desc: "0500–1100" },
  { value: "afternoon", label: "Afternoon", desc: "1100–1700" },
  { value: "evening",   label: "Evening",   desc: "1700–2200" },
  { value: "any",       label: "Any Time",  desc: "No preference" },
];

const TOTAL_STEPS = OPTION_STEPS.length + 1; // 8 option steps + 1 preferences step

type Answers = {
  primaryGoal?: string;
  experienceLevel?: string;
  trainingFrequency?: string;
  trainingStyle?: string;
  equipment?: string;
  nutritionGoal?: string;
  activityLevel?: string;
  recoveryPriority?: string;
  preferredWorkoutTime?: string;
  injuryNotes?: string;
};

// ── Component ─────────────────────────────────────────────────────────────────

export function OnboardingPage() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: existing, isLoading: existingLoading } = useGetOnboarding();
  const updateOnboarding = useUpdateOnboarding();

  const [step, setStep] = useState(0); // 0-indexed: 0..TOTAL_STEPS-1
  const [animKey, setAnimKey] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [advancing, setAdvancing] = useState<string | null>(null); // value being auto-advanced
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditMode = existing?.completed === true;

  // Pre-populate from existing data
  useEffect(() => {
    if (existing) {
      setAnswers({
        primaryGoal: existing.primaryGoal ?? undefined,
        experienceLevel: existing.experienceLevel ?? undefined,
        trainingFrequency: existing.trainingFrequency ?? undefined,
        trainingStyle: existing.trainingStyle ?? undefined,
        equipment: existing.equipment ?? undefined,
        nutritionGoal: existing.nutritionGoal ?? undefined,
        activityLevel: existing.activityLevel ?? undefined,
        recoveryPriority: existing.recoveryPriority ?? undefined,
        preferredWorkoutTime: existing.preferredWorkoutTime ?? undefined,
        injuryNotes: existing.injuryNotes ?? undefined,
      });
    }
  }, [existing]);

  const goToStep = (next: number) => {
    setAnimKey(k => k + 1);
    setStep(next);
    setAdvancing(null);
  };

  const handleOptionSelect = (field: keyof Answers, value: string) => {
    if (advancing) return;
    setAnswers(prev => ({ ...prev, [field]: value }));
    setAdvancing(value);
    setTimeout(() => {
      if (step < TOTAL_STEPS - 1) goToStep(step + 1);
    }, 220);
  };

  const handleComplete = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await updateOnboarding.mutateAsync({
        data: { ...answers, completed: true },
      });
      await queryClient.invalidateQueries({ queryKey: getGetOnboardingQueryKey() });
      void trackAnalyticsEvent("onboarding_completed", {
        goal: answers.primaryGoal ? "selected" : "not_set",
        trainingStyle: answers.trainingStyle ? "selected" : "not_set",
      });
      navigate(isEditMode ? "/profile" : "/dashboard");
    } catch {
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    try {
      await updateOnboarding.mutateAsync({ data: { completed: true } });
      await queryClient.invalidateQueries({ queryKey: getGetOnboardingQueryKey() });
      void trackAnalyticsEvent("onboarding_completed", {
        goal: "skipped",
        trainingStyle: "skipped",
      });
      navigate("/dashboard");
    } catch { /* ignore */ }
  };

  if (existingLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-primary/60">Initialising…</span>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((step) / TOTAL_STEPS) * 100);
  const isPreferencesStep = step === TOTAL_STEPS - 1;
  const currentOptionStep = !isPreferencesStep ? OPTION_STEPS[step] : null;

  return (
    <div className="min-h-screen bg-black flex flex-col relative overflow-hidden">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute top-0 right-0 w-[500px] h-[500px] bg-primary/8 blur-[120px] rounded-full" />
      <div className="pointer-events-none absolute bottom-0 left-0 w-[300px] h-[300px] bg-primary/5 blur-[100px] rounded-full" />

      {/* ── Header ── */}
      <div className="relative z-10 px-6 pt-8 pb-4 flex flex-col gap-4 max-w-md mx-auto w-full">
        {/* Logo row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-card border border-primary/30 flex items-center justify-center">
              <Shield className="w-3.5 h-3.5 text-primary" />
            </div>
            <span className="text-xs font-black uppercase tracking-[0.25em] text-white/80">
              Vital <span className="text-primary">Sync</span>
            </span>
          </div>
          {step === 0 && (
            <button
              onClick={handleSkip}
              className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-white transition-colors"
            >
              Skip for now
            </button>
          )}
          {step > 0 && (
            <button
              onClick={() => goToStep(step - 1)}
              className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-white transition-colors"
            >
              <ChevronLeft className="w-3 h-3" />
              Back
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              {isEditMode ? "Update Profile" : "Operative Intake"}
            </span>
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/70">
              {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500 ease-out shadow-[0_0_8px_rgba(0,230,71,0.5)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Step content ── */}
      <div className="relative z-10 flex-1 px-6 pb-10 max-w-md mx-auto w-full">
        <div
          key={animKey}
          className="animate-in fade-in slide-in-from-right-4 duration-250"
        >
          {/* Eyebrow */}
          <div className="mb-6 mt-2">
            <span className="text-[9px] font-black uppercase tracking-[0.35em] text-primary/60">
              {isPreferencesStep ? "PREFERENCES" : currentOptionStep?.eyebrow}
            </span>
            <h1 className="mt-2 text-2xl font-black uppercase tracking-tight text-white leading-tight">
              {isPreferencesStep
                ? "Any preferences or limitations?"
                : currentOptionStep?.question}
            </h1>
            {isPreferencesStep && (
              <p className="mt-1 text-xs text-muted-foreground">
                These are optional but help VIPER personalise your programme.
              </p>
            )}
          </div>

          {/* Option buttons (steps 0–7) */}
          {!isPreferencesStep && currentOptionStep && (
            <div className="flex flex-col gap-2.5">
              {currentOptionStep.options.map(opt => {
                const isSelected = answers[currentOptionStep.field] === opt.value;
                const isAdvancing = advancing === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => handleOptionSelect(currentOptionStep.field, opt.value)}
                    disabled={!!advancing}
                    className={cn(
                      "w-full text-left px-5 py-4 rounded-xl border transition-all duration-150 relative overflow-hidden",
                      "disabled:cursor-default",
                      isSelected || isAdvancing
                        ? "bg-primary/12 border-primary shadow-[0_0_20px_rgba(0,230,71,0.12)]"
                        : "bg-white/[0.02] border-white/8 hover:border-primary/30 hover:bg-white/[0.04]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className={cn(
                          "text-sm font-black uppercase tracking-wide",
                          isSelected || isAdvancing ? "text-primary" : "text-white/80"
                        )}>
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 normal-case font-normal tracking-normal">
                          {opt.desc}
                        </div>
                      </div>
                      {(isSelected || isAdvancing) && (
                        <div className="shrink-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                          <Check className="w-3 h-3 text-black" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Preferences step (step 8) */}
          {isPreferencesStep && (
            <div className="flex flex-col gap-5">
              {/* Workout time */}
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground mb-2.5">
                  Preferred Training Time
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TIME_OPTIONS.map(opt => {
                    const isSelected = answers.preferredWorkoutTime === opt.value;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => setAnswers(prev => ({ ...prev, preferredWorkoutTime: opt.value }))}
                        className={cn(
                          "px-4 py-3 rounded-xl border text-left transition-all duration-150",
                          isSelected
                            ? "bg-primary/12 border-primary shadow-[0_0_16px_rgba(0,230,71,0.1)]"
                            : "bg-white/[0.02] border-white/8 hover:border-primary/30"
                        )}
                      >
                        <div className={cn(
                          "text-xs font-black uppercase tracking-wide",
                          isSelected ? "text-primary" : "text-white/80"
                        )}>
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Injury notes */}
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground mb-2">
                  Injury / Limitation Notes{" "}
                  <span className="text-muted-foreground/50 normal-case font-normal">— optional</span>
                </div>
                <textarea
                  value={answers.injuryNotes ?? ""}
                  onChange={e => setAnswers(prev => ({ ...prev, injuryNotes: e.target.value }))}
                  placeholder="e.g. bad left knee, avoid high-impact, shoulder impingement…"
                  rows={3}
                  className="w-full bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3 text-sm text-white/80 placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/40 focus:ring-0 resize-none font-mono"
                />
              </div>

              {/* Activate button */}
              <button
                onClick={handleComplete}
                disabled={isSubmitting}
                className={cn(
                  "w-full py-4 rounded-xl font-black uppercase tracking-widest text-sm transition-all duration-200",
                  "bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_30px_rgba(0,230,71,0.3)]",
                  isSubmitting && "opacity-60 cursor-not-allowed"
                )}
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Activating…
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    {isEditMode ? "Save Profile" : "Activate Profile"}
                    <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </button>

              {!isEditMode && (
                <button
                  onClick={handleSkip}
                  className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-white transition-colors"
                >
                  Skip personalisation →
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
