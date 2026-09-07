import { useGetStats } from "@workspace/api-client-react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@clerk/expo";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";

import { useColors } from "@/hooks/useColors";
import {
  disableMissionAlerts,
  enableMissionAlerts,
  getMissionAlertsEnabled,
  getNotificationPermissionStatus,
  registerExpoPushToken,
  unregisterExpoPushToken,
  type NotificationPermissionStatus,
} from "@/hooks/useStreakNotifications";

const REMINDER_DISMISSED_KEY = "reminder_banner_dismissed";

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
  const { getToken } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: stats, isLoading } = useGetStats();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const styles = makeStyles(colors);

  const [notifStatus, setNotifStatus] = useState<NotificationPermissionStatus>("unsupported");
  const [missionAlertsEnabled, setMissionAlertsEnabled] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const previousPermissionStatus = useRef<NotificationPermissionStatus | null>(null);

  const getCurrentNotificationState = useCallback(async () => {
    const [permissionStatus, enabled] = await Promise.all([
      getNotificationPermissionStatus(),
      getMissionAlertsEnabled(),
    ]);
    return { permissionStatus, enabled };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isFocused = true;
      getCurrentNotificationState().then(async ({ permissionStatus, enabled }) => {
        const permissionWasGrantedInSettings =
          permissionStatus === "granted" &&
          enabled &&
          previousPermissionStatus.current !== null &&
          previousPermissionStatus.current !== "granted";

        previousPermissionStatus.current = permissionStatus;
        if (permissionWasGrantedInSettings) {
          await enableMissionAlerts();
          const authToken = await getToken();
          if (authToken) {
            try {
              await registerExpoPushToken(authToken);
            } catch (error) {
              console.warn("Could not register Expo push token:", error);
            }
          }
        }

        if (!isFocused) return;
        setNotifStatus(permissionStatus);
        setMissionAlertsEnabled(enabled);
      });

      return () => {
        isFocused = false;
      };
    }, [getCurrentNotificationState, getToken]),
  );

  const handleNotifToggle = async () => {
    if (notifStatus === "denied") {
      Linking.openSettings();
      return;
    }
    setNotifLoading(true);
    try {
      if (notifStatus === "granted" && missionAlertsEnabled) {
        await disableMissionAlerts();
        try {
          const authToken = await getToken();
          if (!authToken) {
            throw new Error("Authentication is required to unregister the Expo push token.");
          }
          await unregisterExpoPushToken(authToken);
        } catch (error) {
          // Local alerts are already disabled; keep the token for a later retry
          // if the server cannot be reached during opt-out.
          console.warn("Could not unregister Expo push token:", error);
        }
        await AsyncStorage.setItem(REMINDER_DISMISSED_KEY, "1");
      } else {
        await enableMissionAlerts();
        const authToken = await getToken();
        if (authToken) {
          try {
            await registerExpoPushToken(authToken);
          } catch (error) {
            console.warn("Could not register Expo push token:", error);
          }
        }
        await AsyncStorage.removeItem(REMINDER_DISMISSED_KEY);
      }
      const { permissionStatus, enabled } = await getCurrentNotificationState();
      setNotifStatus(permissionStatus);
      setMissionAlertsEnabled(enabled);
    } finally {
      setNotifLoading(false);
    }
  };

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
  const missionAlertsOn = notifStatus === "granted" && missionAlertsEnabled;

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

      {notifStatus !== "unsupported" && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SYSTEM</Text>
          <Pressable
            style={({ pressed }) => [styles.notifCard, pressed && styles.notifCardPressed]}
            onPress={handleNotifToggle}
            disabled={notifLoading}
          >
            <View style={styles.notifRow}>
              <View style={styles.notifLeft}>
                <Feather
                  name="bell"
                  size={16}
                  color={missionAlertsOn ? colors.primary : colors.mutedForeground}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.notifTitle}>MISSION ALERTS</Text>
                  <Text style={styles.notifSubtitle}>
                    {notifStatus === "denied"
                      ? "Blocked by OS — tap to open Settings"
                      : missionAlertsOn
                        ? "Morning briefing at 7 AM and nightly alert at 9 PM"
                        : notifStatus === "granted"
                          ? "Allowed by OS — tap to resume mission alerts"
                          : "Tap to enable morning and nightly mission alerts"}
                  </Text>
                </View>
              </View>
              {notifLoading ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <View
                  style={[
                    styles.notifBadge,
                    missionAlertsOn && styles.notifBadgeActive,
                    notifStatus === "denied" && styles.notifBadgeDenied,
                  ]}
                >
                  <Text
                    style={[
                      styles.notifBadgeText,
                      missionAlertsOn && styles.notifBadgeTextActive,
                      notifStatus === "denied" && styles.notifBadgeTextDenied,
                    ]}
                  >
                    {missionAlertsOn ? "ON" : notifStatus === "denied" ? "BLOCKED" : "OFF"}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>
      )}

      {/* Quick Links */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>INTEL DOSSIERS</Text>
        <View style={styles.quickLinksGrid}>
          {[
            { icon: "shield" as const,      label: "Profile",      sub: "Identity & Stats",    route: "/profile"    },
            { icon: "users" as const,       label: "Squad",        sub: "Accountability Team", route: "/squad"      },
            { icon: "shield" as const,      label: "Promises Kept",sub: "Evidence Vault",      route: "/evidence"   },
            { icon: "award" as const,       label: "Badges",       sub: "Earned Ribbons",      route: "/badges"     },
            { icon: "heart" as const,       label: "Recovery",     sub: "Sleep & Mobility",    route: "/recovery"   },
            { icon: "crosshair" as const,   label: "Challenges",   sub: "Boss Battles",        route: "/challenges" },
          ].map(link => (
            <Pressable
              key={link.route}
              style={({ pressed }) => [styles.quickLinkCard, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(link.route as any)}
            >
              <View style={styles.quickLinkIcon}>
                <Feather name={link.icon} size={18} color={colors.primary} />
              </View>
              <Text style={styles.quickLinkLabel}>{link.label.toUpperCase()}</Text>
              <Text style={styles.quickLinkSub}>{link.sub}</Text>
              <Feather name="chevron-right" size={12} color={colors.mutedForeground} style={styles.quickLinkChevron} />
            </Pressable>
          ))}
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
      paddingHorizontal: 20,
      gap: 10,
      marginBottom: 20,
    },
    heroCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingVertical: 20,
      alignItems: "center",
      gap: 8,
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
      paddingHorizontal: 20,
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
      borderRadius: 16,
      padding: 18,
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
      height: 6,
      backgroundColor: "rgba(255,255,255,0.06)",
      borderRadius: 3,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: 3,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.7,
      shadowRadius: 6,
    },
    statRow: {
      flexDirection: "row",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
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
      borderRadius: 16,
      paddingVertical: 18,
      alignItems: "center",
      gap: 8,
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
    notifCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 18,
    },
    notifCardPressed: {
      opacity: 0.65,
    },
    notifRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    notifLeft: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      flex: 1,
    },
    notifTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: colors.foreground,
      letterSpacing: 2,
      marginBottom: 4,
    },
    notifSubtitle: {
      fontFamily: "Inter_400Regular",
      fontSize: 11,
      color: colors.mutedForeground,
      lineHeight: 16,
    },
    notifBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 4,
      backgroundColor: "rgba(255,255,255,0.04)",
      borderWidth: 1,
      borderColor: colors.border,
    },
    notifBadgeActive: {
      backgroundColor: "rgba(0,230,71,0.1)",
      borderColor: "rgba(0,230,71,0.35)",
    },
    notifBadgeDenied: {
      backgroundColor: "rgba(248,113,113,0.1)",
      borderColor: "rgba(248,113,113,0.35)",
    },
    notifBadgeText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    notifBadgeTextActive: {
      color: colors.primary,
    },
    notifBadgeTextDenied: {
      color: "#f87171",
    },
    quickLinksGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    quickLinkCard: {
      width: "47%",
      flexGrow: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 14,
      gap: 4,
    },
    quickLinkIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: `${colors.primary}1a`,
      borderWidth: 1,
      borderColor: `${colors.primary}33`,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    quickLinkLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: colors.foreground,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    quickLinkSub: {
      fontFamily: "Inter_400Regular",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 1,
    },
    quickLinkChevron: {
      position: "absolute",
      top: 14,
      right: 14,
    },
  });
}
