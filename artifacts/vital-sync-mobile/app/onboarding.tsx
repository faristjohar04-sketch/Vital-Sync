import { Feather } from "@expo/vector-icons";
import {
  getGetOnboardingQueryKey,
  trackAnalyticsEvent,
  useGetOnboarding,
  useUpdateOnboarding,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

const OPTION_STEPS = [
  {
    field: "primaryGoal" as const,
    eyebrow: "PRIMARY MISSION",
    question: "What is your primary mission?",
    options: [
      ["lose_weight", "Lose Weight", "Burn fat, improve body composition"],
      ["build_muscle", "Build Muscle", "Gain strength and muscle mass"],
      ["improve_endurance", "Improve Endurance", "Build cardiovascular capacity"],
      ["improve_flexibility", "Improve Flexibility", "Enhance mobility and range of motion"],
      ["general_fitness", "General Fitness", "Stay active, feel better overall"],
      ["athletic_performance", "Athletic Performance", "Train like an elite athlete"],
    ],
  },
  {
    field: "experienceLevel" as const,
    eyebrow: "EXPERIENCE LEVEL",
    question: "What is your current experience level?",
    options: [
      ["beginner", "Beginner", "Less than 1 year of consistent training"],
      ["intermediate", "Intermediate", "1–3 years of training experience"],
      ["advanced", "Advanced", "3+ years, structured programming"],
    ],
  },
  {
    field: "trainingFrequency" as const,
    eyebrow: "TRAINING FREQUENCY",
    question: "How many days per week can you train?",
    options: [
      ["1_2x", "1–2 Days / Week", "Maintenance and recovery focus"],
      ["3_4x", "3–4 Days / Week", "Balanced performance and recovery"],
      ["5_6x", "5–6 Days / Week", "High-frequency training block"],
      ["daily", "Every Day", "Elite daily commitment"],
    ],
  },
  {
    field: "trainingStyle" as const,
    eyebrow: "TRAINING STYLE",
    question: "How do you prefer to train?",
    options: [
      ["weights", "Weights / Gym", "Barbell, dumbbells, machines"],
      ["bodyweight", "Bodyweight", "Calisthenics, no equipment needed"],
      ["cardio", "Cardio / Running", "Endurance and aerobic training"],
      ["mixed", "Mixed", "Variety of modalities"],
      ["yoga_mobility", "Yoga / Mobility", "Flexibility and mindful movement"],
    ],
  },
  {
    field: "equipment" as const,
    eyebrow: "AVAILABLE EQUIPMENT",
    question: "What equipment do you have access to?",
    options: [
      ["none", "No Equipment", "Bodyweight only"],
      ["minimal", "Minimal", "Resistance bands, dumbbells"],
      ["home_gym", "Home Gym", "Squat rack, bench, cables"],
      ["full_gym", "Full Gym Access", "Commercial or elite facility"],
    ],
  },
  {
    field: "nutritionGoal" as const,
    eyebrow: "NUTRITION OBJECTIVE",
    question: "What is your nutrition objective?",
    options: [
      ["lose_fat", "Lose Body Fat", "Caloric deficit, body recomposition"],
      ["maintain", "Maintain & Optimise", "Sustain performance, improve quality"],
      ["build_muscle", "Build Muscle Mass", "Caloric surplus, high protein intake"],
      ["athletic_performance", "Fuel Performance", "Support training and competition"],
    ],
  },
  {
    field: "activityLevel" as const,
    eyebrow: "ACTIVITY LEVEL",
    question: "How active are you outside of training?",
    options: [
      ["sedentary", "Sedentary", "Desk job, minimal daily movement"],
      ["lightly_active", "Lightly Active", "Some walking, light activity"],
      ["moderately_active", "Moderately Active", "On your feet, regular movement"],
      ["very_active", "Very Active", "Physical job or competitive sport"],
    ],
  },
  {
    field: "recoveryPriority" as const,
    eyebrow: "RECOVERY PRIORITY",
    question: "What is your biggest recovery focus?",
    options: [
      ["sleep", "Better Sleep", "Optimise rest and recovery cycles"],
      ["stress", "Stress Management", "Reduce stress, improve clarity"],
      ["active_recovery", "Active Recovery", "Light sessions and mobility work"],
      ["flexibility", "Flexibility & Mobility", "Range of motion, injury prevention"],
    ],
  },
] as const;

const TIME_OPTIONS = [
  ["morning", "Morning", "0500–1100"],
  ["afternoon", "Afternoon", "1100–1700"],
  ["evening", "Evening", "1700–2200"],
  ["any", "Any Time", "No preference"],
] as const;

const TOTAL_STEPS = 9;

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: existing, isLoading } = useGetOnboarding();
  const updateOnboarding = useUpdateOnboarding();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [advancing, setAdvancing] = useState(false);
  const advancingRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!existing) return;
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
  }, [existing]);

  useEffect(() => {
    void trackAnalyticsEvent("onboarding_started", {}, { platform: "mobile", screen: "onboarding" });
  }, []);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  const chooseOption = (field: keyof Answers, value: string) => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setAdvancing(true);
    setAnswers((previous) => ({ ...previous, [field]: value }));
    advanceTimerRef.current = setTimeout(() => {
      setStep((currentStep) => Math.min(currentStep + 1, TOTAL_STEPS - 1));
      advancingRef.current = false;
      setAdvancing(false);
      advanceTimerRef.current = null;
    }, 180);
  };

  const finish = async (payload: Answers = answers) => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await updateOnboarding.mutateAsync({ data: { ...payload, completed: true } });
      await queryClient.invalidateQueries({ queryKey: getGetOnboardingQueryKey() });
      void trackAnalyticsEvent("onboarding_completed", {
        goal: payload.primaryGoal ? "selected" : "skipped",
        trainingStyle: payload.trainingStyle ? "selected" : "skipped",
      }, { platform: "mobile", screen: "onboarding" });
      router.replace("/(tabs)");
    } catch {
      setError("Could not save your profile. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return <View style={styles.loading}><ActivityIndicator color="#00e647" /></View>;
  }

  const preferences = step === OPTION_STEPS.length;
  const current = preferences ? null : OPTION_STEPS[step];

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <View style={styles.headerRow}>
          <View style={styles.brand}><Feather name="shield" size={15} color="#00e647" /><Text style={styles.brandText}>VITAL <Text style={styles.green}>SYNC</Text></Text></View>
          {step === 0 ? (
            <Pressable testID="onboarding-skip" onPress={() => finish({})} disabled={submitting}><Text style={styles.headerAction}>SKIP FOR NOW</Text></Pressable>
          ) : (
            <Pressable testID="onboarding-back" onPress={() => setStep((value) => value - 1)}><Text style={styles.headerAction}>‹ BACK</Text></Pressable>
          )}
        </View>
        <View style={styles.progressMeta}><Text style={styles.meta}>OPERATIVE INTAKE</Text><Text style={[styles.meta, styles.green]}>{step + 1} / {TOTAL_STEPS}</Text></View>
        <View style={styles.track}><View style={[styles.fill, { width: `${((step + 1) / TOTAL_STEPS) * 100}%` }]} /></View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{preferences ? "PREFERENCES" : current?.eyebrow}</Text>
        <Text style={styles.title}>{preferences ? "Any preferences or limitations?" : current?.question}</Text>
        {preferences && <Text style={styles.help}>These are optional but help VIPER personalise your programme.</Text>}

        {!preferences && current?.options.map(([value, label, description]) => {
          const selected = answers[current.field] === value;
          return (
            <Pressable
              testID={`onboarding-option-${value}`}
              key={value}
              disabled={advancing}
              onPress={() => chooseOption(current.field, value)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <View style={styles.optionCopy}><Text style={[styles.optionLabel, selected && styles.green]}>{label}</Text><Text style={styles.optionDescription}>{description}</Text></View>
              {selected && <View style={styles.check}><Feather name="check" size={13} color="#050507" /></View>}
            </Pressable>
          );
        })}

        {preferences && (
          <>
            <Text style={styles.fieldLabel}>PREFERRED TRAINING TIME</Text>
            <View style={styles.timeGrid}>
              {TIME_OPTIONS.map(([value, label, description]) => {
                const selected = answers.preferredWorkoutTime === value;
                return <Pressable key={value} onPress={() => setAnswers((previous) => ({ ...previous, preferredWorkoutTime: value }))} style={[styles.timeOption, selected && styles.optionSelected]}><Text style={[styles.optionLabel, selected && styles.green]}>{label}</Text><Text style={styles.optionDescription}>{description}</Text></Pressable>;
              })}
            </View>
            <Text style={styles.fieldLabel}>INJURY / LIMITATION NOTES — OPTIONAL</Text>
            <TextInput
              testID="onboarding-injury-notes"
              multiline
              value={answers.injuryNotes ?? ""}
              onChangeText={(injuryNotes) => setAnswers((previous) => ({ ...previous, injuryNotes }))}
              placeholder="e.g. bad left knee, avoid high-impact…"
              placeholderTextColor="#525463"
              style={styles.input}
            />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable testID="onboarding-complete" onPress={() => finish()} disabled={submitting} style={[styles.activate, submitting && styles.disabled]}>
              {submitting ? <ActivityIndicator color="#050507" /> : <Text style={styles.activateText}>ACTIVATE PROFILE  →</Text>}
            </Pressable>
            <Pressable onPress={() => finish({})} disabled={submitting}><Text style={styles.skip}>SKIP PERSONALISATION →</Text></Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050507" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#050507" },
  header: { paddingHorizontal: 22, paddingBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandText: { color: "#d8d9e0", fontFamily: "Inter_700Bold", fontSize: 12, letterSpacing: 2 },
  green: { color: "#00e647" },
  headerAction: { color: "#858795", fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1.5, paddingVertical: 8 },
  progressMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  meta: { color: "#777986", fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 2 },
  track: { height: 3, borderRadius: 2, backgroundColor: "#171820", overflow: "hidden" },
  fill: { height: "100%", backgroundColor: "#00e647" },
  content: { paddingHorizontal: 22, paddingTop: 16 },
  eyebrow: { color: "rgba(0,230,71,0.65)", fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 3, marginBottom: 10 },
  title: { color: "#f5f5f8", fontFamily: "Inter_700Bold", fontSize: 26, lineHeight: 32, marginBottom: 8 },
  help: { color: "#858795", fontSize: 12, lineHeight: 18, marginBottom: 18 },
  option: { minHeight: 72, borderRadius: 14, borderWidth: 1, borderColor: "#20212a", backgroundColor: "#0b0c11", paddingHorizontal: 17, paddingVertical: 14, marginTop: 10, flexDirection: "row", alignItems: "center" },
  optionSelected: { borderColor: "#00e647", backgroundColor: "rgba(0,230,71,0.08)" },
  optionCopy: { flex: 1, paddingRight: 10 },
  optionLabel: { color: "#e7e7ec", fontFamily: "Inter_700Bold", fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5 },
  optionDescription: { color: "#777986", fontSize: 11, marginTop: 4 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: "#00e647" },
  fieldLabel: { color: "#858795", fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 2, marginTop: 22, marginBottom: 9 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  timeOption: { width: "48.5%", borderRadius: 13, borderWidth: 1, borderColor: "#20212a", backgroundColor: "#0b0c11", padding: 14 },
  input: { minHeight: 94, borderRadius: 13, borderWidth: 1, borderColor: "#20212a", backgroundColor: "#0b0c11", color: "#f5f5f8", padding: 14, fontSize: 13, textAlignVertical: "top" },
  error: { color: "#fb7185", fontSize: 12, lineHeight: 18, marginTop: 12 },
  activate: { height: 54, borderRadius: 14, backgroundColor: "#00e647", alignItems: "center", justifyContent: "center", marginTop: 20 },
  activateText: { color: "#050507", fontFamily: "Inter_700Bold", fontSize: 13, letterSpacing: 1.5 },
  disabled: { opacity: 0.6 },
  skip: { color: "#858795", fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1.5, textAlign: "center", paddingVertical: 20 },
});