import React, { useState } from "react";
import {
  ScrollView, View, Text, Pressable, TextInput, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetRecovery, useUpdateRecovery, useCompleteMobilityMission,
  useGetWaterStatus, useGetAlignment,
  getGetRecoveryQueryKey, getGetAlignmentQueryKey, getGetStatsQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const SLEEP_QUICK = [5, 6, 7, 8, 9];

const MORNING_FEELS = [
  { value: "fresh",    label: "Fresh",    emoji: "⚡", color: "#00e647",  border: "rgba(0,230,71,0.5)",     bg: "rgba(0,230,71,0.1)"     },
  { value: "good",     label: "Good",     emoji: "💪", color: "#60a5fa",  border: "rgba(96,165,250,0.5)",   bg: "rgba(96,165,250,0.1)"   },
  { value: "average",  label: "Average",  emoji: "😐", color: "#facc15",  border: "rgba(250,204,21,0.5)",   bg: "rgba(250,204,21,0.1)"   },
  { value: "exhausted",label: "Exhausted",emoji: "😴", color: "#f87171",  border: "rgba(248,113,113,0.5)",  bg: "rgba(248,113,113,0.1)"  },
] as const;

// energy: low=bad, normal=ok, high=good
const ENERGY_OPTIONS = [
  { value: "low",    label: "Low",    color: "#f87171", border: "rgba(248,113,113,0.5)", bg: "rgba(248,113,113,0.1)" },
  { value: "normal", label: "Normal", color: "#60a5fa", border: "rgba(96,165,250,0.5)",  bg: "rgba(96,165,250,0.1)"  },
  { value: "high",   label: "High",   color: "#00e647", border: "rgba(0,230,71,0.5)",    bg: "rgba(0,230,71,0.1)"    },
] as const;

// soreness / stress: low=good, high=bad
const SORENESS_OPTIONS = [
  { value: "low",      label: "Low",      color: "#00e647", border: "rgba(0,230,71,0.5)",    bg: "rgba(0,230,71,0.1)"    },
  { value: "moderate", label: "Moderate", color: "#facc15", border: "rgba(250,204,21,0.5)",  bg: "rgba(250,204,21,0.1)"  },
  { value: "high",     label: "High",     color: "#f87171", border: "rgba(248,113,113,0.5)", bg: "rgba(248,113,113,0.1)" },
] as const;

const STRESS_OPTIONS = [
  { value: "low",      label: "Low",      color: "#00e647", border: "rgba(0,230,71,0.5)",    bg: "rgba(0,230,71,0.1)"    },
  { value: "moderate", label: "Moderate", color: "#facc15", border: "rgba(250,204,21,0.5)",  bg: "rgba(250,204,21,0.1)"  },
  { value: "high",     label: "High",     color: "#f87171", border: "rgba(248,113,113,0.5)", bg: "rgba(248,113,113,0.1)" },
] as const;

type OptionDef = { value: string; label: string; color: string; border: string; bg: string };

function TriPicker({
  title, options, selected, onSelect, disabled, colors,
}: {
  title: string;
  options: readonly OptionDef[];
  selected: string | null | undefined;
  onSelect: (v: string) => void;
  disabled?: boolean;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={{ marginBottom: 14, paddingHorizontal: 16 }}>
      <View style={{
        backgroundColor: colors.card, borderWidth: 1,
        borderColor: colors.border, borderRadius: 14, padding: 16, gap: 10,
      }}>
        <Text style={{
          fontFamily: "Inter_700Bold", fontSize: 13, color: colors.foreground,
          letterSpacing: 2, textTransform: "uppercase",
        }}>{title}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {options.map(opt => {
            const sel = selected === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[
                  {
                    flex: 1, borderWidth: 1.5, borderRadius: 10,
                    paddingVertical: 12, alignItems: "center", gap: 4,
                  },
                  sel
                    ? { borderColor: opt.border, backgroundColor: opt.bg }
                    : { borderColor: colors.border },
                ]}
                onPress={() => onSelect(opt.value)}
                disabled={disabled}
              >
                <Text style={{
                  fontFamily: "Inter_700Bold", fontSize: 10,
                  color: sel ? opt.color : colors.mutedForeground,
                  letterSpacing: 1, textTransform: "uppercase",
                }}>{opt.label}</Text>
                {sel && <Feather name="check-circle" size={10} color={opt.color} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function RecoveryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const queryClient = useQueryClient();

  const { data: recovery, isLoading } = useGetRecovery();
  const { data: water } = useGetWaterStatus();
  const { data: alignment } = useGetAlignment();
  const updateRecovery = useUpdateRecovery();
  const completeMobility = useCompleteMobilityMission();

  const [sleepInput, setSleepInput] = useState("");
  const [savingSleep, setSavingSleep] = useState(false);

  const s = makeStyles(colors);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetRecoveryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
  };

  const handleFeel = (feel: string) => {
    if (recovery?.morningFeel === feel) return;
    updateRecovery.mutate({ data: { morningFeel: feel } as any }, {
      onSuccess: () => {
        invalidate();
        void trackAnalyticsEvent("recovery_checkin_completed", { completedFields: 1 }, { platform: "mobile", screen: "recovery" });
      },
    });
  };

  const handleField = (field: string, value: string) => {
    updateRecovery.mutate({ data: { [field]: value } as any }, {
      onSuccess: () => {
        invalidate();
        void trackAnalyticsEvent("recovery_checkin_completed", { completedFields: 1 }, { platform: "mobile", screen: "recovery" });
      },
    });
  };

  const handleSleep = (hours: number) => {
    setSavingSleep(true);
    updateRecovery.mutate({ data: { sleepHours: hours } }, {
      onSuccess: () => {
        invalidate(); setSleepInput(""); setSavingSleep(false);
        void trackAnalyticsEvent("recovery_checkin_completed", { completedFields: 1 }, { platform: "mobile", screen: "recovery" });
      },
      onError: () => setSavingSleep(false),
    });
  };

  const handleMobility = () => {
    completeMobility.mutate(undefined, { onSuccess: invalidate });
  };

  // v2 scores
  const alignmentScore  = (alignment as any)?.alignmentScore  ?? alignment?.futureAlignmentScore ?? 0;
  const nutritionScore  = (alignment as any)?.nutritionScore  ?? alignment?.nutritionScore       ?? 0;
  const recoveryScoreV2 = (alignment as any)?.recoveryScore   as number | null | undefined;
  const recoveryScore   = recoveryScoreV2 ?? recovery?.recoveryScore ?? 0;

  const recoveryState = (recovery as any)?.recoveryState as string | null | undefined;
  const energy   = (recovery as any)?.energy   as string | null | undefined;
  const soreness = (recovery as any)?.soreness as string | null | undefined;
  const stress   = (recovery as any)?.stress   as string | null | undefined;

  const stateColor =
    recoveryState === "READY"         ? "#00e647" :
    recoveryState === "NORMAL"        ? "#60a5fa" :
    recoveryState === "RECOVER"       ? "#facc15" :
    recoveryState === "LOW_READINESS" ? "#f87171" : colors.mutedForeground;

  const waterPct = water?.percentage ?? 0;

  if (isLoading) {
    return (
      <View style={[s.loading, { paddingTop: topPad + 60 }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={s.loadingText}>LOADING RECOVERY DATA...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: botPad + 100 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={s.navHeader}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={18} color={colors.foreground} />
          <Text style={s.backBtnText}>BACK</Text>
        </Pressable>
      </View>

      <View style={s.titleRow}>
        <Feather name="heart" size={22} color={colors.primary} />
        <Text style={s.screenTitle}>RECOVERY</Text>
        {recoveryState && (
          <View style={[s.stateBadge, { borderColor: stateColor + "66", backgroundColor: stateColor + "1a" }]}>
            <Text style={[s.stateBadgeText, { color: stateColor }]}>
              {recoveryState.replace("_", " ")}
            </Text>
          </View>
        )}
      </View>
      <Text style={s.subtitle}>DAILY RESTORATION PROTOCOL</Text>

      {/* Score cards */}
      <View style={s.section}>
        <View style={s.scoreRow}>
          {[
            { label: "ALIGNMENT",  score: alignmentScore, color: colors.primary },
            { label: "NUTRITION",  score: nutritionScore ?? 0, color: "#facc15" },
            { label: "RECOVERY",   score: recoveryScore, color: "#60a5fa" },
          ].map(ring => (
            <View key={ring.label} style={s.scoreCard}>
              <Text style={[s.scoreValue, { color: ring.color }]}>{ring.score}</Text>
              <Text style={s.scoreLabel}>{ring.label}</Text>
              <View style={s.scoreTrack}>
                <View style={[s.scoreFill, { width: `${ring.score}%` as any, backgroundColor: ring.color }]} />
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Morning feel */}
      <View style={s.section}>
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Feather name="sun" size={16} color="#facc15" />
            <Text style={s.cardTitle}>MORNING FEEL</Text>
          </View>
          <Text style={s.cardSub}>Overall feeling today</Text>
          <View style={s.feelGrid}>
            {MORNING_FEELS.map(f => {
              const selected = recovery?.morningFeel === f.value;
              return (
                <Pressable
                  key={f.value}
                  style={[
                    s.feelBtn,
                    selected
                      ? { borderColor: f.border, backgroundColor: f.bg }
                      : { borderColor: colors.border },
                  ]}
                  onPress={() => handleFeel(f.value)}
                  disabled={updateRecovery.isPending}
                >
                  <Text style={s.feelEmoji}>{f.emoji}</Text>
                  <Text style={[s.feelLabel, selected && { color: f.color }]}>{f.label.toUpperCase()}</Text>
                  {selected && <Feather name="check-circle" size={12} color={f.color} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Sleep */}
      <View style={s.section}>
        <View style={s.card}>
          <View style={s.cardHeaderRow}>
            <View style={s.cardHeader}>
              <Feather name="moon" size={16} color="#60a5fa" />
              <Text style={[s.cardTitle, { color: "#60a5fa" }]}>SLEEP</Text>
            </View>
            {recovery?.sleepHours != null && (
              <Text style={s.sleepLogged}>{recovery.sleepHours}h <Text style={s.sleepLoggedLabel}>logged</Text></Text>
            )}
          </View>
          <Text style={s.cardSub}>Hours slept last night</Text>
          <View style={s.sleepBtns}>
            {SLEEP_QUICK.map(h => (
              <Pressable
                key={h}
                style={[
                  s.sleepBtn,
                  recovery?.sleepHours === h
                    ? { borderColor: "#60a5fa", backgroundColor: "rgba(96,165,250,0.2)" }
                    : { borderColor: colors.border },
                ]}
                onPress={() => handleSleep(h)}
                disabled={savingSleep}
              >
                <Text style={[s.sleepBtnText, recovery?.sleepHours === h && { color: "#60a5fa" }]}>{h}h</Text>
              </Pressable>
            ))}
            <TextInput
              style={s.sleepInput}
              value={sleepInput}
              onChangeText={setSleepInput}
              placeholder="Custom"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad"
              onSubmitEditing={() => { if (sleepInput) handleSleep(parseFloat(sleepInput)); }}
            />
          </View>
          {recovery?.sleepHours != null && (
            <View style={{ marginTop: 10 }}>
              <View style={s.sleepScoreRow}>
                <Text style={s.sleepScoreLabel}>SLEEP SCORE</Text>
                <Text style={s.sleepScoreValue}>{Math.min(100, Math.round((recovery.sleepHours / 8) * 100))}%</Text>
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${Math.min(100, (recovery.sleepHours / 8) * 100)}%` as any, backgroundColor: "#60a5fa" }]} />
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Energy */}
      <TriPicker
        title="ENERGY"
        options={ENERGY_OPTIONS}
        selected={energy}
        onSelect={v => handleField("energy", v)}
        disabled={updateRecovery.isPending}
        colors={colors}
      />

      {/* Soreness */}
      <TriPicker
        title="MUSCLE SORENESS"
        options={SORENESS_OPTIONS}
        selected={soreness}
        onSelect={v => handleField("soreness", v)}
        disabled={updateRecovery.isPending}
        colors={colors}
      />

      {/* Stress */}
      <TriPicker
        title="STRESS"
        options={STRESS_OPTIONS}
        selected={stress}
        onSelect={v => handleField("stress", v)}
        disabled={updateRecovery.isPending}
        colors={colors}
      />

      {/* Hydration (read-only) */}
      <View style={s.section}>
        <View style={s.card}>
          <View style={s.cardHeaderRow}>
            <View style={s.cardHeader}>
              <Feather name="droplet" size={16} color="#60a5fa" />
              <Text style={[s.cardTitle, { color: "#60a5fa" }]}>HYDRATION</Text>
            </View>
            <Text style={s.sleepLogged}>
              <Text style={{ color: "#60a5fa" }}>{water?.totalOz ?? 0}</Text>
              <Text style={s.sleepLoggedLabel}> / {water?.goalOz ?? 64} oz</Text>
            </Text>
          </View>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${waterPct}%` as any, backgroundColor: "#60a5fa" }]} />
          </View>
          <Text style={s.hydrationHint}>Log water on the Fuel tab</Text>
        </View>
      </View>

      {/* Mobility mission */}
      <View style={s.section}>
        <View style={[s.card, recovery?.mobilityCompleted && { borderColor: `${colors.primary}66`, backgroundColor: `${colors.primary}0d` }]}>
          <View style={s.cardHeader}>
            <Feather name="activity" size={16} color={colors.primary} />
            <Text style={s.cardTitle}>MOBILITY MISSION</Text>
            <View style={s.xpBadge}><Text style={s.xpBadgeText}>+30 XP</Text></View>
          </View>
          <Text style={s.mobilityDesc}>10 minutes of stretching, mobility work, or light walking.</Text>
          <Text style={s.mobilityQuote}>Operative, your body is your primary weapon. Maintain it.</Text>
          {recovery?.mobilityCompleted ? (
            <View style={s.mobilityDone}>
              <Feather name="check-circle" size={16} color={colors.primary} />
              <Text style={s.mobilityDoneText}>MISSION ACCOMPLISHED</Text>
            </View>
          ) : (
            <Pressable
              style={[s.mobilityBtn, { backgroundColor: colors.primary }]}
              onPress={handleMobility}
              disabled={completeMobility.isPending}
            >
              <Feather name="zap" size={14} color={colors.background} />
              <Text style={s.mobilityBtnText}>
                {completeMobility.isPending ? "EXECUTING..." : "COMPLETE MOBILITY MISSION"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Score breakdown */}
      <View style={s.section}>
        <View style={s.card}>
          <Text style={[s.sectionLabel, { marginBottom: 12 }]}>RECOVERY SCORE BREAKDOWN</Text>
          {[
            { label: "SLEEP",      value: recovery?.sleepHours != null ? Math.min(100, Math.round((recovery.sleepHours / 8) * 100)) : null, color: "#60a5fa" },
            { label: "ENERGY",     value: energy   ? ({ low: 25, normal: 65, high: 100 } as Record<string,number>)[energy]   ?? null : null, color: "#00e647" },
            { label: "SORENESS",   value: soreness ? ({ low: 100, moderate: 55, high: 15 } as Record<string,number>)[soreness] ?? null : null, color: "#facc15" },
            { label: "STRESS",     value: stress   ? ({ low: 100, moderate: 55, high: 15 } as Record<string,number>)[stress]   ?? null : null, color: "#a78bfa" },
            { label: "FEEL",       value: recovery?.morningFeel ? ({ fresh: 100, good: 75, average: 45, exhausted: 15 } as Record<string,number>)[recovery.morningFeel ?? ""] ?? null : null, color: "#34d399" },
            { label: "MOBILITY",   value: recovery?.mobilityCompleted ? 100 : null, color: "#67e8f9" },
          ].map(row => (
            <View key={row.label} style={{ marginBottom: 10 }}>
              <View style={s.breakdownRow}>
                <Text style={s.breakdownLabel}>{row.label}</Text>
                {row.value != null
                  ? <Text style={[s.breakdownValue, { color: row.color }]}>{row.value}</Text>
                  : <Text style={[s.breakdownValue, { color: colors.mutedForeground, opacity: 0.5 }]}>—</Text>}
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, {
                  width: `${row.value ?? 0}%` as any,
                  backgroundColor: row.color,
                  opacity: row.value == null ? 0.15 : 1,
                }]} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loading: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12 },
    loadingText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 3 },
    navHeader: { paddingHorizontal: 16, marginBottom: 8 },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
    backBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 2 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, marginBottom: 4 },
    screenTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.foreground, letterSpacing: 3, textTransform: "uppercase" },
    stateBadge: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 4 },
    stateBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, letterSpacing: 2, textTransform: "uppercase" },
    subtitle: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, paddingHorizontal: 20, marginBottom: 20 },
    section: { paddingHorizontal: 16, marginBottom: 14 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3 },
    card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, gap: 10 },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
    cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    cardTitle: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.foreground, letterSpacing: 2, textTransform: "uppercase" },
    cardSub: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, letterSpacing: 1, textTransform: "uppercase", marginTop: -4 },
    scoreRow: { flexDirection: "row", gap: 8 },
    scoreCard: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 12, padding: 12, alignItems: "center", gap: 6 },
    scoreValue: { fontFamily: "Inter_700Bold", fontSize: 26 },
    scoreLabel: { fontFamily: "Inter_700Bold", fontSize: 7, color: colors.mutedForeground, letterSpacing: 2, textAlign: "center" },
    scoreTrack: { height: 4, width: "100%", backgroundColor: colors.muted, borderRadius: 2, overflow: "hidden" },
    scoreFill: { height: "100%", borderRadius: 2 },
    feelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    feelBtn: { flex: 1, minWidth: "45%", borderWidth: 1.5, borderRadius: 12, paddingVertical: 12, alignItems: "center", gap: 4 },
    feelEmoji: { fontSize: 22 },
    feelLabel: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 1 },
    sleepLogged: { fontFamily: "Inter_700Bold", fontSize: 18, color: "#60a5fa" },
    sleepLoggedLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground },
    sleepBtns: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
    sleepBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
    sleepBtnText: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.mutedForeground },
    sleepInput: { flex: 1, minWidth: 80, height: 44, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, color: colors.foreground, fontFamily: "Inter_400Regular", fontSize: 13 },
    sleepScoreRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
    sleepScoreLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    sleepScoreValue: { fontFamily: "Inter_700Bold", fontSize: 9, color: "#60a5fa", letterSpacing: 1 },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    hydrationHint: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1, textTransform: "uppercase", marginTop: -4 },
    xpBadge: { backgroundColor: `${colors.primary}33`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    xpBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 1 },
    mobilityDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground, lineHeight: 18, marginTop: -4 },
    mobilityQuote: { fontFamily: "Inter_400Regular", fontSize: 11, color: `${colors.mutedForeground}99`, fontStyle: "italic" },
    mobilityBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 12, paddingVertical: 14 },
    mobilityBtnText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.background, letterSpacing: 2 },
    mobilityDone: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: `${colors.primary}26`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, alignSelf: "flex-start" },
    mobilityDoneText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, letterSpacing: 2 },
    breakdownRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
    breakdownLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    breakdownValue: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 1 },
  });
}
