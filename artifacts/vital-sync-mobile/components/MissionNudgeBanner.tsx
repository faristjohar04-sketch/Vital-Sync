/**
 * MissionNudgeBanner
 *
 * Shown at the top of Train, Fuel, and Coach tabs when today's mission
 * is still incomplete. Tapping navigates the user directly to the Mission
 * tab so they can secure their streak without hunting for it.
 *
 * Completely self-contained — no props required.
 */
import React, { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useGetStats } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

function getTodayKey() {
  const d = new Date();
  return `completed_mission_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MissionNudgeBanner() {
  const colors = useColors();
  const { data: stats } = useGetStats();
  const [completed, setCompleted] = useState<boolean | null>(null);

  // Extracted so both useFocusEffect and the AppState listener share the same
  // logic. getTodayKey() is called at invocation time — not at mount — so the
  // key always reflects the current calendar date even after midnight.
  const checkCompletion = useCallback(() => {
    AsyncStorage.getItem(getTodayKey()).then((val) => {
      setCompleted(val !== null);
    });
  }, []);

  // Re-check every time this tab gains focus so the banner disappears
  // immediately after the user completes their mission on another tab.
  useFocusEffect(checkCompletion);

  // Re-check whenever the app returns to the foreground. This handles the
  // midnight-rollover case: if the device clock crosses midnight while the
  // tab is still visible, the AppState "active" transition (e.g. the user
  // locks/unlocks their phone) causes a fresh key evaluation for the new day.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        checkCompletion();
      }
    });
    return () => subscription.remove();
  }, [checkCompletion]);

  // Don't render until we know the completion state
  if (completed === null || completed === true) return null;

  const streak = stats?.streak ?? 0;
  const hasStreak = streak > 0;

  const handlePress = () => {
    router.push("/(tabs)/" as any);
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.banner,
        { borderLeftColor: colors.primary, opacity: pressed ? 0.8 : 1 },
      ]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Today's mission is pending. Tap to go to mission. ${hasStreak ? `${streak}-day streak at risk.` : ""}`}
    >
      <View style={styles.left}>
        <Feather name="target" size={14} color={colors.primary} />
        <View style={styles.textBlock}>
          <Text style={[styles.title, { color: colors.primary }]}>
            TODAY'S MISSION PENDING
          </Text>
          {hasStreak && (
            <Text style={[styles.sub, { color: colors.mutedForeground }]}>
              {streak}-day streak at risk — complete to secure it
            </Text>
          )}
          {!hasStreak && (
            <Text style={[styles.sub, { color: colors.mutedForeground }]}>
              Complete today's mission to start your streak
            </Text>
          )}
        </View>
      </View>
      <Feather name="chevron-right" size={16} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: "rgba(0,230,71,0.06)",
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  sub: {
    fontSize: 11,
    marginTop: 1,
  },
});
