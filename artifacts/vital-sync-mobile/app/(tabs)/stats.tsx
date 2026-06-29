import { useGetStats } from "@workspace/api-client-react";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

function getLevelName(level: number): string {
  const sorted = Object.keys(LEVEL_NAMES)
    .map(Number)
    .sort((a, b) => b - a);
  for (const threshold of sorted) {
    if (level >= threshold) return LEVEL_NAMES[threshold];
  }
  return "Rookie";
}

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: stats, isLoading } = useGetStats();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const styles = makeStyles(colors);

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: topPad + 20 }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>LOADING OPERATIVE RECORD...</Text>
      </View>
    );
  }

  const levelName = stats ? getLevelName(stats.level) : "Rookie";
  const xpProgress = stats?.xpProgress ?? 0;
  const xpToNext = stats?.xpToNextLevel ?? 100;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: botPad + 100 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.headerLabel}>OPERATIVE RECORD</Text>
        <Text style={styles.headerTitle}>{stats?.identityName ?? "OPERATIVE"}</Text>
        <Text style={styles.headerRank}>{stats?.rank ?? "FIGHTER"}</Text>
      </View>

      <View style={styles.glowSeparator} />

      <View style={styles.heroRow}>
        <View style={styles.heroCard}>
          <MaterialCommunityIcons name="fire" size={20} color="#fb923c" />
          <Text style={styles.heroValue}>{stats?.streak ?? 0}</Text>
          <Text style={styles.heroLabel}>STREAK</Text>
        </View>
        <View style={styles.heroCard}>
          <Feather name="zap" size={20} color={colors.primary} />
          <Text style={[styles.heroValue, { color: colors.primary }]}>{stats?.xp ?? 0}</Text>
          <Text style={styles.heroLabel}>TOTAL XP</Text>
        </View>
        <View style={styles.heroCard}>
          <Feather name="target" size={20} color="#60a5fa" />
          <Text style={[styles.heroValue, { color: "#60a5fa" }]}>{stats?.totalMissions ?? 0}</Text>
          <Text style={styles.heroLabel}>MISSIONS</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>LEVEL PROGRESS</Text>
          <Text style={[styles.sectionBadge, { color: colors.primary }]}>LVL {stats?.level ?? 1}</Text>
        </View>
        <View style={styles.levelCard}>
          <View style={styles.levelRow}>
            <Text style={styles.levelName}>{levelName}</Text>
            <Text style={styles.levelXP}>{xpProgress} / {xpToNext} XP</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${xpToNext > 0 ? Math.min(100, (xpProgress / xpToNext) * 100) : 0}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>NEXT IDENTITY</Text>
        <View style={styles.statRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats?.nextIdentityName ?? "—"}</Text>
            <Text style={styles.statLabel}>NEXT RANK</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.primary }]}>
              {stats?.identityProgress ?? 0}%
            </Text>
            <Text style={styles.statLabel}>PROGRESS</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>PERFORMANCE</Text>
        <View style={styles.perfGrid}>
          <View style={styles.perfCard}>
            <Feather name="activity" size={16} color={colors.primary} />
            <Text style={styles.perfValue}>{stats?.disciplineScore ?? 0}</Text>
            <Text style={styles.perfLabel}>DISCIPLINE</Text>
          </View>
          <View style={styles.perfCard}>
            <Feather name="trending-up" size={16} color="#facc15" />
            <Text style={[styles.perfValue, { color: "#facc15" }]}>{stats?.xpToday ?? 0}</Text>
            <Text style={styles.perfLabel}>XP TODAY</Text>
          </View>
          <View style={styles.perfCard}>
            <Feather name="coffee" size={16} color="#c084fc" />
            <Text style={[styles.perfValue, { color: "#c084fc" }]}>{stats?.mealsToday ?? 0}</Text>
            <Text style={styles.perfLabel}>MEALS</Text>
          </View>
          <View style={styles.perfCard}>
            <Feather name="cpu" size={16} color="#60a5fa" />
            <Text style={[styles.perfValue, { color: "#60a5fa" }]}>{stats?.workoutsThisWeek ?? 0}</Text>
            <Text style={styles.perfLabel}>WORKOUTS</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    loadingText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 3,
    },
    header: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      alignItems: "center",
    },
    headerLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 4,
      marginBottom: 8,
    },
    headerTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 28,
      color: colors.foreground,
      letterSpacing: 4,
      textTransform: "uppercase",
    },
    headerRank: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: colors.primary,
      letterSpacing: 3,
      marginTop: 4,
    },
    glowSeparator: {
      height: 1,
      marginHorizontal: 20,
      backgroundColor: colors.primary,
      opacity: 0.3,
      marginBottom: 20,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.8,
      shadowRadius: 4,
    },
    heroRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      gap: 10,
      marginBottom: 20,
    },
    heroCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingVertical: 16,
      alignItems: "center",
      gap: 6,
    },
    heroValue: {
      fontFamily: "Inter_700Bold",
      fontSize: 26,
      color: "#fb923c",
    },
    heroLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    section: {
      paddingHorizontal: 16,
      marginBottom: 16,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    sectionLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 3,
      marginBottom: 10,
    },
    sectionBadge: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      letterSpacing: 2,
    },
    levelCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 16,
    },
    levelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    levelName: {
      fontFamily: "Inter_700Bold",
      fontSize: 14,
      color: colors.foreground,
      letterSpacing: 2,
      textTransform: "uppercase",
    },
    levelXP: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
    },
    progressTrack: {
      height: 4,
      backgroundColor: colors.muted,
      borderRadius: 2,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: 2,
    },
    statRow: {
      flexDirection: "row",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      overflow: "hidden",
    },
    statItem: {
      flex: 1,
      paddingVertical: 16,
      alignItems: "center",
      gap: 4,
    },
    statValue: {
      fontFamily: "Inter_700Bold",
      fontSize: 16,
      color: colors.foreground,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    statLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    statDivider: {
      width: 1,
      backgroundColor: colors.border,
    },
    perfGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    perfCard: {
      flex: 1,
      minWidth: "45%",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingVertical: 14,
      alignItems: "center",
      gap: 6,
    },
    perfValue: {
      fontFamily: "Inter_700Bold",
      fontSize: 20,
      color: colors.foreground,
    },
    perfLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
  });
}
