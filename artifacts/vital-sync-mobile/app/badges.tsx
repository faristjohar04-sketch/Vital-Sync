import React from "react";
import {
  ScrollView, View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useGetBadges } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const BADGE_ICONS: Record<string, string> = {
  target: "target", flame: "zap", zap: "zap", shield: "shield",
  dumbbell: "activity", droplets: "droplet", skull: "award",
  award: "award", moon: "star", swords: "shield", trophy: "award",
  activity: "activity", flag: "flag", "trending-up": "trending-up",
};

export default function BadgesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: badges, isLoading } = useGetBadges();
  const s = makeStyles(colors);

  const unlocked = badges?.filter(b => b.unlocked) ?? [];
  const locked = badges?.filter(b => !b.unlocked) ?? [];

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
        <Feather name="star" size={22} color={colors.primary} />
        <Text style={s.screenTitle}>BADGE CABINET</Text>
      </View>
      <Text style={s.subtitle}>PROOF OF YOUR DISCIPLINE</Text>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <>
          {unlocked.length > 0 && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <Feather name="check-circle" size={14} color={colors.primary} />
                <Text style={[s.sectionLabel, { color: colors.primary }]}>EARNED ({unlocked.length})</Text>
              </View>
              <View style={s.badgeGrid}>
                {unlocked.map(badge => (
                  <View key={badge.id} style={s.earnedCard}>
                    <View style={s.earnedIconWrap}>
                      <Feather name={(BADGE_ICONS[badge.icon] ?? "award") as any} size={24} color={colors.primary} />
                    </View>
                    <Text style={s.badgeName}>{badge.name.toUpperCase()}</Text>
                    <Text style={s.badgeDesc}>{badge.description}</Text>
                    {badge.unlockedAt && (
                      <Text style={s.unlockedDate}>
                        {new Date(badge.unlockedAt).toLocaleDateString()}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}

          {locked.length > 0 && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <Feather name="lock" size={14} color={colors.mutedForeground} />
                <Text style={s.sectionLabel}>LOCKED ({locked.length})</Text>
              </View>
              <View style={s.badgeGrid}>
                {locked.map(badge => (
                  <View key={badge.id} style={s.lockedCard}>
                    <View style={s.lockedIconWrap}>
                      <Feather name={(BADGE_ICONS[badge.icon] ?? "award") as any} size={24} color={colors.mutedForeground} />
                      <View style={s.lockOverlay}>
                        <Feather name="lock" size={12} color={colors.mutedForeground} />
                      </View>
                    </View>
                    <Text style={s.lockedName}>{badge.name.toUpperCase()}</Text>
                    <Text style={s.lockedDesc}>{badge.description}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {unlocked.length === 0 && locked.length === 0 && (
            <View style={s.empty}>
              <Feather name="star" size={32} color={colors.mutedForeground} style={{ opacity: 0.3 }} />
              <Text style={s.emptyText}>NO BADGES YET</Text>
              <Text style={s.emptySub}>Complete missions to earn your first badge</Text>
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
    section: { paddingHorizontal: 16, marginBottom: 24 },
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 3 },
    badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    earnedCard: { width: "47%", flexGrow: 1, backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 14, padding: 14, alignItems: "center", gap: 6 },
    earnedIconWrap: { width: 52, height: 52, borderRadius: 14, backgroundColor: `${colors.primary}33`, borderWidth: 1, borderColor: `${colors.primary}66`, alignItems: "center", justifyContent: "center" },
    badgeName: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 1, textAlign: "center" },
    badgeDesc: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, textAlign: "center", lineHeight: 14 },
    unlockedDate: { fontFamily: "Inter_400Regular", fontSize: 9, color: `${colors.primary}80`, letterSpacing: 1 },
    lockedCard: { width: "47%", flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, alignItems: "center", gap: 6, opacity: 0.5 },
    lockedIconWrap: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", position: "relative" },
    lockOverlay: { position: "absolute", bottom: 2, right: 2, backgroundColor: colors.background, borderRadius: 6, padding: 2 },
    lockedName: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 1, textAlign: "center" },
    lockedDesc: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, textAlign: "center", lineHeight: 14, opacity: 0.7 },
    empty: { alignItems: "center", paddingTop: 60, gap: 10 },
    emptyText: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.mutedForeground, letterSpacing: 2 },
    emptySub: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, opacity: 0.6 },
  });
}
