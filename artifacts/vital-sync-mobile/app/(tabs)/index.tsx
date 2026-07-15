import {
  useGetTodayMission,
  useCompleteMission,
  useGetStats,
  useActivateStreakFreeze,
  getGetTodayMissionQueryKey,
  getGetStatsQueryKey,
} from "@workspace/api-client-react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import {
  cancelStreakNotification,
  scheduleStreakNotification,
  getNotificationPermissionStatus,
  type NotificationPermissionStatus,
} from "@/hooks/useStreakNotifications";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

function getTodayKey() {
  const d = new Date();
  return `completed_mission_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const REMINDER_BANNER_DISMISSED_KEY = "reminder_banner_dismissed";
const LAST_STREAK_KEY = "vs_lastStreak";

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

function getLevelName(level: number): string {
  const sorted = Object.keys(LEVEL_NAMES).map(Number).sort((a, b) => b - a);
  for (const threshold of sorted) {
    if (level >= threshold) return LEVEL_NAMES[threshold];
  }
  return "Rookie";
}

const CATEGORY_COLORS: Record<string, { color: string; border: string; bg: string }> = {
  MOVEMENT:   { color: "#fb923c", border: "rgba(249,115,22,0.4)",  bg: "rgba(249,115,22,0.1)"  },
  STRENGTH:   { color: "#60a5fa", border: "rgba(59,130,246,0.4)",  bg: "rgba(59,130,246,0.1)"  },
  NUTRITION:  { color: "#4ade80", border: "rgba(34,197,94,0.4)",   bg: "rgba(34,197,94,0.1)"   },
  FITNESS:    { color: "#facc15", border: "rgba(234,179,8,0.4)",   bg: "rgba(234,179,8,0.1)"   },
  RECOVERY:   { color: "#c084fc", border: "rgba(168,85,247,0.4)",  bg: "rgba(168,85,247,0.1)"  },
  DISCIPLINE: { color: "#f87171", border: "rgba(239,68,68,0.4)",   bg: "rgba(239,68,68,0.1)"   },
};

const DEFAULT_CAT = { color: "#00e647", border: "rgba(0,230,71,0.4)", bg: "rgba(0,230,71,0.1)" };

const TOMORROW_DIRECTIVE_POOL = [
  { category: "MOVEMENT",   title: "████ PROTOCOL",    xp: 60 },
  { category: "MOVEMENT",   title: "SHADOW ██████",    xp: 50 },
  { category: "STRENGTH",   title: "IRON ████ DRILL",  xp: 75 },
  { category: "STRENGTH",   title: "████ FORGE OPS",   xp: 80 },
  { category: "STRENGTH",   title: "CLASSIFIED DRILL", xp: 70 },
  { category: "NUTRITION",  title: "FUEL ████ INIT",   xp: 45 },
  { category: "NUTRITION",  title: "████ LOAD ORDER",  xp: 55 },
  { category: "FITNESS",    title: "APEX ████ TEST",   xp: 65 },
  { category: "FITNESS",    title: "████ THRESHOLD",   xp: 70 },
  { category: "RECOVERY",   title: "DELTA ████ REST",  xp: 40 },
  { category: "RECOVERY",   title: "████ RESET OPS",   xp: 35 },
  { category: "DISCIPLINE", title: "ZERO ████ CODE",   xp: 80 },
  { category: "DISCIPLINE", title: "████ LOCKDOWN",    xp: 75 },
  { category: "DISCIPLINE", title: "CLASSIFIED ████",  xp: 85 },
];

function getTomorrowDirective(seed: number) {
  return TOMORROW_DIRECTIVE_POOL[seed % TOMORROW_DIRECTIVE_POOL.length];
}

function getTimeUntilMidnight() {
  const now = new Date();
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const diff = midnight.getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  return { hours, minutes, seconds };
}

function useCountdown() {
  const [time, setTime] = useState(getTimeUntilMidnight);
  useEffect(() => {
    const id = setInterval(() => setTime(getTimeUntilMidnight()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function MissionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const countdown = useCountdown();

  const { data: mission, isLoading: missionLoading } = useGetTodayMission();
  const { data: stats } = useGetStats();
  const completeMission = useCompleteMission();
  const activateFreeze = useActivateStreakFreeze();

  const [justCompleted, setJustCompleted] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [levelUpData, setLevelUpData] = useState<{ level: number; levelName: string } | null>(null);
  const levelUpFadeAnim = useRef(new Animated.Value(0)).current;
  const levelUpScaleAnim = useRef(new Animated.Value(0.9)).current;
  const fadeAnim = useState(new Animated.Value(0))[0];
  const scaleAnim = useState(new Animated.Value(0.9))[0];
  const glowAnim = useState(new Animated.Value(0))[0];
  const countdownScaleAnim = useRef(new Animated.Value(1)).current;
  const levelProgressAnim = useRef(new Animated.Value(0)).current;
  const restoredRef = useRef(false);

  const [reminderStatus, setReminderStatus] = useState<NotificationPermissionStatus | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(true);
  const [reminderEnabling, setReminderEnabling] = useState(false);

  useEffect(() => {
    Promise.all([
      getNotificationPermissionStatus(),
      AsyncStorage.getItem(REMINDER_BANNER_DISMISSED_KEY),
    ]).then(([status, dismissed]) => {
      setReminderStatus(status);
      setReminderDismissed(!!dismissed);
    });
  }, []);

  const handleEnableReminders = () => {
    setReminderEnabling(true);
    scheduleStreakNotification({
      streak: stats?.streak ?? 0,
      missionTitle: mission?.title,
      missionCategory: mission?.category,
    })
      .then(() => getNotificationPermissionStatus())
      .then((status) => {
        setReminderStatus(status);
        setReminderEnabling(false);
      });
  };

  const handleDismissReminderBanner = () => {
    setReminderDismissed(true);
    AsyncStorage.setItem(REMINDER_BANNER_DISMISSED_KEY, "1");
  };

  const showReminderBanner =
    reminderStatus === "undetermined" && !reminderDismissed;

  const [previousStreak, setPreviousStreak] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(LAST_STREAK_KEY).then((stored) => {
      const parsed = parseInt(stored ?? "0", 10);
      setPreviousStreak(Number.isFinite(parsed) ? parsed : 0);
    });
  }, []);

  useEffect(() => {
    if (stats?.streak && stats.streak > 0) {
      AsyncStorage.setItem(LAST_STREAK_KEY, String(stats.streak));
      setPreviousStreak(stats.streak);
    }
  }, [stats?.streak]);

  const completed = mission?.completed || justCompleted;

  const showComebackCard =
    !missionLoading &&
    stats?.streak === 0 &&
    !completed &&
    previousStreak > 0;

  const tomorrowSeed = Math.floor(Date.now() / 86400000) + 1;
  const tomorrowDirective = getTomorrowDirective(tomorrowSeed);
  const dirCat = CATEGORY_COLORS[tomorrowDirective.category] ?? DEFAULT_CAT;
  const missionCat = mission?.category
    ? (CATEGORY_COLORS[mission.category] ?? DEFAULT_CAT)
    : DEFAULT_CAT;

  const countdownTotalSeconds = countdown.hours * 3600 + countdown.minutes * 60 + countdown.seconds;
  const countdownIsFinal = countdownTotalSeconds <= 10 && countdownTotalSeconds > 0;
  const countdownIntensity = countdownIsFinal ? Math.max(0, (10 - countdownTotalSeconds) / 10) : 0;

  useEffect(() => {
    Animated.timing(countdownScaleAnim, {
      toValue: 1 + countdownIntensity * 0.22,
      duration: 900,
      useNativeDriver: true,
    }).start();
  }, [countdownTotalSeconds]);

  useEffect(() => {
    const xpProgress = stats?.xpProgress ?? 0;
    const xpToNext = stats?.xpToNextLevel ?? 100;
    const pct = xpToNext > 0 ? Math.min(1, xpProgress / xpToNext) : 0;
    Animated.timing(levelProgressAnim, {
      toValue: pct,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [stats?.xpProgress, stats?.xpToNextLevel]);

  useEffect(() => {
    if (!mission || justCompleted) return;
    AsyncStorage.getItem(getTodayKey()).then((stored) => {
      if (!stored) return;
      try {
        const { missionId, xp } = JSON.parse(stored);
        if (missionId === mission.id) {
          restoredRef.current = true;
          setXpEarned(xp ?? mission.xpReward ?? 0);
          setJustCompleted(true);
        }
      } catch {}
    });
  }, [mission?.id]);

  useEffect(() => {
    if (completed) {
      if (restoredRef.current) {
        fadeAnim.setValue(1);
        scaleAnim.setValue(1);
        glowAnim.setValue(0);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 7,
            tension: 60,
            useNativeDriver: true,
          }),
        ]).start(() => {
          Animated.sequence([
            Animated.timing(glowAnim, { toValue: 1, duration: 280, useNativeDriver: false }),
            Animated.timing(glowAnim, { toValue: 0.25, duration: 480, useNativeDriver: false }),
          ]).start();
        });
      }
    }
  }, [completed]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const isStreakAtRisk = stats && stats.streak > 0 && !completed && countdown.hours < 6;

  const handleStreakFreeze = () => {
    activateFreeze.mutate(undefined, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      },
      onError: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      },
    });
  };

  const handleComplete = () => {
    if (!mission || completed || isPending) return;
    setIsPending(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    completeMission.mutate({ missionId: mission.id }, {
      onSuccess: (result) => {
        const earned = result.xpEarned ?? 0;
        setXpEarned(earned);
        setJustCompleted(true);
        setIsPending(false);
        AsyncStorage.setItem(
          getTodayKey(),
          JSON.stringify({ missionId: mission.id, xp: earned })
        );
        cancelStreakNotification();
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });

        if (result.leveledUp) {
          const levelName = LEVEL_NAMES[result.newLevel] ?? `Level ${result.newLevel}`;
          setTimeout(() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setLevelUpData({ level: result.newLevel, levelName });
            levelUpFadeAnim.setValue(0);
            levelUpScaleAnim.setValue(0.9);
            Animated.parallel([
              Animated.timing(levelUpFadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
              Animated.spring(levelUpScaleAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
            ]).start(() => {
              setTimeout(() => {
                Animated.timing(levelUpFadeAnim, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
                  setLevelUpData(null);
                });
              }, 2200);
            });
          }, 600);
        }
      },
      onError: () => {
        setIsPending(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      },
    });
  };

  const styles = makeStyles(colors);

  if (missionLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: topPad + 20 }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>LOADING DIRECTIVE...</Text>
      </View>
    );
  }

  return (
    <>
      {levelUpData && (
        <View style={styles.levelUpOverlay} pointerEvents="none">
          <Animated.View
            style={[
              styles.levelUpCard,
              { opacity: levelUpFadeAnim, transform: [{ scale: levelUpScaleAnim }] },
            ]}
          >
            <Text style={styles.levelUpEyebrow}>VITAL SYNC COMMAND</Text>
            <Text style={styles.levelUpTitle}>LEVEL UP</Text>
            <View style={styles.levelUpDivider} />
            <Text style={[styles.levelUpName, { color: colors.primary }]}>{levelUpData.levelName}</Text>
            <Text style={styles.levelUpSubtext}>RANK {levelUpData.level} ACHIEVED</Text>
          </Animated.View>
        </View>
      )}
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: botPad + 100 }}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerLabel}>VITAL SYNC</Text>
          <Text style={styles.headerTitle}>COMMAND CENTER</Text>
        </View>
        <View style={styles.streakBadge}>
          <MaterialCommunityIcons name="fire" size={14} color="#fb923c" />
          <Text style={styles.streakNum}>{stats?.streak ?? 0}</Text>
        </View>
      </View>

      {stats && (
        <View style={styles.lvlProgressWrap}>
          <View style={styles.lvlProgressTopRow}>
            <Text style={styles.lvlProgressRank}>
              LVL {stats.level} · {getLevelName(stats.level).toUpperCase()}
            </Text>
            <Text style={styles.lvlProgressXp}>
              {stats.xpProgress ?? 0} / {stats.xpToNextLevel ?? 100} XP
            </Text>
          </View>
          <View style={styles.lvlProgressTrack}>
            <Animated.View
              style={[
                styles.lvlProgressFill,
                {
                  width: levelProgressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0%", "100%"],
                  }),
                },
              ]}
            />
          </View>
        </View>
      )}

      {isStreakAtRisk && !completed && (
        <View style={styles.riskBanner}>
          <View style={styles.riskPulse} />
          <MaterialCommunityIcons name="alert" size={14} color="#f87171" />
          <Text style={styles.riskText} numberOfLines={1}>
            STREAK ENDANGERED · {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
          </Text>
          {stats?.streakFreezeAvailable && (
            <Pressable
              testID="streak-freeze-btn"
              style={({ pressed }) => [styles.shieldBtn, pressed && styles.shieldBtnPressed]}
              onPress={handleStreakFreeze}
              disabled={activateFreeze.isPending}
              hitSlop={6}
            >
              <Feather name="shield" size={11} color={colors.primary} />
              <Text style={styles.shieldBtnText}>{activateFreeze.isPending ? "…" : "SHIELD"}</Text>
            </Pressable>
          )}
        </View>
      )}

      {stats?.streakFrozenToday && !completed && (
        <View style={styles.frozenBanner}>
          <Feather name="shield" size={14} color={colors.primary} />
          <Text style={styles.frozenText}>
            STREAK SHIELD ACTIVE · {stats.streak}-DAY STREAK PROTECTED TODAY
          </Text>
        </View>
      )}

      {showComebackCard && (
        <View style={styles.comebackCard}>
          <View style={styles.comebackHeaderRow}>
            <View style={styles.comebackIconWrap}>
              <MaterialCommunityIcons name="fire" size={18} color="#fb923c" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.comebackTitle}>{previousStreak}-DAY STREAK ENDED</Text>
              <Text style={styles.comebackBody}>
                You built {previousStreak} consecutive days. Personal best:{" "}
                <Text style={styles.comebackBest}>
                  {Math.max(previousStreak, stats?.longestStreak ?? 0)} days
                </Text>{" "}
                — can you beat it?
              </Text>
            </View>
          </View>
          <Text style={styles.comebackFooter}>
            COMPLETE TODAY'S MISSION → DAY 1 OF YOUR NEXT STREAK → REBUILD FROM HERE
          </Text>
        </View>
      )}

      {showReminderBanner && (
        <View style={styles.reminderBanner}>
          <View style={styles.reminderBannerHeader}>
            <Feather name="bell" size={14} color={colors.primary} />
            <Text style={styles.reminderBannerTitle}>ENABLE DIRECTIVE REMINDERS</Text>
            <Pressable
              testID="dismiss-reminder-banner-btn"
              onPress={handleDismissReminderBanner}
              hitSlop={8}
              style={styles.reminderDismissBtn}
            >
              <Feather name="x" size={14} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <Text style={styles.reminderBannerBody}>
            Get a nightly nudge if your streak is about to reset — never lose progress to a missed directive.
          </Text>
          <Pressable
            testID="enable-reminders-btn"
            style={({ pressed }) => [
              styles.reminderEnableBtn,
              pressed && styles.reminderEnableBtnPressed,
              reminderEnabling && styles.reminderEnableBtnDisabled,
            ]}
            onPress={handleEnableReminders}
            disabled={reminderEnabling}
          >
            {reminderEnabling ? (
              <ActivityIndicator color="#000000" size="small" />
            ) : (
              <Text style={styles.reminderEnableBtnText}>ENABLE REMINDERS</Text>
            )}
          </Pressable>
        </View>
      )}

      {mission && (
        <View style={[styles.missionCard, { borderColor: missionCat.border, backgroundColor: missionCat.bg }]}>
          <View style={styles.missionCardHeader}>
            <View style={[styles.categoryBadge, { borderColor: missionCat.border }]}>
              <Text style={[styles.categoryText, { color: missionCat.color }]}>
                {mission.category}
              </Text>
            </View>
            <View style={styles.xpBadge}>
              <Feather name="zap" size={10} color={colors.primary} />
              <Text style={[styles.xpText, { color: colors.primary }]}>+{mission.xpReward} XP</Text>
            </View>
          </View>

          <Text style={styles.missionTitle}>{mission.title}</Text>

          {mission.briefing ? (
            <Text style={styles.missionBriefing}>{mission.briefing}</Text>
          ) : (
            <Text style={styles.missionDescription}>{mission.description}</Text>
          )}

          {completed && (
            <View style={styles.completedBadge}>
              <Feather name="check-circle" size={14} color={colors.primary} />
              <Text style={[styles.completedText, { color: colors.primary }]}>DIRECTIVE SECURED</Text>
            </View>
          )}
        </View>
      )}

      {!completed && mission ? (
        <Pressable
          testID="accept-mission-btn"
          style={({ pressed }) => [styles.acceptBtn, pressed && styles.acceptBtnPressed, isPending && styles.acceptBtnDisabled]}
          onPress={handleComplete}
          disabled={isPending}
        >
          {isPending ? (
            <ActivityIndicator color="#000000" size="small" />
          ) : (
            <>
              <Feather name="check" size={16} color="#000000" />
              <Text style={styles.acceptBtnText}>ACCEPT DIRECTIVE</Text>
            </>
          )}
        </Pressable>
      ) : completed ? (
        <Animated.View style={[styles.xpEarnedBanner, { opacity: fadeAnim }]}>
          <Feather name="zap" size={16} color={colors.primary} />
          <Text style={[styles.xpEarnedText, { color: colors.primary }]}>+{xpEarned || mission?.xpReward || 0} XP EARNED</Text>
        </Animated.View>
      ) : null}

      {completed && (
        <Animated.View style={[styles.tomorrowSection, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.tomorrowHeader}>
            <Text style={styles.tomorrowLabel}>INTEL RECEIVED</Text>
            <Text style={styles.tomorrowTitle}>TOMORROW'S DIRECTIVE</Text>
          </View>

          <Animated.View style={[styles.directiveCard, { backgroundColor: dirCat.bg, borderColor: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [dirCat.border, dirCat.color] }) }]}>
            <View style={styles.directiveCardInner}>
              <View style={styles.directiveTopRow}>
                <View style={[styles.categoryBadge, { borderColor: dirCat.border }]}>
                  <Text style={[styles.categoryText, { color: dirCat.color }]}>
                    {tomorrowDirective.category}
                  </Text>
                </View>
                <View style={styles.xpBadge}>
                  <Feather name="lock" size={9} color={dirCat.color} />
                  <Text style={[styles.xpText, { color: dirCat.color }]}>
                    {tomorrowDirective.xp} XP
                  </Text>
                </View>
              </View>

              <Text style={[styles.directiveTitle, { color: dirCat.color }]}>
                {tomorrowDirective.title}
              </Text>

              <View style={styles.directiveClassified}>
                <View style={[styles.classifiedLine, { backgroundColor: dirCat.color + "30" }]} />
                <Text style={[styles.classifiedText, { color: dirCat.color }]}>
                  DETAILS UNLOCK AT MIDNIGHT
                </Text>
                <View style={[styles.classifiedLine, { backgroundColor: dirCat.color + "30" }]} />
              </View>
            </View>

            <View style={[styles.directiveGlow, { shadowColor: dirCat.color }]} />
          </Animated.View>

          <Animated.View style={[styles.midnightRow, { transform: [{ scale: countdownScaleAnim }] }]}>
            <Feather
              name="clock"
              size={11}
              color={countdownIsFinal
                ? `rgba(74,222,128,${(0.55 + countdownIntensity * 0.45).toFixed(2)})`
                : colors.mutedForeground}
            />
            <Text
              style={[
                styles.midnightText,
                countdownIsFinal && {
                  color: `rgba(74,222,128,${(0.55 + countdownIntensity * 0.45).toFixed(2)})`,
                  textShadowColor: `rgba(74,222,128,${(0.25 + countdownIntensity * 0.75).toFixed(2)})`,
                  textShadowOffset: { width: 0, height: 0 },
                  textShadowRadius: 6 + countdownIntensity * 18,
                },
              ]}
            >
              UNLOCKS IN {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
            </Text>
          </Animated.View>
        </Animated.View>
      )}

      {!completed && (
        <View style={styles.countdownSection}>
          <Text style={styles.countdownLabel}>TODAY'S WINDOW CLOSES</Text>
          <Text style={styles.countdownTimer}>
            {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
          </Text>
        </View>
      )}
      </ScrollView>
    </>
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
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    headerLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 4,
      marginBottom: 4,
    },
    headerTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      color: colors.foreground,
      letterSpacing: 3,
    },
    streakBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(251,146,60,0.1)",
      borderWidth: 1,
      borderColor: "rgba(249,115,22,0.4)",
      borderRadius: colors.radius,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    streakNum: {
      fontFamily: "Inter_700Bold",
      fontSize: 16,
      color: "#fb923c",
    },
    riskBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 12,
      backgroundColor: "rgba(239,68,68,0.08)",
      borderWidth: 1,
      borderColor: "rgba(239,68,68,0.35)",
      borderRadius: colors.radius,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    riskPulse: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#f87171",
    },
    riskText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: "#f87171",
      letterSpacing: 2,
      flex: 1,
    },
    shieldBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(0,230,71,0.12)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.4)",
      borderRadius: 8,
      paddingVertical: 5,
      paddingHorizontal: 8,
      flexShrink: 0,
    },
    shieldBtnPressed: {
      backgroundColor: "rgba(0,230,71,0.22)",
    },
    shieldBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 1,
    },
    frozenBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 12,
      backgroundColor: "rgba(0,230,71,0.06)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.3)",
      borderRadius: colors.radius,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    frozenText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.primary,
      letterSpacing: 1.5,
      flex: 1,
    },
    comebackCard: {
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: "rgba(251,146,60,0.05)",
      borderWidth: 1,
      borderColor: "rgba(249,115,22,0.3)",
      borderRadius: colors.radius,
      padding: 16,
      gap: 12,
    },
    comebackHeaderRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },
    comebackIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: "rgba(251,146,60,0.1)",
      borderWidth: 1,
      borderColor: "rgba(249,115,22,0.3)",
      alignItems: "center",
      justifyContent: "center",
    },
    comebackTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 12,
      color: "#fb923c",
      letterSpacing: 2,
      marginBottom: 4,
    },
    comebackBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    comebackBest: {
      fontFamily: "Inter_700Bold",
      color: "#fb923c",
    },
    comebackFooter: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "rgba(251,146,60,0.6)",
      letterSpacing: 1,
      borderTopWidth: 1,
      borderTopColor: "rgba(249,115,22,0.1)",
      paddingTop: 12,
    },
    reminderBanner: {
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: "rgba(0,230,71,0.06)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.3)",
      borderRadius: colors.radius,
      padding: 16,
      gap: 10,
    },
    reminderBannerHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    reminderBannerTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.foreground,
      letterSpacing: 2,
      flex: 1,
    },
    reminderDismissBtn: {
      padding: 2,
    },
    reminderBannerBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    reminderEnableBtn: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      paddingVertical: 12,
    },
    reminderEnableBtnPressed: {
      opacity: 0.85,
      transform: [{ scale: 0.98 }],
    },
    reminderEnableBtnDisabled: {
      opacity: 0.6,
    },
    reminderEnableBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#000000",
      letterSpacing: 2,
    },
    missionCard: {
      marginHorizontal: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderRadius: colors.radius,
      padding: 20,
    },
    missionCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    categoryBadge: {
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    categoryText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 2,
    },
    xpBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
    },
    xpText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      letterSpacing: 1,
    },
    missionTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 20,
      color: colors.foreground,
      letterSpacing: 1,
      marginBottom: 10,
      textTransform: "uppercase",
    },
    missionBriefing: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 20,
    },
    missionDescription: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 20,
    },
    completedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: "rgba(0,230,71,0.2)",
    },
    completedText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      letterSpacing: 3,
    },
    acceptBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginHorizontal: 16,
      marginBottom: 24,
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      paddingVertical: 16,
    },
    acceptBtnPressed: {
      opacity: 0.85,
      transform: [{ scale: 0.98 }],
    },
    acceptBtnDisabled: {
      opacity: 0.6,
    },
    acceptBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: "#000000",
      letterSpacing: 3,
    },
    xpEarnedBanner: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 28,
      backgroundColor: "rgba(0,230,71,0.08)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.3)",
      borderRadius: colors.radius,
      paddingVertical: 12,
    },
    xpEarnedText: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      letterSpacing: 3,
    },
    tomorrowSection: {
      marginHorizontal: 16,
    },
    tomorrowHeader: {
      marginBottom: 14,
    },
    tomorrowLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 4,
      marginBottom: 4,
    },
    tomorrowTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 18,
      color: colors.foreground,
      letterSpacing: 3,
    },
    directiveCard: {
      borderWidth: 1,
      borderRadius: colors.radius,
      padding: 20,
      marginBottom: 10,
      position: "relative",
      overflow: "hidden",
    },
    directiveCardInner: {
      gap: 12,
    },
    directiveTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    directiveTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      letterSpacing: 2,
      textTransform: "uppercase",
    },
    directiveClassified: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    classifiedLine: {
      flex: 1,
      height: 1,
    },
    classifiedText: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 2,
    },
    directiveGlow: {
      position: "absolute",
      top: -20,
      right: -20,
      width: 80,
      height: 80,
      borderRadius: 40,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.2,
      shadowRadius: 30,
    },
    midnightRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 20,
    },
    midnightText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    countdownSection: {
      paddingHorizontal: 20,
      paddingTop: 8,
      alignItems: "center",
    },
    countdownLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 3,
      marginBottom: 8,
    },
    countdownTimer: {
      fontFamily: "Inter_700Bold",
      fontSize: 36,
      color: colors.foreground,
      letterSpacing: 4,
      opacity: 0.35,
    },
    lvlProgressWrap: {
      marginHorizontal: 16,
      marginBottom: 16,
      marginTop: -4,
    },
    lvlProgressTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 7,
    },
    lvlProgressRank: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.primary,
      letterSpacing: 2,
      opacity: 0.85,
    },
    lvlProgressXp: {
      fontFamily: "Inter_500Medium",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 1,
    },
    lvlProgressTrack: {
      height: 4,
      backgroundColor: "rgba(255,255,255,0.06)",
      borderRadius: 2,
      overflow: "hidden",
    },
    lvlProgressFill: {
      height: "100%",
      backgroundColor: colors.primary,
      borderRadius: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.6,
      shadowRadius: 4,
    },
    levelUpOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 50,
      alignItems: "center",
      paddingTop: 70,
      paddingHorizontal: 24,
    },
    levelUpCard: {
      backgroundColor: "#080808",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.6)",
      borderRadius: 20,
      paddingHorizontal: 28,
      paddingVertical: 22,
      alignItems: "center",
      width: "100%",
      maxWidth: 320,
      shadowColor: "#00e647",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.35,
      shadowRadius: 30,
      elevation: 10,
    },
    levelUpEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "rgba(0,230,71,0.7)",
      letterSpacing: 4,
      marginBottom: 8,
    },
    levelUpTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 26,
      color: "#ffffff",
      letterSpacing: 1,
    },
    levelUpDivider: {
      width: 48,
      height: 2,
      backgroundColor: "#00e647",
      marginVertical: 10,
    },
    levelUpName: {
      fontFamily: "Inter_700Bold",
      fontSize: 15,
      letterSpacing: 2,
    },
    levelUpSubtext: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 2,
      marginTop: 6,
    },
  });
}
