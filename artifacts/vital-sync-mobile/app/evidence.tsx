import React from "react";
import {
  ScrollView, View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useGetEvidence, useGetStats } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const TYPE_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  meal:       { text: "#34d399", bg: "rgba(52,211,153,0.1)",  border: "rgba(52,211,153,0.2)"  },
  workout:    { text: "#00e647", bg: "rgba(0,230,71,0.1)",    border: "rgba(0,230,71,0.2)"    },
  water_goal: { text: "#60a5fa", bg: "rgba(96,165,250,0.1)",  border: "rgba(96,165,250,0.2)"  },
  mobility:   { text: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.2)" },
  mission:    { text: "#00e647", bg: "rgba(0,230,71,0.1)",    border: "rgba(0,230,71,0.2)"    },
  challenge:  { text: "#facc15", bg: "rgba(250,204,21,0.1)",  border: "rgba(250,204,21,0.2)"  },
};

const ICON_MAP: Record<string, string> = {
  utensils: "coffee", dumbbell: "activity", droplets: "droplet",
  "heart-pulse": "heart", target: "target", sword: "shield",
};

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  const h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

export default function EvidenceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data, isLoading } = useGetEvidence();
  const { data: stats } = useGetStats();
  const s = makeStyles(colors);

  const today = data?.today ?? [];
  const lifetime = data?.lifetime;
  const streak = data?.streak ?? 0;
  const futureAlignment = data?.futureAlignmentScore ?? 0;
  const nutritionScore = data?.nutritionScore ?? 0;
  const recoveryScore = data?.recoveryScore ?? 0;

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: botPad + 100 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={s.navHeader}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={18} color={colors.foreground} />
          <Text style={s.backBtnText}>BACK</Text>
        </Pressable>
      </View>

      <View style={s.titleRow}>
        <Feather name="shield" size={22} color={colors.primary} />
        <Text style={s.screenTitle}>PROMISES KEPT</Text>
      </View>
      <Text style={s.subtitle}>EVERY PROMISE YOU KEPT, PERMANENTLY ON RECORD</Text>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <>
          {/* Stats strip */}
          <View style={s.section}>
            <View style={s.statsStrip}>
              <View style={s.statCard}>
                <Feather name="zap" size={16} color={colors.primary} />
                <Text style={s.statValue}>{streak}</Text>
                <Text style={s.statLabel}>PROMISES KEPT STREAK</Text>
              </View>
              <View style={s.statCard}>
                <Feather name="shield" size={16} color={colors.primary} />
                <Text style={s.statValue}>{futureAlignment}%</Text>
                <Text style={s.statLabel}>FUTURE ALIGN</Text>
              </View>
              <View style={s.statCard}>
                <Feather name="trending-up" size={16} color={colors.primary} />
                <Text style={[s.statValue, { color: colors.primary }]}>{(stats?.xp ?? 0).toLocaleString()}</Text>
                <Text style={s.statLabel}>TOTAL XP</Text>
              </View>
            </View>
          </View>

          {/* Today's alignment */}
          <View style={s.section}>
            <View style={s.alignCard}>
              <View style={s.alignHeader}>
                <Feather name="trending-up" size={14} color={colors.primary} />
                <Text style={s.sectionLabel}>TODAY'S ALIGNMENT</Text>
              </View>
              <View style={s.alignRow}>
                <Text style={s.alignRowLabel}>NUTRITION</Text>
                <Text style={s.alignRowValue}>{nutritionScore}%</Text>
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${nutritionScore}%` as any, backgroundColor: colors.primary }]} />
              </View>
              <View style={[s.alignRow, { marginTop: 8 }]}>
                <Text style={s.alignRowLabel}>RECOVERY</Text>
                <Text style={s.alignRowValue}>{recoveryScore}%</Text>
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${recoveryScore}%` as any, backgroundColor: "#f87171" }]} />
              </View>
            </View>
          </View>

          {/* Today's evidence */}
          <View style={s.section}>
            <View style={s.sectionHeaderRow}>
              <Text style={s.sectionLabel}>TODAY'S PROMISES KEPT</Text>
              {today.length > 0 && (
                <View style={s.countBadge}>
                  <Text style={s.countBadgeText}>{today.length} {today.length === 1 ? "PROMISE" : "PROMISES"}</Text>
                </View>
              )}
            </View>

            {today.length === 0 ? (
              <View style={s.emptyCard}>
                <Feather name="shield" size={28} color={colors.mutedForeground} style={{ opacity: 0.3, marginBottom: 8 }} />
                <Text style={s.emptyTitle}>NO PROMISES KEPT YET TODAY</Text>
                <Text style={s.emptySub}>Log a meal, workout, or complete your recovery mission</Text>
              </View>
            ) : (
              <View style={s.evidenceList}>
                {today.map((item, i) => {
                  const tc = TYPE_COLORS[item.type] ?? { text: colors.mutedForeground, bg: colors.card, border: colors.border };
                  const iconName = (ICON_MAP[item.icon] ?? "zap") as any;
                  return (
                    <View key={i} style={s.evidenceRow}>
                      <View style={[s.evidenceIcon, { backgroundColor: tc.bg, borderColor: tc.border }]}>
                        <Feather name={iconName} size={14} color={tc.text} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.evidenceLabel} numberOfLines={1}>{item.label}</Text>
                        <Text style={s.evidenceTime}>{formatTime(item.time)}</Text>
                      </View>
                      <Text style={s.evidenceXP}>+{item.xp} XP</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Lifetime evidence */}
          {lifetime && (
            <View style={s.section}>
              <Text style={s.sectionLabel}>LIFETIME PROMISES KEPT</Text>
              <View style={s.lifetimeCard}>
                {[
                  { icon: "coffee" as const,    label: "Meals Logged",          value: lifetime.mealsLogged,           color: "#34d399" },
                  { icon: "activity" as const,  label: "Workouts Completed",    value: lifetime.workoutsLogged,        color: colors.primary },
                  { icon: "target" as const,    label: "Missions Completed",    value: lifetime.missionsCompleted,     color: colors.primary },
                  { icon: "shield" as const,    label: "Challenges Completed",  value: lifetime.challengesCompleted,   color: "#facc15" },
                  { icon: "zap" as const,       label: "Challenge Days Done",   value: lifetime.challengeDaysCompleted, color: "rgba(250,204,21,0.7)" },
                ].map((row, i, arr) => (
                  <View key={row.label} style={[s.lifetimeRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Feather name={row.icon} size={14} color={row.color} />
                      <Text style={s.lifetimeLabel}>{row.label}</Text>
                    </View>
                    <Text style={s.lifetimeValue}>{row.value}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    navHeader: { paddingHorizontal: 16, marginBottom: 8 },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
    backBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 2 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, marginBottom: 4 },
    screenTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.foreground, letterSpacing: 3, textTransform: "uppercase" },
    subtitle: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, paddingHorizontal: 20, marginBottom: 20 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
    section: { paddingHorizontal: 16, marginBottom: 16 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3 },
    statsStrip: { flexDirection: "row", gap: 8 },
    statCard: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 12, padding: 12, alignItems: "center", gap: 4 },
    statValue: { fontFamily: "Inter_700Bold", fontSize: 22, color: colors.foreground },
    statLabel: { fontFamily: "Inter_700Bold", fontSize: 7, color: colors.mutedForeground, letterSpacing: 1, textAlign: "center" },
    alignCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, gap: 6 },
    alignHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
    alignRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    alignRowLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    alignRowValue: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    countBadge: { backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}33`, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
    countBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.primary, letterSpacing: 2 },
    emptyCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 32, alignItems: "center" },
    emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 2 },
    emptySub: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, marginTop: 4, opacity: 0.6, textAlign: "center" },
    evidenceList: { gap: 6 },
    evidenceRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
    evidenceIcon: { width: 34, height: 34, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    evidenceLabel: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground },
    evidenceTime: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1, marginTop: 2 },
    evidenceXP: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.primary },
    lifetimeCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: "hidden" },
    lifetimeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
    lifetimeLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground },
    lifetimeValue: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground },
  });
}
