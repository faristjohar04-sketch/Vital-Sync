import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { getNextMissionUnlockAt } from "@/lib/productDay";

export function MissionReturnCue({ missionDay }: { missionDay: string }) {
  const colors = useColors();
  const unlockAt = getNextMissionUnlockAt(missionDay);
  const localUnlockTime = unlockAt?.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <View
      testID="mission-return-cue"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.primary },
      ]}
    >
      <View style={styles.heading}>
        <Feather name="clock" size={16} color={colors.primary} />
        <Text style={[styles.title, { color: colors.foreground }]}>NEXT DAILY MISSION</Text>
      </View>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>UNLOCKS AFTER</Text>
      <Text
        testID="next-mission-unlock-time"
        style={[styles.time, { color: colors.primary }]}
      >
        {localUnlockTime ?? "Unlock time unavailable"}
      </Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Return for your next mission to keep your streak going. Mission details and XP are revealed then.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginBottom: 18,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  heading: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontFamily: "Inter_700Bold", fontSize: 14, letterSpacing: 1, flexShrink: 1 },
  label: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 2 },
  time: { fontFamily: "Inter_700Bold", fontSize: 16, lineHeight: 23 },
  body: { fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 19 },
});
