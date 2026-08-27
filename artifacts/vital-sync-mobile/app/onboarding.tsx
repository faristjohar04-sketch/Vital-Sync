import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Animated,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

// ── Design tokens ──────────────────────────────────────────────────────────────
const G = "#00e647";
const G_DIM = "rgba(0,230,71,0.09)";
const G_RING = "rgba(0,230,71,0.40)";
const BG = "#090910";
const CARD = "#0d0d15";
const BORDER = "#1e1e2e";
const MUTED = "#7a7d8e";
const TEXT = "#f0f0f8";

export const ONBOARDING_KEY = "vs_onboarding_v1";

// ── Types ──────────────────────────────────────────────────────────────────────
interface StartingPlan {
  training: string;
  nutrition: string;
  recovery: string;
  movement: string;
}

interface WeekProtocol {
  main: string;
  supporting: string[];
}

interface OnboardingData {
  primaryGoal: string;
  experienceLevel: string;
  trainingDays: string;
  sessionDuration: string;
  preferredTrainingStyles: string[];
  trainingBarriers: string[];
  dailyActivityLevel: string;
  dailySteps: string;
  nutritionBarriers: string[];
  nutritionConsistency: number;
  recoveryBarriers: string[];
  sleepHours: string;
  energyLevel: number;
  coreFocus: string;
  selectedCoreFocus: string;
  recommendedCoreFocus: string;
  recommendationAccepted: boolean;
  profileName: string;
  startingPlan: StartingPlan;
  weekProtocol: WeekProtocol;
}

// ── Intelligence engine ────────────────────────────────────────────────────────
function computeBottleneck(d: Partial<OnboardingData>): string | null {
  const poorSleep = ["Under 5", "5–6"].includes(d.sleepHours ?? "");
  const lowEnergy = (d.energyLevel ?? 5) <= 4;
  const lowNutrition = (d.nutritionConsistency ?? 5) <= 4;
  const manyNutritionIssues = (d.nutritionBarriers?.length ?? 0) >= 2;
  const seated = d.dailyActivityLevel === "Mostly sitting";
  const lowSteps = ["Under 3,000", "3,000–5,000"].includes(d.dailySteps ?? "");
  const motivationIssue = (d.trainingBarriers ?? []).some((b) =>
    ["I lose motivation", "I train inconsistently", "I change programs too often"].includes(b)
  );
  const hydrationIssue = (d.recoveryBarriers ?? []).includes("Poor hydration");
  const lowTraining = d.trainingDays === "2 days";
  const manyTrainingIssues = (d.trainingBarriers?.length ?? 0) >= 3;

  if (poorSleep && lowEnergy) return "Recovery";
  if (manyNutritionIssues && lowNutrition) return "Nutrition";
  if (seated && lowSteps) return "Daily movement";
  if (motivationIssue) return "Consistency";
  if (hydrationIssue) return "Hydration";
  if (lowTraining && manyTrainingIssues) return "Training";
  return null;
}

function computeProfile(d: Partial<OnboardingData>): string {
  const f = d.selectedCoreFocus ?? d.coreFocus ?? "";
  const g = d.primaryGoal ?? "";
  const e = d.experienceLevel ?? "";
  if (e === "Competitive athlete") return "High-Performance Builder";
  if (f === "Recovery") return "Recovery Optimizer";
  if (f === "Nutrition") return "Nutrition Rebuilder";
  if (f === "Daily movement") return "Movement Starter";
  if (f === "Consistency") return "Consistency Builder";
  if (g === "Lose body fat") return "Fat Loss Builder";
  if (g === "Build muscle" || g === "Increase strength") return "Strength Builder";
  if (g === "Improve athletic performance")
    return e === "Advanced" || e === "Competitive athlete" ? "Performance Athlete" : "Balanced Athlete";
  if (g === "Improve general health" && e === "Complete beginner") return "Fitness Beginner";
  if (e === "Advanced") return "High-Performance Builder";
  return "Balanced Athlete";
}

function computePlan(d: Partial<OnboardingData>): StartingPlan {
  const focus = d.selectedCoreFocus ?? d.coreFocus ?? "Consistency";
  const dur = d.sessionDuration ?? "30 minutes";
  const styles = d.preferredTrainingStyles ?? [];
  const goal = d.primaryGoal ?? "";
  const training = `${dur} ${styles.length ? styles[0].toLowerCase() : "full-body strength"} session`;
  const nutrition =
    goal === "Lose body fat"
      ? "3 meals with protein — avoid snacks after 8pm"
      : goal === "Build muscle" || goal === "Increase strength"
      ? "Protein in every meal — target your bodyweight in grams"
      : "Quality protein source in each of 3 meals";
  const recovery =
    focus === "Recovery"
      ? "Stop all screen use 30 minutes before bed"
      : ["Under 5", "5–6"].includes(d.sleepHours ?? "")
      ? "Be in bed 30 minutes earlier than usual"
      : "5 minutes of stretching before sleep";
  const s = d.dailySteps ?? "";
  const movement =
    s === "Under 3,000"
      ? "Reach 5,000 steps today"
      : s === "3,000–5,000"
      ? "Reach 7,000 steps today"
      : s === "5,000–8,000"
      ? "Reach 8,000 steps today"
      : "Hit your 10,000 step target today";
  return { training, nutrition, recovery, movement };
}

function computeProtocol(d: Partial<OnboardingData>): WeekProtocol {
  const focus = d.selectedCoreFocus ?? d.coreFocus ?? "Consistency";
  const map: Record<string, WeekProtocol> = {
    Training: {
      main: "Complete every planned training session this week",
      supporting: ["Track nutrition daily", "Hit daily step target", "Log every session", "Aim for 7+ hours of sleep"],
    },
    Nutrition: {
      main: "Eat a quality protein source in every main meal for 7 days",
      supporting: ["Log every meal in Vital Sync", "Drink your full water target", "Complete planned training", "Avoid skipping meals"],
    },
    Recovery: {
      main: "Maintain the same sleep and wake time for 7 days",
      supporting: ["Complete planned training", "Hit hydration target daily", "No screens 30 min before bed", "Walk after one meal each day"],
    },
    Hydration: {
      main: "Hit your daily water target every single day",
      supporting: ["Log water intake daily", "Complete planned training", "Electrolytes on training days", "Track sleep quality"],
    },
    "Daily movement": {
      main: "Reach your daily step target every day this week",
      supporting: ["Walk every 2 hours", "Complete planned training", "5 min morning stretch", "Log all activity"],
    },
    Consistency: {
      main: "Show up for every planned session — no exceptions",
      supporting: ["Log every action in Vital Sync", "Protect your sleep window", "Eat enough protein daily", "Celebrate every check-in"],
    },
  };
  return map[focus] ?? map["Consistency"];
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function OptionCard({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.card, selected && styles.cardSelected]}>
      <Text style={[styles.cardText, selected && styles.cardTextSelected]}>{label}</Text>
      {selected && (
        <View style={styles.check}>
          <Feather name="check" size={13} color="#000" />
        </View>
      )}
    </Pressable>
  );
}

function RatingRow({
  value,
  onChange,
  low,
  high,
}: {
  value: number;
  onChange: (n: number) => void;
  low: string;
  high: string;
}) {
  const tap = (n: number) => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChange(n);
  };
  return (
    <View style={{ marginTop: 16 }}>
      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <Pressable key={n} onPress={() => tap(n)} style={[styles.ratingBtn, value === n && styles.ratingBtnOn]}>
            <Text style={[styles.ratingBtnTxt, value === n && styles.ratingBtnTxtOn]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.ratingLabels}>
        <Text style={styles.ratingLabel}>{low}</Text>
        <Text style={styles.ratingLabel}>{high}</Text>
      </View>
    </View>
  );
}

function StepFrame({
  label,
  question,
  sub,
  children,
}: {
  label: string;
  question: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <View>
      <Text style={styles.stepLabel}>{label}</Text>
      <Text style={styles.stepQuestion}>{question}</Text>
      {sub ? <Text style={styles.stepSub}>{sub}</Text> : null}
      <View style={styles.optionList}>{children}</View>
    </View>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const [step, setStep] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const [data, setData] = useState<Partial<OnboardingData>>({
    preferredTrainingStyles: [],
    trainingBarriers: [],
    nutritionBarriers: [],
    recoveryBarriers: [],
    nutritionConsistency: 5,
    energyLevel: 5,
  });

  const INPUT_STEPS = 14;
  const showProgress = step >= 1;
  const progress = step <= INPUT_STEPS ? (step - 1) / INPUT_STEPS : 1;

  useEffect(() => {
    void trackAnalyticsEvent("onboarding_started", {}, { platform: "mobile", screen: "onboarding" });
  }, []);

  const goTo = useCallback(
    (next: number) => {
      Animated.timing(fadeAnim, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
        setStep(next);
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      });
    },
    [fadeAnim]
  );

  const tap = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const next = useCallback(
    (override?: number) => {
      tap();
      const n = override ?? step + 1;
      setHistory((h) => [...h, step]);
      goTo(n);
    },
    [step, goTo]
  );

  const back = useCallback(() => {
    tap();
    if (history.length === 0) {
      return;
    }
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    goTo(prev);
  }, [history, goTo]);

  const patch = (update: Partial<OnboardingData>) => setData((d) => ({ ...d, ...update }));

  const toggle = (
    field: "preferredTrainingStyles" | "trainingBarriers" | "nutritionBarriers" | "recoveryBarriers",
    value: string,
    max: number
  ) => {
    tap();
    const arr = (data[field] as string[]) ?? [];
    const updated = arr.includes(value)
      ? arr.filter((v) => v !== value)
      : arr.length < max
      ? [...arr, value]
      : arr;
    patch({ [field]: updated } as Partial<OnboardingData>);
  };

  const onCoreFocusNext = () => {
    tap();
    const rec = computeBottleneck(data);
    if (rec && rec !== data.coreFocus) {
      patch({ recommendedCoreFocus: rec });
      setHistory((h) => [...h, step]);
      goTo(15);
    } else {
      const scf = data.coreFocus ?? "";
      const upd: Partial<OnboardingData> = {
        ...data,
        selectedCoreFocus: scf,
        recommendedCoreFocus: rec ?? scf,
        recommendationAccepted: false,
      };
      upd.profileName = computeProfile(upd);
      upd.startingPlan = computePlan(upd);
      upd.weekProtocol = computeProtocol(upd);
      setData(upd);
      setHistory((h) => [...h, step]);
      goTo(16);
    }
  };

  const onRecommendChoice = (keepOwn: boolean) => {
    tap();
    const scf = keepOwn ? (data.coreFocus ?? "") : (data.recommendedCoreFocus ?? "");
    const upd: Partial<OnboardingData> = { ...data, selectedCoreFocus: scf, recommendationAccepted: !keepOwn };
    upd.profileName = computeProfile(upd);
    upd.startingPlan = computePlan(upd);
    upd.weekProtocol = computeProtocol(upd);
    setData(upd);
    setHistory((h) => [...h, step]);
    goTo(16);
  };

  const finish = async () => {
    tap();
    await AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(data));
    void trackAnalyticsEvent("onboarding_completed", {
      goal: data.primaryGoal ? "selected" : "not_set",
      trainingStyle: data.selectedCoreFocus ? "selected" : "not_set",
    }, { platform: "mobile", screen: "onboarding" });
    router.replace("/(tabs)");
  };

  const finishQuickStart = async () => {
    tap();
    const quickStartData: Partial<OnboardingData> = {
      coreFocus: "Consistency",
      selectedCoreFocus: "Consistency",
      recommendedCoreFocus: "Consistency",
      recommendationAccepted: false,
      profileName: "Consistency Builder",
    };
    quickStartData.startingPlan = computePlan(quickStartData);
    quickStartData.weekProtocol = computeProtocol(quickStartData);
    await AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(quickStartData));
    void trackAnalyticsEvent("onboarding_completed", {
      goal: "skipped",
      trainingStyle: "skipped",
    }, { platform: "mobile", screen: "onboarding" });
    router.replace("/(tabs)");
  };

  const canContinue = (() => {
    switch (step) {
      case 1: return !!data.primaryGoal;
      case 2: return !!data.experienceLevel;
      case 3: return !!data.trainingDays;
      case 4: return !!data.sessionDuration;
      case 5: return (data.preferredTrainingStyles?.length ?? 0) > 0;
      case 6: return (data.trainingBarriers?.length ?? 0) > 0;
      case 7: return !!data.dailyActivityLevel;
      case 8: return !!data.dailySteps;
      case 9: return (data.nutritionBarriers?.length ?? 0) > 0;
      case 11: return (data.recoveryBarriers?.length ?? 0) > 0;
      case 12: return !!data.sleepHours;
      case 14: return !!data.coreFocus;
      default: return true;
    }
  })();

  // ── Step content ─────────────────────────────────────────────────────────────

  function renderContent() {
    switch (step) {
      // ── 0: Welcome ────────────────────────────────────────────────────────────
      case 0:
        return (
          <View style={styles.welcomeWrap}>
            <View style={styles.logoRing}>
              <Text style={styles.logoText}>VS</Text>
            </View>
            <Text style={styles.welcomeTitle}>{"LET'S BUILD\nYOUR BODY\nPROFILE."}</Text>
            <Text style={styles.welcomeSub}>
              Your training, nutrition, movement, and recovery all work together. Answer honestly so Vital Sync can build the right system for you.
            </Text>
            <Pressable onPress={() => next()} style={styles.beginBtn}>
              <Text style={styles.beginBtnText}>BEGIN ASSESSMENT</Text>
            </Pressable>
            <Pressable
              testID="skip-assessment-btn"
              accessibilityRole="button"
              accessibilityLabel="Skip assessment and start today's mission"
              onPress={finishQuickStart}
              style={styles.skipBtn}
            >
              <Text style={styles.skipBtnText}>SKIP ASSESSMENT</Text>
            </Pressable>
            <Text style={styles.timeTxt}>Takes about 60 seconds · Personalize later</Text>
          </View>
        );

      // ── 1: Primary goal ───────────────────────────────────────────────────────
      case 1:
        return (
          <StepFrame label="PRIMARY OBJECTIVE" question={"WHAT ARE YOU\nTRAINING FOR?"}>
            {["Lose body fat", "Build muscle", "Increase strength", "Improve athletic performance", "Improve general health", "Increase daily energy", "Build fitness consistency"].map((o) => (
              <OptionCard key={o} label={o} selected={data.primaryGoal === o} onPress={() => patch({ primaryGoal: o })} />
            ))}
          </StepFrame>
        );

      // ── 2: Experience ─────────────────────────────────────────────────────────
      case 2:
        return (
          <StepFrame label="EXPERIENCE LEVEL" question={"WHERE ARE YOU\nSTARTING FROM?"}>
            {["Complete beginner", "Beginner", "Intermediate", "Advanced", "Competitive athlete"].map((o) => (
              <OptionCard key={o} label={o} selected={data.experienceLevel === o} onPress={() => patch({ experienceLevel: o })} />
            ))}
          </StepFrame>
        );

      // ── 3: Training days ──────────────────────────────────────────────────────
      case 3:
        return (
          <StepFrame label="TRAINING CAPACITY" question={"HOW MANY DAYS CAN YOU\nREALISTICALLY TRAIN?"}>
            {["2 days", "3 days", "4 days", "5 days", "6 days", "Every day"].map((o) => (
              <OptionCard key={o} label={o} selected={data.trainingDays === o} onPress={() => patch({ trainingDays: o })} />
            ))}
          </StepFrame>
        );

      // ── 4: Session duration ───────────────────────────────────────────────────
      case 4:
        return (
          <StepFrame label="SESSION LENGTH" question={"HOW MUCH TIME CAN\nYOU GIVE EACH SESSION?"}>
            {["15 minutes", "30 minutes", "45 minutes", "60 minutes", "More than 60 minutes"].map((o) => (
              <OptionCard key={o} label={o} selected={data.sessionDuration === o} onPress={() => patch({ sessionDuration: o })} />
            ))}
          </StepFrame>
        );

      // ── 5: Training styles ────────────────────────────────────────────────────
      case 5:
        return (
          <StepFrame label="TRAINING PREFERENCE" question={"WHICH TRAINING WOULD\nYOU ACTUALLY ENJOY?"} sub="Select up to 2">
            {["Strength training", "Bodybuilding", "Boxing", "Running", "HIIT", "Calisthenics", "Cycling", "Swimming", "Walking", "Team sports", "Home workouts"].map((o) => (
              <OptionCard
                key={o}
                label={o}
                selected={(data.preferredTrainingStyles ?? []).includes(o)}
                onPress={() => toggle("preferredTrainingStyles", o, 2)}
              />
            ))}
          </StepFrame>
        );

      // ── 6: Training barriers ──────────────────────────────────────────────────
      case 6:
        return (
          <StepFrame label="TRAINING BARRIERS" question={"WHAT USUALLY STOPS\nYOUR PROGRESS?"} sub="Select up to 3">
            {["I lose motivation", "I change programs too often", "I do not know what to do", "I lack time", "I skip difficult sessions", "I train inconsistently", "I get bored", "I feel too tired", "I struggle with pain or soreness", "I have limited equipment"].map((o) => (
              <OptionCard
                key={o}
                label={o}
                selected={(data.trainingBarriers ?? []).includes(o)}
                onPress={() => toggle("trainingBarriers", o, 3)}
              />
            ))}
          </StepFrame>
        );

      // ── 7: Daily activity ─────────────────────────────────────────────────────
      case 7:
        return (
          <StepFrame label="DAILY MOVEMENT" question={"HOW ACTIVE IS\nYOUR NORMAL DAY?"}>
            {["Mostly sitting", "Some walking", "Moderately active", "Very active", "Physically demanding work"].map((o) => (
              <OptionCard key={o} label={o} selected={data.dailyActivityLevel === o} onPress={() => patch({ dailyActivityLevel: o })} />
            ))}
          </StepFrame>
        );

      // ── 8: Daily steps ────────────────────────────────────────────────────────
      case 8:
        return (
          <StepFrame label="DAILY STEPS" question={"HOW MANY STEPS DO\nYOU USUALLY GET?"}>
            {["Under 3,000", "3,000–5,000", "5,000–8,000", "8,000–10,000", "More than 10,000", "I do not know"].map((o) => (
              <OptionCard key={o} label={o} selected={data.dailySteps === o} onPress={() => patch({ dailySteps: o })} />
            ))}
          </StepFrame>
        );

      // ── 9: Nutrition barriers ─────────────────────────────────────────────────
      case 9:
        return (
          <StepFrame label="NUTRITION PATTERNS" question={"WHICH NUTRITION PROBLEMS\nSOUND MOST LIKE YOU?"} sub="Select up to 3">
            {["I skip meals", "I snack too often", "I eat out regularly", "I struggle with portion control", "I overeat at night", "I drink too many calories", "I do not eat enough protein", "I follow plans for only a few days", "I do not know what to eat", "My eating changes on weekends"].map((o) => (
              <OptionCard
                key={o}
                label={o}
                selected={(data.nutritionBarriers ?? []).includes(o)}
                onPress={() => toggle("nutritionBarriers", o, 3)}
              />
            ))}
          </StepFrame>
        );

      // ── 10: Nutrition consistency ─────────────────────────────────────────────
      case 10:
        return (
          <StepFrame label="NUTRITION CONSISTENCY" question={"HOW CONSISTENT IS\nYOUR NUTRITION?"}>
            <RatingRow
              value={data.nutritionConsistency ?? 5}
              onChange={(n) => patch({ nutritionConsistency: n })}
              low="No structure"
              high="Very consistent"
            />
          </StepFrame>
        );

      // ── 11: Recovery barriers ─────────────────────────────────────────────────
      case 11:
        return (
          <StepFrame label="RECOVERY BARRIERS" question={"WHAT IS HOLDING BACK\nYOUR RECOVERY?"} sub="Select up to 3">
            {["Poor sleep", "High stress", "Inconsistent bedtime", "Too much screen time at night", "Poor hydration", "Frequent soreness", "No rest days", "Training too hard", "Low energy", "Busy schedule"].map((o) => (
              <OptionCard
                key={o}
                label={o}
                selected={(data.recoveryBarriers ?? []).includes(o)}
                onPress={() => toggle("recoveryBarriers", o, 3)}
              />
            ))}
          </StepFrame>
        );

      // ── 12: Sleep ─────────────────────────────────────────────────────────────
      case 12:
        return (
          <StepFrame label="SLEEP QUALITY" question={"HOW MANY HOURS DO\nYOU USUALLY SLEEP?"}>
            {["Under 5", "5–6", "6–7", "7–8", "More than 8"].map((o) => (
              <OptionCard key={o} label={o} selected={data.sleepHours === o} onPress={() => patch({ sleepHours: o })} />
            ))}
          </StepFrame>
        );

      // ── 13: Energy ────────────────────────────────────────────────────────────
      case 13:
        return (
          <StepFrame label="ENERGY LEVELS" question={"HOW WOULD YOU RATE\nYOUR DAILY ENERGY?"}>
            <RatingRow
              value={data.energyLevel ?? 5}
              onChange={(n) => patch({ energyLevel: n })}
              low="Exhausted"
              high="High energy"
            />
          </StepFrame>
        );

      // ── 14: Core focus ────────────────────────────────────────────────────────
      case 14:
        return (
          <StepFrame
            label="CORE FOCUS"
            question={"WHICH AREA WOULD CREATE\nTHE BIGGEST CHANGE?"}
            sub="You can improve everything over time — pick one to start"
          >
            {["Training", "Nutrition", "Recovery", "Hydration", "Daily movement", "Consistency"].map((o) => (
              <OptionCard key={o} label={o} selected={data.coreFocus === o} onPress={() => patch({ coreFocus: o })} />
            ))}
          </StepFrame>
        );

      // ── 15: Recommendation ────────────────────────────────────────────────────
      case 15: {
        const userChoice = data.coreFocus ?? "";
        const recChoice = data.recommendedCoreFocus ?? "";
        return (
          <View>
            <Text style={styles.eyebrow}>PERFORMANCE SCAN</Text>
            <Text style={styles.bigTitle}>{"YOUR ANSWERS POINT TO\nA DIFFERENT BOTTLENECK."}</Text>
            <View style={styles.recRow}>
              <View style={styles.recBox}>
                <Text style={styles.recBoxEyebrow}>YOUR CHOICE</Text>
                <Text style={styles.recBoxValue}>{userChoice}</Text>
              </View>
              <Feather name="arrow-right" size={18} color={MUTED} />
              <View style={[styles.recBox, styles.recBoxGreen]}>
                <Text style={[styles.recBoxEyebrow, { color: G }]}>VITAL SYNC SUGGESTS</Text>
                <Text style={[styles.recBoxValue, { color: G }]}>{recChoice}</Text>
              </View>
            </View>
            <Text style={styles.recExplain}>
              Based on your sleep, energy, and recovery answers, <Text style={{ color: G, fontWeight: "700" }}>{recChoice}</Text> may be the area that creates the fastest improvement for you right now. You can always adjust this later.
            </Text>
            <Pressable onPress={() => onRecommendChoice(false)} style={[styles.continueBtn, { marginBottom: 10 }]}>
              <Text style={styles.continueBtnText}>USE VITAL SYNC'S RECOMMENDATION</Text>
            </Pressable>
            <Pressable onPress={() => onRecommendChoice(true)} style={styles.ghostBtn}>
              <Text style={styles.ghostBtnText}>KEEP MY CHOICE</Text>
            </Pressable>
          </View>
        );
      }

      // ── 16: Profile result ────────────────────────────────────────────────────
      case 16: {
        const profile = data.profileName ?? computeProfile(data);
        const mainBottleneck =
          data.recoveryBarriers?.[0] ?? data.trainingBarriers?.[0] ?? data.nutritionBarriers?.[0] ?? "Consistency";
        return (
          <View>
            <Text style={styles.eyebrow}>YOUR VITAL SYNC PROFILE</Text>
            <Text style={styles.profileName}>{profile.toUpperCase()}</Text>
            <View style={styles.profileCard}>
              {[
                { label: "Primary Goal", value: data.primaryGoal ?? "" },
                { label: "Core Focus", value: data.selectedCoreFocus ?? "" },
                { label: "Training Capacity", value: `${data.trainingDays ?? ""} per week` },
                { label: "Main Bottleneck", value: mainBottleneck },
              ].map((row, i) => (
                <View key={row.label}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.profileRow}>
                    <Text style={styles.profileRowLabel}>{row.label}</Text>
                    <Text style={styles.profileRowValue}>{row.value}</Text>
                  </View>
                </View>
              ))}
            </View>
            <View style={styles.startingCard}>
              <Text style={styles.startingCardLabel}>RECOMMENDED STARTING POINT</Text>
              <Text style={styles.startingCardText}>
                Build a repeatable {(data.selectedCoreFocus ?? "").toLowerCase()} routine before increasing training volume or complexity.
              </Text>
            </View>
            <Pressable onPress={() => next()} style={[styles.continueBtn, { marginTop: 8 }]}>
              <Text style={styles.continueBtnText}>CONTINUE</Text>
            </Pressable>
          </View>
        );
      }

      // ── 17: Starting plan ─────────────────────────────────────────────────────
      case 17: {
        const plan = data.startingPlan ?? computePlan(data);
        const items: { label: string; icon: React.ComponentProps<typeof Feather>["name"]; value: string }[] = [
          { label: "TODAY'S TRAINING", icon: "zap", value: plan.training },
          { label: "TODAY'S NUTRITION TARGET", icon: "target", value: plan.nutrition },
          { label: "TODAY'S RECOVERY ACTION", icon: "moon", value: plan.recovery },
          { label: "TODAY'S MOVEMENT GOAL", icon: "trending-up", value: plan.movement },
        ];
        return (
          <View>
            <Text style={styles.eyebrow}>TODAY'S PLAN</Text>
            <Text style={styles.bigTitle}>{"YOUR STARTING\nPLAN"}</Text>
            {items.map((item) => (
              <View key={item.label} style={styles.planCard}>
                <View style={styles.planCardHeader}>
                  <Feather name={item.icon} size={13} color={G} />
                  <Text style={styles.planCardLabel}>{item.label}</Text>
                </View>
                <Text style={styles.planCardValue}>{item.value}</Text>
              </View>
            ))}
            <Pressable onPress={() => next()} style={[styles.continueBtn, { marginTop: 16 }]}>
              <Text style={styles.continueBtnText}>CONTINUE</Text>
            </Pressable>
          </View>
        );
      }

      // ── 18: 7-day protocol ────────────────────────────────────────────────────
      case 18: {
        const protocol = data.weekProtocol ?? computeProtocol(data);
        return (
          <View>
            <Text style={styles.eyebrow}>FIRST WEEK</Text>
            <Text style={styles.bigTitle}>{"YOUR FIRST\n7 DAYS"}</Text>
            <Text style={styles.protocolIntro}>
              {"Week 1 is not about doing everything.\nIt is about proving what you can repeat."}
            </Text>
            <View style={[styles.planCard, styles.planCardHighlight]}>
              <Text style={styles.planCardLabel}>MAIN DAILY ACTION</Text>
              <Text style={styles.mainActionValue}>{protocol.main}</Text>
            </View>
            <Text style={[styles.eyebrow, { marginTop: 20, marginBottom: 12 }]}>SUPPORTING ACTIONS</Text>
            {protocol.supporting.map((s, i) => (
              <View key={i} style={styles.supportRow}>
                <View style={styles.supportDot} />
                <Text style={styles.supportText}>{s}</Text>
              </View>
            ))}
            <Pressable onPress={() => next()} style={[styles.continueBtn, { marginTop: 24 }]}>
              <Text style={styles.continueBtnText}>CONTINUE</Text>
            </Pressable>
          </View>
        );
      }

      // ── 19: Activation ────────────────────────────────────────────────────────
      case 19:
        return (
          <View style={styles.activationWrap}>
            <View style={styles.activationGlow} pointerEvents="none" />
            <Text style={[styles.eyebrow, { color: G }]}>VITAL SYNC</Text>
            <Text style={styles.activationTitle}>{"YOUR PLAN\nIS READY."}</Text>
            <View style={styles.activationCard}>
              <View style={styles.activationRow}>
                <Text style={styles.activationLabel}>Profile</Text>
                <Text style={styles.activationValue}>{data.profileName ?? computeProfile(data)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.activationRow}>
                <Text style={styles.activationLabel}>Core Focus</Text>
                <Text style={[styles.activationValue, { color: G }]}>{data.selectedCoreFocus ?? ""}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.activationRow}>
                <Text style={styles.activationLabel}>Week 1 Plan</Text>
                <Text style={styles.activationValue}>7 days</Text>
              </View>
            </View>
            <Text style={styles.mantra}>
              {"The goal is not to do everything at once.\nThe goal is to improve the right thing first."}
            </Text>
            <Pressable onPress={finish} style={styles.startBtn}>
              <Text style={styles.startBtnText}>START DAY 1</Text>
            </Pressable>
          </View>
        );

      default:
        return null;
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.root, { backgroundColor: BG }]}>
      {/* Progress bar */}
      {showProgress && (
        <View style={[styles.progressTrack, { top: insets.top }]}>
          <View style={[styles.progressFill, { width: `${Math.round(Math.max(0, progress) * 100)}%` as any }]} />
        </View>
      )}

      {/* Back button */}
      {step > 0 && step < 19 && (
        <Pressable onPress={back} style={[styles.backBtn, { top: insets.top + 14 }]} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={TEXT} />
        </Pressable>
      )}

      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        <ScrollView
          ref={scrollRef}
          key={step}
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: step === 0 ? insets.top + 48 : insets.top + 72,
              paddingBottom: insets.bottom + 48,
            },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {renderContent()}

          {/* Continue button for data input steps */}
          {step >= 1 && step <= 14 && (
            <Pressable
              onPress={step === 14 ? onCoreFocusNext : () => next()}
              disabled={!canContinue}
              style={[styles.continueBtn, { marginTop: 28 }, !canContinue && styles.continueBtnOff]}
            >
              <Text style={[styles.continueBtnText, !canContinue && { color: MUTED }]}>CONTINUE</Text>
            </Pressable>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  progressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: BORDER,
    zIndex: 10,
  },
  progressFill: { height: "100%", backgroundColor: G },

  backBtn: { position: "absolute", left: 20, zIndex: 10, padding: 4 },

  scroll: { paddingHorizontal: 22 },

  // ── Welcome ──────────────────────────────────────────────────────────────────
  welcomeWrap: { alignItems: "center" },
  logoRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: G_RING,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 36,
    backgroundColor: G_DIM,
  },
  logoText: { fontSize: 24, fontWeight: "900", color: G, fontFamily: "Inter_700Bold" },
  welcomeTitle: {
    fontSize: 36,
    fontWeight: "900",
    color: TEXT,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    letterSpacing: -1,
    lineHeight: 42,
    marginBottom: 20,
  },
  welcomeSub: {
    fontSize: 14,
    color: MUTED,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 44,
    maxWidth: 310,
  },
  beginBtn: {
    backgroundColor: G,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 52,
    marginBottom: 18,
  },
  beginBtnText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#000",
    fontFamily: "Inter_700Bold",
    letterSpacing: 2,
  },
  timeTxt: { fontSize: 11, color: MUTED, letterSpacing: 0.5 },
  skipBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  skipBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: MUTED,
    letterSpacing: 1.8,
  },

  // ── Step frame ───────────────────────────────────────────────────────────────
  stepLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: MUTED,
    letterSpacing: 3,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  stepQuestion: {
    fontSize: 28,
    fontWeight: "900",
    color: TEXT,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  stepSub: { fontSize: 11, color: MUTED, marginTop: 8, letterSpacing: 0.2 },
  optionList: { marginTop: 20, gap: 8 },

  // ── Option card ──────────────────────────────────────────────────────────────
  card: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingVertical: 17,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardSelected: { backgroundColor: G_DIM, borderColor: G_RING },
  cardText: { fontSize: 15, color: TEXT, fontWeight: "600" },
  cardTextSelected: { color: G, fontWeight: "700" },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: G,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Rating ───────────────────────────────────────────────────────────────────
  ratingRow: { flexDirection: "row", gap: 4 },
  ratingBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    alignItems: "center",
    justifyContent: "center",
  },
  ratingBtnOn: { backgroundColor: G, borderColor: G },
  ratingBtnTxt: { fontSize: 14, fontWeight: "700", color: MUTED },
  ratingBtnTxtOn: { color: "#000", fontWeight: "900" },
  ratingLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  ratingLabel: { fontSize: 10, color: MUTED },

  // ── Continue button ──────────────────────────────────────────────────────────
  continueBtn: { backgroundColor: G, borderRadius: 16, paddingVertical: 20, alignItems: "center" },
  continueBtnOff: { backgroundColor: BORDER, opacity: 0.5 },
  continueBtnText: { fontSize: 14, fontWeight: "900", color: "#000", fontFamily: "Inter_700Bold", letterSpacing: 2 },
  ghostBtn: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
  },
  ghostBtnText: { fontSize: 13, fontWeight: "700", color: MUTED, letterSpacing: 1.5 },

  // ── Shared result eyebrow/title ───────────────────────────────────────────────
  eyebrow: {
    fontSize: 9,
    fontWeight: "900",
    color: MUTED,
    letterSpacing: 3,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  bigTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: TEXT,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    lineHeight: 34,
    marginBottom: 24,
  },

  // ── Recommendation (step 15) ─────────────────────────────────────────────────
  recRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
  recBox: {
    flex: 1,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 14,
  },
  recBoxGreen: { borderColor: G_RING, backgroundColor: G_DIM },
  recBoxEyebrow: {
    fontSize: 8,
    color: MUTED,
    fontWeight: "900",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  recBoxValue: { fontSize: 14, fontWeight: "900", color: TEXT, fontFamily: "Inter_700Bold" },
  recExplain: { fontSize: 13, color: MUTED, lineHeight: 21, marginBottom: 28 },

  // ── Profile result (step 16) ─────────────────────────────────────────────────
  profileName: {
    fontSize: 32,
    fontWeight: "900",
    color: G,
    fontFamily: "Inter_700Bold",
    letterSpacing: -1,
    lineHeight: 38,
    marginBottom: 20,
  },
  profileCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
  },
  profileRow: { paddingVertical: 4 },
  profileRowLabel: { fontSize: 9, color: MUTED, fontWeight: "900", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  profileRowValue: { fontSize: 15, color: TEXT, fontWeight: "700" },
  divider: { height: 1, backgroundColor: BORDER, marginVertical: 14 },
  startingCard: {
    backgroundColor: G_DIM,
    borderWidth: 1,
    borderColor: G_RING,
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
  },
  startingCardLabel: { fontSize: 9, color: G, fontWeight: "900", letterSpacing: 2, textTransform: "uppercase", marginBottom: 6 },
  startingCardText: { fontSize: 13, color: TEXT, lineHeight: 20 },

  // ── Plan (step 17) ────────────────────────────────────────────────────────────
  planCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  planCardHighlight: { borderColor: G_RING, backgroundColor: G_DIM },
  planCardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  planCardLabel: { fontSize: 9, color: G, fontWeight: "900", letterSpacing: 2, textTransform: "uppercase" },
  planCardValue: { fontSize: 14, color: TEXT, fontWeight: "600", lineHeight: 20 },
  mainActionValue: { fontSize: 16, color: TEXT, fontWeight: "700", fontFamily: "Inter_700Bold", lineHeight: 24 },

  // ── Protocol (step 18) ────────────────────────────────────────────────────────
  protocolIntro: { fontSize: 13, color: MUTED, lineHeight: 21, marginBottom: 20 },
  supportRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 14 },
  supportDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: G, marginTop: 6 },
  supportText: { fontSize: 14, color: TEXT, fontWeight: "600", flex: 1, lineHeight: 21 },

  // ── Activation (step 19) ──────────────────────────────────────────────────────
  activationWrap: { paddingTop: 16 },
  activationGlow: {
    position: "absolute",
    top: -60,
    left: "50%",
    marginLeft: -150,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(0,230,71,0.06)",
  },
  activationTitle: {
    fontSize: 44,
    fontWeight: "900",
    color: TEXT,
    fontFamily: "Inter_700Bold",
    letterSpacing: -1.5,
    lineHeight: 50,
    marginBottom: 32,
  },
  activationCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 18,
    padding: 24,
    marginBottom: 28,
  },
  activationRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  activationLabel: { fontSize: 13, color: MUTED, fontWeight: "600" },
  activationValue: { fontSize: 14, color: TEXT, fontWeight: "900", fontFamily: "Inter_700Bold" },
  mantra: { fontSize: 14, color: MUTED, textAlign: "center", lineHeight: 22, marginBottom: 36 },
  startBtn: { backgroundColor: G, borderRadius: 16, paddingVertical: 22, alignItems: "center" },
  startBtnText: { fontSize: 16, fontWeight: "900", color: "#000", fontFamily: "Inter_700Bold", letterSpacing: 2.5 },
});
