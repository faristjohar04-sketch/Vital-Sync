import React, { useState } from "react";
import {
  ScrollView, View, Text, Pressable, TextInput,
  StyleSheet, ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetWorkouts, useCreateWorkout, useGetStats,
  getGetWorkoutsQueryKey, getGetStatsQueryKey,
  normalizeAnalyticsCategory, trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { MissionNudgeBanner } from "@/components/MissionNudgeBanner";
import { router } from "expo-router";

const WEEKLY_GOAL = 5;
const XP_PER_WORKOUT = 50;

const QUICK_PRESETS = [
  { emoji: "💪", name: "Push Day",  type: "Strength", duration: 45 },
  { emoji: "🏋️", name: "Pull Day",  type: "Strength", duration: 45 },
  { emoji: "🦵", name: "Leg Day",   type: "Strength", duration: 60 },
  { emoji: "🏃", name: "Run",       type: "Cardio",   duration: 30 },
  { emoji: "⚡", name: "HIIT",      type: "HIIT",     duration: 25 },
  { emoji: "🧘", name: "Mobility",  type: "Mobility", duration: 30 },
  { emoji: "🚴", name: "Bike",      type: "Cardio",   duration: 45 },
  { emoji: "🏅", name: "Full Body", type: "Strength", duration: 50 },
] as const;

const TYPE_COLORS: Record<string, string> = {
  Strength: "#facc15",
  Cardio:   "#60a5fa",
  HIIT:     "#f87171",
  Mobility: "#34d399",
  Sport:    "#a78bfa",
};
const WORKOUT_TYPES = ["Strength", "Cardio", "HIIT", "Mobility", "Sport"];

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}
function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d}d ago`;
}
function withinLastNDays(dateStr: string, n: number) {
  return new Date(dateStr).getTime() >= Date.now() - n * 86400000;
}

export default function TrainScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: workouts, isLoading } = useGetWorkouts();
  const { data: stats } = useGetStats();
  const createWorkout = useCreateWorkout();

  const [quickLogging, setQuickLogging] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [selectedType, setSelectedType] = useState("Strength");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const all = workouts ?? [];
  const todayWorkouts = all.filter(w => isToday(w.loggedAt));
  const weeklyWorkouts = all.filter(w => withinLastNDays(w.loggedAt, 7));
  const hasDoneToday = todayWorkouts.length > 0;
  const weeklyCount = weeklyWorkouts.length;
  const weeklyPct = Math.min(100, Math.round((weeklyCount / WEEKLY_GOAL) * 100));

  const s = makeStyles(colors);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetWorkoutsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
  };

  const quickLog = (preset: typeof QUICK_PRESETS[number]) => {
    if (quickLogging) return;
    setQuickLogging(preset.name);
    createWorkout.mutate(
      { data: { name: preset.name, duration: preset.duration, type: preset.type, notes: "" } },
      {
        onSuccess: () => {
          setQuickLogging(null);
          void trackAnalyticsEvent("training_logged", {
            type: normalizeAnalyticsCategory(preset.type),
            durationBucket: preset.duration >= 45 ? "45_plus" : "under_45",
          }, { platform: "mobile", screen: "train" });
          invalidate();
        },
        onError: () => setQuickLogging(null),
      }
    );
  };

  const handleSubmit = () => {
    if (!name.trim() || !duration) return;
    setSubmitting(true);
    createWorkout.mutate(
      { data: { name: name.trim(), duration: parseInt(duration) || 0, type: selectedType, notes: notes.trim() } },
      {
        onSuccess: () => {
          setSubmitting(false);
          setFormOpen(false);
          setName(""); setDuration(""); setNotes(""); setSelectedType("Strength");
          void trackAnalyticsEvent("training_logged", {
            type: normalizeAnalyticsCategory(selectedType),
            durationBucket: (parseInt(duration) || 0) >= 45 ? "45_plus" : "under_45",
          }, { platform: "mobile", screen: "train" });
          invalidate();
        },
        onError: () => setSubmitting(false),
      }
    );
  };

  return (
    <ScrollView
      style={[s.container]}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad + 100 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerLabel}>TRAINING PROTOCOL</Text>
          <Text style={s.headerTitle}>TRAINING LOG</Text>
          <Text style={s.headerSub}>FUTURE YOU IS WATCHING</Text>
        </View>
        <Pressable style={s.logBtn} onPress={() => setFormOpen(v => !v)}>
          <Feather name="plus" size={14} color={colors.background} />
          <Text style={s.logBtnText}>LOG SESSION</Text>
        </Pressable>
      </View>

      {/* Stats strip */}
      <View style={s.statsStrip}>
        <View style={s.statPill}>
          <Feather name="zap" size={12} color={colors.primary} />
          <Text style={s.statPillValue}>{stats?.streak ?? 0}</Text>
          <Text style={s.statPillLabel}>DAY STREAK</Text>
        </View>
        <View style={s.statPill}>
          <Feather name="activity" size={12} color={colors.primary} />
          <Text style={s.statPillValue}>{weeklyCount}/{WEEKLY_GOAL}</Text>
          <Text style={s.statPillLabel}>THIS WEEK</Text>
        </View>
        <View style={s.statPill}>
          <Feather name="trending-up" size={12} color={colors.primary} />
          <Text style={s.statPillLabel}>+3% ALIGN / SESSION</Text>
        </View>
      </View>

      {/* Mission nudge — visible when today's mission is still pending */}
      <MissionNudgeBanner />

      {/* Quick log presets */}
      {!formOpen && (
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionLabel}>QUICK LOG — 1 TAP</Text>
            <Pressable onPress={() => setFormOpen(true)}>
              <Text style={s.customLink}>+ CUSTOM</Text>
            </Pressable>
          </View>
          <View style={s.presetGrid}>
            {QUICK_PRESETS.map(preset => {
              const logging = quickLogging === preset.name;
              return (
                <Pressable
                  key={preset.name}
                  style={[s.presetCard, logging && s.presetCardActive]}
                  onPress={() => quickLog(preset)}
                  disabled={!!quickLogging}
                >
                  <Text style={s.presetEmoji}>{preset.emoji}</Text>
                  <Text style={s.presetName}>{preset.name}</Text>
                  <Text style={[s.presetType, { color: TYPE_COLORS[preset.type] ?? colors.mutedForeground }]}>
                    {preset.duration}m
                  </Text>
                  {logging && <ActivityIndicator size="small" color={colors.primary} style={s.presetLoader} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Weekly progress */}
      <View style={s.section}>
        <View style={s.weeklyCard}>
          <View style={s.weeklyHeader}>
            <Text style={s.sectionLabel}>WEEKLY TRAINING PROGRESS</Text>
            <Text style={[s.weeklyCount, weeklyCount >= WEEKLY_GOAL && { color: colors.primary }]}>
              {weeklyCount} / {WEEKLY_GOAL}
            </Text>
          </View>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${weeklyPct}%` as any, backgroundColor: colors.primary }]} />
          </View>
          <Text style={s.weeklyHint}>
            {weeklyCount === 0
              ? "Keep the streak alive"
              : weeklyCount >= WEEKLY_GOAL
              ? "Weekly goal hit ✓"
              : `${WEEKLY_GOAL - weeklyCount} more to hit weekly goal`}
          </Text>
          {/* 7-day dots */}
          <View style={s.dotsRow}>
            {Array.from({ length: 7 }).map((_, i) => {
              const dayStart = new Date(); dayStart.setDate(dayStart.getDate() - (6 - i)); dayStart.setHours(0,0,0,0);
              const dayEnd = new Date(dayStart); dayEnd.setHours(23,59,59,999);
              const has = all.some(w => { const t = new Date(w.loggedAt).getTime(); return t >= dayStart.getTime() && t <= dayEnd.getTime(); });
              return (
                <View key={i} style={[s.dot, has && { backgroundColor: colors.primary }]} />
              );
            })}
          </View>
        </View>
      </View>

      {/* Done today banner */}
      {hasDoneToday && !formOpen && (
        <View style={s.section}>
          <View style={s.doneBanner}>
            <View style={s.doneIconWrap}>
              <Feather name="zap" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.doneTitle}>TRAINING MISSION COMPLETE</Text>
              <Text style={s.doneSub}>{todayWorkouts.length} session{todayWorkouts.length > 1 ? "s" : ""} logged · Streak maintained</Text>
            </View>
            <Pressable style={s.moreBtn} onPress={() => setFormOpen(true)}>
              <Text style={s.moreBtnText}>+ MORE</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Custom form */}
      {formOpen && (
        <View style={s.section}>
          <View style={s.formCard}>
            <View style={s.formHeader}>
              <Text style={s.formTitle}>LOG TRAINING SESSION</Text>
              <Pressable onPress={() => setFormOpen(false)}>
                <Feather name="x" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Text style={s.fieldLabel}>SESSION NAME</Text>
            <TextInput
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Upper Body Power"
              placeholderTextColor={colors.mutedForeground}
            />
            <Text style={s.fieldLabel}>TYPE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {WORKOUT_TYPES.map(t => (
                  <Pressable
                    key={t}
                    style={[s.typePill, selectedType === t && { borderColor: colors.primary, backgroundColor: `${colors.primary}1a` }]}
                    onPress={() => setSelectedType(t)}
                  >
                    <Text style={[s.typePillText, selectedType === t && { color: colors.primary }]}>{t}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            <Text style={s.fieldLabel}>MINUTES</Text>
            <TextInput
              style={s.input}
              value={duration}
              onChangeText={setDuration}
              placeholder="45"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
            />
            <Text style={s.fieldLabel}>NOTES (OPTIONAL)</Text>
            <TextInput
              style={s.input}
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. New PR on squats"
              placeholderTextColor={colors.mutedForeground}
            />
            <View style={s.formBtns}>
              <Pressable style={s.cancelBtn} onPress={() => setFormOpen(false)}>
                <Text style={s.cancelBtnText}>CANCEL</Text>
              </Pressable>
              <Pressable
                style={[s.submitBtn, { backgroundColor: colors.primary }]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                <Text style={s.submitBtnText}>{submitting ? "LOGGING..." : `LOG +${XP_PER_WORKOUT} XP`}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Recovery link */}
      <View style={s.section}>
        <Pressable style={s.recoveryLink} onPress={() => router.push("/recovery")}>
          <View style={s.recoveryLinkLeft}>
            <Feather name="heart" size={16} color="#f87171" />
            <View>
              <Text style={s.recoveryLinkTitle}>RECOVERY PROTOCOL</Text>
              <Text style={s.recoveryLinkSub}>Sleep · Mobility · Hydration</Text>
            </View>
          </View>
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {/* Recent workouts */}
      <View style={s.section}>
        <Text style={s.sectionLabel}>RECENT TRAINING</Text>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : all.length === 0 ? (
          <View style={s.emptyCard}>
            <MaterialCommunityIcons name="dumbbell" size={32} color={colors.mutedForeground} style={{ opacity: 0.3, marginBottom: 8 }} />
            <Text style={s.emptyTitle}>NO SESSIONS LOGGED YET</Text>
            <Text style={s.emptySub}>Your first rep starts the streak</Text>
          </View>
        ) : (
          <View style={s.workoutList}>
            {all.slice(0, 10).map(workout => {
              const typeColor = TYPE_COLORS[workout.type] ?? colors.mutedForeground;
              const today = isToday(workout.loggedAt);
              return (
                <View key={workout.id} style={s.workoutRow}>
                  <View style={s.workoutIcon}>
                    <MaterialCommunityIcons name="dumbbell" size={16} color={typeColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.workoutNameRow}>
                      <Text style={s.workoutName} numberOfLines={1}>{workout.name.toUpperCase()}</Text>
                      {today && <View style={s.todayBadge}><Text style={s.todayBadgeText}>TODAY</Text></View>}
                    </View>
                    <Text style={[s.workoutType, { color: typeColor }]}>
                      {workout.type} · {timeAgo(workout.loggedAt)}
                    </Text>
                  </View>
                  <View style={s.workoutMeta}>
                    <Text style={s.workoutXP}>+{XP_PER_WORKOUT} XP</Text>
                    <Text style={s.workoutDur}>{workout.duration}m</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, marginBottom: 20 },
    headerLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 4, marginBottom: 4 },
    headerTitle: { fontFamily: "Inter_700Bold", fontSize: 30, color: colors.foreground, letterSpacing: 2, textTransform: "uppercase" },
    headerSub: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 4, marginTop: 4 },
    logBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
    logBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.background, letterSpacing: 2 },
    statsStrip: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 20, flexWrap: "wrap" },
    statPill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
    statPillValue: { fontFamily: "Inter_700Bold", fontSize: 13, color: colors.foreground },
    statPillLabel: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.mutedForeground, letterSpacing: 2 },
    section: { paddingHorizontal: 20, marginBottom: 16 },
    sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, marginBottom: 12 },
    customLink: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 2 },
    presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    presetCard: { width: "22%", flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, alignItems: "flex-start", gap: 5, minWidth: "22%" },
    presetCardActive: { borderColor: `${colors.primary}99`, backgroundColor: `${colors.primary}1a` },
    presetEmoji: { fontSize: 20 },
    presetName: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.foreground, letterSpacing: 1, textTransform: "uppercase" },
    presetType: { fontFamily: "Inter_700Bold", fontSize: 8, letterSpacing: 1 },
    presetLoader: { marginTop: 2 },
    weeklyCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 18, gap: 10 },
    weeklyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    weeklyCount: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground },
    progressTrack: { height: 6, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3, shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 6 },
    weeklyHint: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    dotsRow: { flexDirection: "row", gap: 6, marginTop: 4 },
    dot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.08)" },
    doneBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: `${colors.primary}12`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 16, padding: 16 },
    doneIconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: `${colors.primary}26`, borderWidth: 1, borderColor: `${colors.primary}4d`, alignItems: "center", justifyContent: "center" },
    doneTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 2 },
    doneSub: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1, marginTop: 2 },
    moreBtn: { borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
    moreBtnText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 2 },
    recoveryLink: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16 },
    recoveryLinkLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
    recoveryLinkTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 2 },
    recoveryLinkSub: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, marginTop: 2 },
    formCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}66`, borderRadius: 16, padding: 18 },
    formHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
    formTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, letterSpacing: 3 },
    fieldLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2, marginBottom: 6 },
    input: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: colors.foreground, fontFamily: "Inter_400Regular", fontSize: 14, marginBottom: 14 },
    typePill: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
    typePillText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 1 },
    formBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
    cancelBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    cancelBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 2 },
    submitBtn: { flex: 1, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    submitBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.background, letterSpacing: 2 },
    emptyCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 36, alignItems: "center" },
    emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 2 },
    emptySub: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, marginTop: 6, opacity: 0.6 },
    workoutList: { gap: 8 },
    workoutRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14 },
    workoutIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
    workoutNameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 },
    workoutName: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground, flex: 1 },
    todayBadge: { backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}33`, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    todayBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.primary, letterSpacing: 1 },
    workoutType: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 1 },
    workoutMeta: { alignItems: "flex-end", gap: 3 },
    workoutXP: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.primary },
    workoutDur: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground },
  });
}
