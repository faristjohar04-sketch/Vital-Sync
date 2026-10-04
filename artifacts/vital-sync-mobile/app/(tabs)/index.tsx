import {
  useGetTodayMission,
  useCompleteMission,
  useGetStats,
  useGetProfile,
  useGetOnboarding,
  useActivateStreakFreeze,
  getGetTodayMissionQueryKey,
  getGetStatsQueryKey,
  useGetDailyReward,
  useClaimDailyReward,
  getGetDailyRewardQueryKey,
  trackAnalyticsEvent,
  useGetTodayDirective,
  getGetTodayDirectiveQueryKey,
} from "@workspace/api-client-react";

const viewedDirectiveKeys = new Set<string>();
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import {
  cancelStreakNotification,
  scheduleStreakNotification,
  scheduleMorningBriefing,
  cancelMorningBriefing,
  getNotificationPermissionStatus,
  type NotificationPermissionStatus,
} from "@/hooks/useStreakNotifications";
import { runNudgeEnable, restoreNotificationNudgeState } from "@/lib/nudgeEnable";
import {
  createMissionCompleteNudgeScheduler,
  type MissionCompleteNudgeScheduler,
} from "@/lib/missionCompleteNudge";
import {
  createMissionCelebrationScheduler,
  type MissionCelebrationScheduler,
} from "@/lib/missionCelebration";
import {
  getNotificationNudgeContent,
  dismissNotificationNudge,
  openNotificationNudgeSettings,
  requestMissionCompleteNudge,
  type NotificationNudgeVariant,
} from "@/lib/notificationNudge";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useMissionCompletionFeedback } from "@/hooks/useMissionCompletionFeedback";
import { LoopingHeartbeat } from "@/components/LoopingHeartbeat";
import { MissionXpReceipt } from "@/components/MissionXpReceipt";
import { getMissionCompletionStorageKey } from "@/lib/productDay";

function getLocalDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

function getFirstName(fullName: string | undefined): string {
  if (!fullName) return "OPERATIVE";
  return fullName.split(" ")[0].toUpperCase();
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "GOOD MORNING";
  if (h < 17) return "GOOD AFTERNOON";
  return "GOOD EVENING";
}

const CATEGORY_COLORS: Record<string, { color: string; border: string; bg: string }> = {
  MOVEMENT:   { color: "#fb923c", border: "rgba(249,115,22,0.4)",  bg: "rgba(249,115,22,0.07)" },
  STRENGTH:   { color: "#60a5fa", border: "rgba(59,130,246,0.4)",  bg: "rgba(59,130,246,0.07)" },
  NUTRITION:  { color: "#4ade80", border: "rgba(34,197,94,0.4)",   bg: "rgba(34,197,94,0.07)"  },
  FITNESS:    { color: "#facc15", border: "rgba(234,179,8,0.4)",   bg: "rgba(234,179,8,0.07)"  },
  RECOVERY:   { color: "#c084fc", border: "rgba(168,85,247,0.4)",  bg: "rgba(168,85,247,0.07)" },
  DISCIPLINE: { color: "#f87171", border: "rgba(239,68,68,0.4)",   bg: "rgba(239,68,68,0.07)"  },
};
const DEFAULT_CAT = { color: "#00e647", border: "rgba(0,230,71,0.4)", bg: "rgba(0,230,71,0.07)" };

const PRIMARY_GOAL_MATCHES: Record<string, { label: string; categories: string[] }> = {
  lose_weight: { label: "Lose Weight", categories: ["MOVEMENT", "NUTRITION", "FITNESS"] },
  build_muscle: { label: "Build Muscle", categories: ["STRENGTH", "NUTRITION", "FITNESS"] },
  improve_endurance: { label: "Improve Endurance", categories: ["FITNESS", "MOVEMENT"] },
  improve_flexibility: { label: "Improve Flexibility", categories: ["RECOVERY", "MOVEMENT"] },
  athletic_performance: { label: "Athletic Performance", categories: ["FITNESS", "STRENGTH", "NUTRITION"] },
};

function getMissionGoalMatch(primaryGoal?: string | null, category?: string | null) {
  if (!primaryGoal || !category) return null;
  const match = PRIMARY_GOAL_MATCHES[primaryGoal];
  return match?.categories.includes(category.toUpperCase()) ? match.label : null;
}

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

// ── Streak chain + milestones ──────────────────────────────────────────────────

const MILESTONES: { days: number; label: string }[] = [
  { days: 3,   label: "3-Day Strike" },
  { days: 7,   label: "Week Warrior" },
  { days: 14,  label: "Fortnight Force" },
  { days: 21,  label: "21-Day Protocol" },
  { days: 30,  label: "30-Day Operator" },
  { days: 50,  label: "50-Day Elite" },
  { days: 75,  label: "75-Day Specialist" },
  { days: 100, label: "Century Commando" },
  { days: 180, label: "Half-Year Legend" },
  { days: 365, label: "One-Year Ghost" },
];

function getMilestone(streak: number) {
  const current = MILESTONES.find((m) => m.days === streak) ?? null;
  const next = MILESTONES.find((m) => m.days > streak) ?? null;
  if (!next) return { current, next: null, away: 0, progress: 100 };
  const prev = [...MILESTONES].reverse().find((m) => m.days <= streak)?.days ?? 0;
  const range = next.days - prev;
  const done = streak - prev;
  return { current, next, away: next.days - streak, progress: Math.round((done / range) * 100) };
}

const DOW = ["S", "M", "T", "W", "T", "F", "S"];

function buildChain(streak: number, todayDone: boolean) {
  // Window: 4 past days · today · 2 future days = 7 nodes
  // dayOffset: -4 (4 days ago) … 0 (today) … +2 (day after tomorrow)
  return Array.from({ length: 7 }, (_, i) => {
    const dayOffset = i - 4;
    const isToday = dayOffset === 0;
    const isFuture = dayOffset > 0;
    const daysAgo = -dayOffset;
    const coverage = todayDone ? streak - 1 : streak;
    const isDone = isFuture ? false : isToday ? todayDone : daysAgo <= coverage;
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return { isToday, isDone, isFuture, dow: d.getDay() };
  });
}

function StreakChainCard({ streak, completed }: { streak: number; completed: boolean }) {
  const colors = useColors();
  const pulseAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (completed) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [completed]);

  const chain = buildChain(streak, completed);
  const milestone = getMilestone(streak);

  const urgencyColor = completed ? "#00e647" : streak > 0 ? "#fb923c" : colors.mutedForeground;
  const urgencyMsg = completed
    ? `${streak}-DAY CHAIN SECURED.`
    : streak > 0
    ? `${streak}-DAY CHAIN AT RISK — COMPLETE TODAY.`
    : "START YOUR CHAIN — COMPLETE TODAY'S MISSION.";

  const chainSt = makeChainStyles(colors);

  return (
    <View style={chainSt.card}>
      {/* Header */}
      <View style={chainSt.header}>
        <View style={chainSt.headerLeft}>
          <MaterialCommunityIcons
            name="fire"
            size={14}
            color={completed ? "#00e647" : streak > 0 ? "#fb923c" : colors.mutedForeground}
          />
          <Text style={chainSt.headerLabel}>STREAK CHAIN</Text>
        </View>
        <View style={chainSt.headerRight}>
          <Text style={[chainSt.streakNum, { color: completed ? "#00e647" : streak > 0 ? "#fb923c" : colors.mutedForeground }]}>
            {streak}
          </Text>
          <Text style={chainSt.streakUnit}>DAYS</Text>
        </View>
      </View>

      {/* Chain nodes */}
      <View style={chainSt.chainRow}>
        {chain.map((day, i) => {
          const next = i < 6 ? chain[i + 1] : null;
          const connectorGreen = day.isDone && next?.isDone && !next?.isFuture;
          const connectorDashed = day.isFuture || next?.isFuture;
          return (
            <React.Fragment key={i}>
              <View style={chainSt.dayCell}>
                {day.isDone ? (
                  <View style={chainSt.nodeDone}>
                    <View style={chainSt.dotDone} />
                  </View>
                ) : day.isToday ? (
                  <Animated.View style={[chainSt.nodeToday, { opacity: pulseAnim }]}>
                    <View style={chainSt.dotToday} />
                  </Animated.View>
                ) : day.isFuture ? (
                  <View style={chainSt.nodeFuture}>
                    <View style={chainSt.dotFuture} />
                  </View>
                ) : (
                  <View style={chainSt.nodeEmpty}>
                    <View style={chainSt.dotEmpty} />
                  </View>
                )}
                <Text style={[
                  chainSt.dayLabel,
                  {
                    color: day.isToday
                      ? (day.isDone ? "#00e647" : "#fb923c")
                      : day.isDone
                      ? "rgba(0,230,71,0.6)"
                      : day.isFuture
                      ? colors.primary + "30"
                      : colors.border,
                  },
                ]}>
                  {day.isToday ? "NOW" : DOW[day.dow]}
                </Text>
              </View>
              {i < 6 && (
                <View style={[
                  chainSt.connector,
                  {
                    backgroundColor: connectorGreen
                      ? "#00e647"
                      : connectorDashed
                      ? "transparent"
                      : colors.border,
                    borderTopWidth: connectorDashed ? 1 : 0,
                    borderTopColor: colors.primary + "30",
                    borderStyle: connectorDashed ? "dashed" as const : "solid" as const,
                  },
                ]} />
              )}
            </React.Fragment>
          );
        })}
      </View>

      {/* Urgency message */}
      <Text style={[chainSt.urgency, { color: urgencyColor }]}>{urgencyMsg}</Text>

      {/* Milestone unlocked celebration */}
      {completed && milestone.current && (
        <View style={chainSt.milestoneSection}>
          <View style={chainSt.celebRow}>
            <View style={chainSt.celebIcon}>
              <Feather name="award" size={16} color="#00e647" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={chainSt.celebEyebrow}>MILESTONE UNLOCKED</Text>
              <Text style={chainSt.celebName}>{milestone.current.label}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Next milestone progress */}
      {milestone.next && (
        <View style={chainSt.milestoneSection}>
          <View style={chainSt.milestoneTopRow}>
            <View style={chainSt.milestoneTitleRow}>
              <Feather name="award" size={10} color={colors.mutedForeground + "80"} />
              <Text style={chainSt.milestoneLabel}>NEXT MILESTONE</Text>
            </View>
            <Text style={chainSt.milestoneAway}>
              {milestone.away === 1 ? "TOMORROW →" : `${milestone.away} DAYS AWAY`}
            </Text>
          </View>
          <View style={chainSt.progressTrack}>
            <View style={[chainSt.progressFill, { width: `${milestone.progress}%` as any }]} />
          </View>
          <View style={chainSt.milestoneFooter}>
            <Text style={chainSt.milestoneName}>{milestone.next.label}</Text>
            <Text style={chainSt.milestoneDays}>{milestone.next.days}-day chain</Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ── Streak Forecast Row (post-completion: today filled + 6 future empty) ──────

function buildForecast() {
  // index 0 = today, indices 1–6 = next 6 days
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return { isToday: i === 0, dow: d.getDay() };
  });
}

function StreakForecastRow({ streak }: { streak: number }) {
  const colors = useColors();
  const days = buildForecast();
  const glowPulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0.5, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const fst = StyleSheet.create({
    wrap: {
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: "rgba(0,230,71,0.15)",
    },
    eyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 3,
      textAlign: "center",
      marginBottom: 14,
      opacity: 0.7,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    cell: {
      flex: 1,
      alignItems: "center",
      gap: 6,
    },
    nodeToday: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(0,230,71,0.2)",
      borderWidth: 2,
      borderColor: "#00e647",
      alignItems: "center",
      justifyContent: "center",
    },
    dotToday: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: "#00e647",
      shadowColor: "#00e647",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.9,
      shadowRadius: 6,
    },
    nodeFuture: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      opacity: 0.35,
    },
    dotFuture: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.border,
    },
    connector: {
      height: 1,
      flex: 0.4,
      marginBottom: 22, // align with dot centres
    },
    labelToday: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: "#00e647",
      letterSpacing: 1.5,
    },
    labelFuture: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.border,
      letterSpacing: 1,
      opacity: 0.5,
    },
    streakNote: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "rgba(0,230,71,0.5)",
      letterSpacing: 2,
      textAlign: "center",
      marginTop: 12,
    },
  });

  return (
    <View style={fst.wrap}>
      <Text style={fst.eyebrow}>STREAK FORECAST</Text>
      <View style={fst.row}>
        {days.map((day, i) => {
          const next = i < 6 ? days[i + 1] : null;
          return (
            <React.Fragment key={i}>
              <View style={fst.cell}>
                {day.isToday ? (
                  <Animated.View style={[fst.nodeToday, { opacity: glowPulse }]}>
                    <View style={fst.dotToday} />
                  </Animated.View>
                ) : (
                  <View style={fst.nodeFuture}>
                    <View style={fst.dotFuture} />
                  </View>
                )}
                <Text style={day.isToday ? fst.labelToday : fst.labelFuture}>
                  {day.isToday ? "NOW" : DOW[day.dow]}
                </Text>
              </View>
              {next && (
                <View
                  style={[
                    fst.connector,
                    {
                      backgroundColor: day.isToday
                        ? "rgba(0,230,71,0.25)"
                        : "rgba(255,255,255,0.06)",
                    },
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
      {streak > 0 && (
        <Text style={fst.streakNote}>
          KEEP GOING — DAY {streak + 1} TOMORROW
        </Text>
      )}
    </View>
  );
}

// ── XP / Crate maps (mirror server) ────────────────────────────────────────
const XP_FOR_DAY: Record<number, number> = { 1: 50, 2: 75, 3: 100, 7: 150, 14: 200, 30: 300 };
const CRATE_FOR_DAY: Record<number, string> = { 7: "Supply", 14: "Tactical", 30: "Legendary" };
function xpForDay(day: number) { return XP_FOR_DAY[day] ?? 50; }
function crateForDay(day: number): string | null { return CRATE_FOR_DAY[day] ?? null; }

type DailyRewardData = {
  loginDay: number;
  xpBonus: number;
  crateType?: string | null;
  canClaim: boolean;
  streak?: number;
};

function DailyRewardCard({
  data,
  onClaim,
  isPending,
}: {
  data: DailyRewardData;
  onClaim: () => void;
  isPending: boolean;
}) {
  const colors = useColors();
  const st = makeDailyRewardStyles(colors);
  const { loginDay, xpBonus, crateType, canClaim } = data;

  const windowStart = Math.max(1, loginDay - 2);
  const days = Array.from({ length: 7 }, (_, i) => windowStart + i);

  const nextMilestone = [7, 14, 30].find(m => m > loginDay) ?? null;
  const daysToMilestone = nextMilestone ? nextMilestone - loginDay : null;

  const now = new Date();
  const midnight = new Date(now);
  midnight.setDate(midnight.getDate() + 1);
  midnight.setHours(0, 0, 0, 0);
  const msLeft = midnight.getTime() - now.getTime();
  const hLeft = Math.floor(msLeft / 3600000);
  const mLeft = Math.floor((msLeft % 3600000) / 60000);

  const nextXp = xpForDay(loginDay + 1);
  const nextCrate = crateForDay(loginDay + 1);

  return (
    <View style={st.card}>
      {/* Header */}
      <View style={st.header}>
        <View style={st.headerLeft}>
          <Feather name="gift" size={14} color="#f59e0b" />
          <Text style={st.headerLabel}>LOGIN REWARDS</Text>
        </View>
        <Text style={st.headerDay}>DAY {loginDay}</Text>
      </View>

      {/* 7-day strip */}
      <View style={st.strip}>
        {days.map(day => {
          const isClaimed = day < loginDay || (day === loginDay && !canClaim);
          const isToday = day === loginDay;
          const isFuture = day > loginDay;
          const crate = crateForDay(day);
          return (
            <View
              key={day}
              style={[
                st.dayCell,
                isToday && canClaim && st.dayCellTodayUnclaimed,
                isToday && !canClaim && st.dayCellTodayClaimed,
                isFuture && st.dayCellFuture,
              ]}
            >
              <Text style={[st.dayNum, isToday ? st.dayNumToday : isClaimed ? st.dayNumClaimed : st.dayNumFuture]}>
                D{day}
              </Text>
              <View style={[st.dayIconWrap, isClaimed && st.dayIconWrapClaimed, isToday && !isClaimed && st.dayIconWrapToday]}>
                {isClaimed ? (
                  <Feather name="check-circle" size={13} color="#f59e0b" />
                ) : crate ? (
                  <Feather name="gift" size={11} color={isToday ? "#f59e0b" : colors.mutedForeground + "50"} />
                ) : (
                  <Feather name="zap" size={10} color={isToday ? "#f59e0b" : colors.mutedForeground + "40"} />
                )}
              </View>
              <Text style={[st.dayLabel, isToday ? st.dayLabelToday : isClaimed ? st.dayLabelClaimed : st.dayLabelFuture]}>
                {crate ? crate.slice(0, 3) : `+${xpForDay(day)}`}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Footer */}
      <View style={st.footer}>
        {canClaim ? (
          <>
            <View style={{ flex: 1 }}>
              <Text style={st.rewardTitle}>
                {crateType ? `${crateType} Crate Ready` : `+${xpBonus} XP Ready`}
              </Text>
              {daysToMilestone !== null && daysToMilestone > 0 && daysToMilestone <= 7 && nextMilestone && (
                <Text style={st.rewardSub}>
                  {CRATE_FOR_DAY[nextMilestone]} Crate in {daysToMilestone}d
                </Text>
              )}
            </View>
            <Pressable
              style={({ pressed }) => [st.claimBtn, pressed && st.claimBtnPressed, isPending && st.claimBtnPending]}
              onPress={onClaim}
              disabled={isPending}
            >
              {isPending ? (
                <ActivityIndicator color="#000" size="small" />
              ) : (
                <Text style={st.claimBtnText}>CLAIM</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <View style={st.securedRow}>
                <Feather name="check-circle" size={12} color="#f59e0b" />
                <Text style={st.securedLabel}>SECURED</Text>
              </View>
              <Text style={st.nextLabel}>
                Day {loginDay + 1}: +{nextXp} XP{nextCrate ? ` + ${nextCrate}` : ""} in {hLeft}h {mLeft}m
              </Text>
            </View>
            {daysToMilestone !== null && daysToMilestone > 0 && nextMilestone && (
              <Text style={st.milestoneChip}>
                {daysToMilestone}d → {CRATE_FOR_DAY[nextMilestone]}
              </Text>
            )}
          </>
        )}
      </View>
    </View>
  );
}

export default function MissionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const queryClient = useQueryClient();
  const countdown = useCountdown();

  const {
    data: mission,
    isLoading: missionLoading,
    isError: missionError,
    isFetching: missionFetching,
    refetch: refetchMission,
  } = useGetTodayMission();
  const {
    data: directive,
    isLoading: directiveLoading,
    refetch: refetchDirective,
  } = useGetTodayDirective();
  const { data: stats } = useGetStats();
  const { data: profile } = useGetProfile();
  const { data: onboarding } = useGetOnboarding();
  const completeMission = useCompleteMission();
  const activateFreeze = useActivateStreakFreeze();
  const claimDailyReward = useClaimDailyReward();
  const { data: dailyReward } = useGetDailyReward();

  const [justCompleted, setJustCompleted] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const [completionReceipt, setCompletionReceipt] = useState<{
    xpEarned: number;
    newStreak?: number;
    leveledUp?: boolean;
    newLevel?: number;
    earnedBadge?: { name: string; icon: string; description: string } | null;
  } | null>(null);
  const {
    isPending,
    errorMessage: completionError,
    begin: beginCompletion,
    confirm: confirmCompletion,
    fail: failCompletion,
    reset: resetCompletion,
  } = useMissionCompletionFeedback(mission?.id);
  const [levelUpData, setLevelUpData] = useState<{ level: number; levelName: string } | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebStreakCount, setCelebStreakCount] = useState(0);
  const [streakRecovered, setStreakRecovered] = useState(false);
  const dateKeyRef = useRef(getLocalDateKey());

  useEffect(() => {
    void trackAnalyticsEvent("mission_viewed", {}, { platform: "mobile", screen: "mission" });
  }, []);

  const levelUpFadeAnim = useRef(new Animated.Value(0)).current;
  const levelUpScaleAnim = useRef(new Animated.Value(0.9)).current;
  const celebFadeAnim = useRef(new Animated.Value(0)).current;
  const celebScaleAnim = useRef(new Animated.Value(0.85)).current;
  const celebrationSchedulerRef = useRef<MissionCelebrationScheduler | null>(null);
  const completionNudgeSchedulerRef = useRef<MissionCompleteNudgeScheduler | null>(null);
  const levelUpStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelUpDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appStateRef = useRef(AppState.currentState);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const levelProgressAnim = useRef(new Animated.Value(0)).current;
  const restoredRef = useRef(false);

  useEffect(() => {
    return () => {
      celebrationSchedulerRef.current?.cancel();
      if (levelUpStartTimerRef.current !== null) {
        clearTimeout(levelUpStartTimerRef.current);
      }
      if (levelUpDismissTimerRef.current !== null) {
        clearTimeout(levelUpDismissTimerRef.current);
      }
      celebFadeAnim.stopAnimation();
      celebScaleAnim.stopAnimation();
      levelUpFadeAnim.stopAnimation();
      levelUpScaleAnim.stopAnimation();
    };
  }, [celebFadeAnim, celebScaleAnim, levelUpFadeAnim, levelUpScaleAnim]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      appStateRef.current = nextState;
      if (nextState === "active") return;

      // Animations and timers can be interrupted while the app is backgrounded.
      // Dismiss the overlays instead of allowing stale callbacks to replay them
      // when the app becomes active again.
      celebrationSchedulerRef.current?.cancel();
      celebrationSchedulerRef.current = null;
      completionNudgeSchedulerRef.current?.markCompletionAnimationFinished();
      completionNudgeSchedulerRef.current = null;
      celebFadeAnim.stopAnimation();
      celebScaleAnim.stopAnimation();
      celebFadeAnim.setValue(0);
      celebScaleAnim.setValue(0.85);
      setShowCelebration(false);

      if (levelUpStartTimerRef.current !== null) {
        clearTimeout(levelUpStartTimerRef.current);
        levelUpStartTimerRef.current = null;
      }
      if (levelUpDismissTimerRef.current !== null) {
        clearTimeout(levelUpDismissTimerRef.current);
        levelUpDismissTimerRef.current = null;
      }
      levelUpFadeAnim.stopAnimation();
      levelUpScaleAnim.stopAnimation();
      levelUpFadeAnim.setValue(0);
      levelUpScaleAnim.setValue(0.9);
      setLevelUpData(null);
    });

    return () => subscription.remove();
  }, [
    celebFadeAnim,
    celebScaleAnim,
    levelUpFadeAnim,
    levelUpScaleAnim,
  ]);

  const [reminderStatus, setReminderStatus] = useState<NotificationPermissionStatus | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(true);
  const [reminderEnabling, setReminderEnabling] = useState(false);
  const nudgeEnableInFlight = useRef(false);
  const [showNotifNudge, setShowNotifNudge] = useState(false);
  const [nudgeVariant, setNudgeVariant] = useState<NotificationNudgeVariant>("undetermined");
  const nudgeShownRef = useRef(false);
  const deniedNudgeShownRef = useRef(false);
  const nudgeContent = getNotificationNudgeContent(nudgeVariant);
  useEffect(() => {
    if (directive) {
      const directiveKey = `${directive.id}:${directive.date}`;
      if (viewedDirectiveKeys.has(directiveKey)) return;
      viewedDirectiveKeys.add(directiveKey);
      void trackAnalyticsEvent("directive_viewed", {
        directiveType: directive.directive,
        primaryPillar: directive.primaryPillar,
        confidence: directive.confidence,
      }, { platform: "mobile", screen: "mission" });
    }
  }, [directive]);

  // Keep the daily mission actionable when the app stays open overnight or
  // returns from the background after midnight.
  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout>;
    const refreshDailyData = () => {
      const nextDateKey = getLocalDateKey();
      const crossedIntoNewDay = nextDateKey !== dateKeyRef.current;
      if (crossedIntoNewDay) {
        dateKeyRef.current = nextDateKey;
        restoredRef.current = false;
        setJustCompleted(false);
        setXpEarned(0);
        setStreakRecovered(false);
        resetCompletion();
      }
      void queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetDailyRewardQueryKey() });
    };
    const scheduleNextMidnight = () => {
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      midnightTimer = setTimeout(() => {
        refreshDailyData();
        scheduleNextMidnight();
      }, Math.max(1000, midnight.getTime() - Date.now() + 10));
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshDailyData();
    });
    scheduleNextMidnight();
    return () => {
      clearTimeout(midnightTimer);
      subscription.remove();
    };
  }, [queryClient]);

  useEffect(() => {
    void restoreNotificationNudgeState(
      { setReminderStatus, setReminderDismissed },
      { nudgeShownRef, deniedNudgeShownRef },
    );
  }, []);

  const handleEnableReminders = () => {
    setReminderEnabling(true);
    const ctx = {
      streak: stats?.streak ?? 0,
      missionTitle: mission?.title,
      missionCategory: mission?.category,
    };
    Promise.all([
      scheduleStreakNotification(ctx),
      scheduleMorningBriefing(ctx),
    ])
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

  const handleNudgeDismiss = () => {
    // Mark the nudge as handled before hiding it so a second completion cannot
    // schedule it while the AsyncStorage write is still in flight.
    void dismissNotificationNudge(
      { nudgeShownRef, deniedNudgeShownRef },
      nudgeVariant,
    );
    setShowNotifNudge(false);
  };

  const handleNudgeOpenSettings = () => {
    openNotificationNudgeSettings(setShowNotifNudge);
  };

  const handleNudgeEnable = () => {
    void runNudgeEnable(
      {
        streak: stats?.streak ?? 0,
        missionTitle: mission?.title,
        missionCategory: mission?.category,
      },
      {
        setReminderEnabling,
        setReminderStatus,
        setShowNotifNudge,
        setReminderDismissed,
      },
      nudgeEnableInFlight,
    );
  };

  const showReminderBanner = reminderStatus === "undetermined" && !reminderDismissed;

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
    !missionLoading && stats?.streak === 0 && !completed && previousStreak > 0;

  const tomorrowSeed = Math.floor(Date.now() / 86400000) + 1;
  const tomorrowDirective = getTomorrowDirective(tomorrowSeed);
  const dirCat = CATEGORY_COLORS[tomorrowDirective.category] ?? DEFAULT_CAT;
  const missionCat = mission?.category
    ? (CATEGORY_COLORS[mission.category] ?? DEFAULT_CAT)
    : DEFAULT_CAT;
  const missionGoalMatch = getMissionGoalMatch(onboarding?.primaryGoal, mission?.category);

  const countdownTotalSeconds = countdown.hours * 3600 + countdown.minutes * 60 + countdown.seconds;
  const countdownIsFinal = countdownTotalSeconds <= 10 && countdownTotalSeconds > 0;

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
    AsyncStorage.getItem(getMissionCompletionStorageKey()).then((stored) => {
      if (!stored) return;
      try {
        const parsed = JSON.parse(stored);
        if (parsed.missionId === mission.id) {
          restoredRef.current = true;
          const xp = parsed.xp ?? mission.xpReward ?? 0;
          setXpEarned(xp);
          setCompletionReceipt({
            xpEarned: xp,
            newStreak: parsed.newStreak,
            leveledUp: parsed.leveledUp,
            newLevel: parsed.newLevel,
            earnedBadge: parsed.earnedBadge,
          });
          setJustCompleted(true);
        }
      } catch {}
    });
  }, [mission?.id]);

  useEffect(() => {
    if (completed) {
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: false,
      }).start();

      if (restoredRef.current) {
        fadeAnim.setValue(1);
        scaleAnim.setValue(1);
        glowAnim.setValue(0);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        Animated.parallel([
          Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
        ]).start(() => {
          Animated.sequence([
            Animated.timing(glowAnim, { toValue: 1, duration: 280, useNativeDriver: false }),
            Animated.timing(glowAnim, { toValue: 0.25, duration: 480, useNativeDriver: false }),
          ]).start();
        });
      }
    }
  }, [completed]);

  const isStreakAtRisk = stats && stats.streak > 0 && !completed && countdown.hours < 6;
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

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

  const handleClaimReward = () => {
    claimDailyReward.mutate(undefined, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        queryClient.invalidateQueries({ queryKey: getGetDailyRewardQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      },
      onError: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      },
    });
  };

  const handleComplete = () => {
    if (!mission || completed || isPending) return;
    if (!beginCompletion()) return;
    completeMission.mutate({ missionId: mission.id }, {
      onSuccess: (result) => {
        confirmCompletion();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const earned = result.xpEarned ?? 0;
        const nudgeScheduler = createMissionCompleteNudgeScheduler(setShowNotifNudge);
        completionNudgeSchedulerRef.current = nudgeScheduler;
        setXpEarned(earned);
        setStreakRecovered(result.streakRecovered ?? false);
        const earnedBadge = result.earnedBadges?.[0]
          ? {
              name: result.earnedBadges[0].name,
              icon: result.earnedBadges[0].icon,
              description: result.earnedBadges[0].description,
            }
          : null;
        void trackAnalyticsEvent("mission_completed", {
          xpEarned: earned,
          streak: result.newStreak,
        }, { platform: "mobile", screen: "mission" });
        void trackAnalyticsEvent("activation_completed", {
          milestone: "mission_completed",
        }, { platform: "mobile", screen: "mission" });
        setJustCompleted(true);
        const receiptData = {
          missionId: mission.id,
          xp: earned,
          newStreak: result.newStreak,
          leveledUp: result.leveledUp,
          newLevel: result.newLevel,
          earnedBadge,
        };
        AsyncStorage.setItem(getMissionCompletionStorageKey(), JSON.stringify(receiptData));
        setCompletionReceipt({
          xpEarned: earned,
          newStreak: result.newStreak,
          leveledUp: result.leveledUp,
          newLevel: result.newLevel,
          earnedBadge,
        });

        // ── Completion celebration overlay ──
        if (appStateRef.current === "active") {
          setCelebStreakCount(result.newStreak);
          setShowCelebration(true);
          celebFadeAnim.setValue(0);
          celebScaleAnim.setValue(0.85);
          celebrationSchedulerRef.current?.cancel();
          const celebrationScheduler = createMissionCelebrationScheduler(
            () => {
              Animated.timing(celebFadeAnim, {
                toValue: 0,
                duration: 350,
                useNativeDriver: true,
              }).start();
            },
            () => {
              setShowCelebration(false);
              nudgeScheduler.markCompletionAnimationFinished();
              celebrationSchedulerRef.current = null;
              completionNudgeSchedulerRef.current = null;
            },
          );
          celebrationSchedulerRef.current = celebrationScheduler;
          Animated.parallel([
            Animated.timing(celebFadeAnim, { toValue: 1, duration: 320, useNativeDriver: true }),
            Animated.spring(celebScaleAnim, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
          ]).start();
          celebrationScheduler.start();
        } else {
          nudgeScheduler.markCompletionAnimationFinished();
          completionNudgeSchedulerRef.current = null;
        }
        cancelStreakNotification();
        cancelMorningBriefing();
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });

        // Show notification nudge if permissions undetermined/denied and not shown before.
        // Each variant has its own one-time flag so a denied user who previously saw
        // the undetermined nudge still gets the Settings deep-link nudge.
        getNotificationPermissionStatus().then((status) => {
          setReminderStatus(status);
          requestMissionCompleteNudge({
            status,
            nudgeShownRef,
            deniedNudgeShownRef,
            setNudgeVariant,
            requestNudge: nudgeScheduler.requestNudge,
          });
        });

        if (result.leveledUp) {
          const levelName = LEVEL_NAMES[result.newLevel] ?? `Level ${result.newLevel}`;
          if (appStateRef.current !== "active") return;
          levelUpStartTimerRef.current = setTimeout(() => {
            levelUpStartTimerRef.current = null;
            if (appStateRef.current !== "active") return;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setLevelUpData({ level: result.newLevel, levelName });
            levelUpFadeAnim.setValue(0);
            levelUpScaleAnim.setValue(0.9);
            Animated.parallel([
              Animated.timing(levelUpFadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
              Animated.spring(levelUpScaleAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
            ]).start(() => {
              if (appStateRef.current !== "active") return;
              levelUpDismissTimerRef.current = setTimeout(() => {
                levelUpDismissTimerRef.current = null;
                if (appStateRef.current !== "active") return;
                Animated.timing(levelUpFadeAnim, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
                  setLevelUpData(null);
                });
              }, 2200);
            });
          }, 600);
        }
      },
      onError: () => {
        failCompletion();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      },
    });
  };

  const styles = makeStyles(colors);
  const firstName = getFirstName(profile?.name);
  const greeting = getGreeting();

  const missionAction = (
    <>
      {missionError && !mission && (
        <View
          style={styles.missionErrorCard}
          accessibilityRole="alert"
        >
          <View style={styles.missionErrorIcon}>
            <Feather name="alert-triangle" size={20} color="#fb923c" />
          </View>
          <Text style={styles.missionErrorTitle}>DIRECTIVE UNAVAILABLE</Text>
          <Text style={styles.missionErrorBody}>
            Your mission did not load. Retry now so today&apos;s XP and streak stay within reach.
          </Text>
          <Pressable
            testID="retry-mission-btn"
            accessibilityRole="button"
            accessibilityLabel="Retry today's mission"
            style={({ pressed }) => [
              styles.missionRetryBtn,
              pressed && { opacity: 0.82 },
              missionFetching && { opacity: 0.6 },
            ]}
            onPress={() => void refetchMission()}
            disabled={missionFetching}
          >
            {missionFetching ? (
              <ActivityIndicator color="#000000" size="small" />
            ) : (
              <>
                <Feather name="refresh-cw" size={14} color="#000000" />
                <Text style={styles.missionRetryText}>RETRY MISSION</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* ── HERO MISSION CARD ── */}
      {mission && !completed && (
        <View style={[styles.heroCard, { borderColor: missionCat.border }]}>
          {/* Glow accent top-right */}
          <View style={[styles.heroGlowAccent, { backgroundColor: missionCat.color }]} />

          {directiveLoading && !directive ? (
            <View style={{ marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center", minHeight: 60 }}>
              <ActivityIndicator color={colors.primary} size="small" />
            </View>
          ) : directive ? (
            <View style={{ marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <MaterialCommunityIcons name="radar" size={12} color={colors.primary} />
                  <Text style={styles.heroCardEyebrow}>SYSTEM DIRECTIVE</Text>
                </View>
                <View style={{ backgroundColor: "rgba(0,230,71,0.1)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, borderWidth: 1, borderColor: "rgba(0,230,71,0.3)" }}>
                  <Text style={{ fontFamily: "Inter_700Bold", fontSize: 8, color: colors.primary, letterSpacing: 1 }}>{directive.confidence.replace('_', ' ')}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Text style={{ fontFamily: "Inter_700Bold", fontSize: 20, color: colors.foreground, letterSpacing: 1 }}>{directive.directive}</Text>
                <View style={{ backgroundColor: colors.secondary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 }}>{directive.primaryPillar.replace('_', ' ').toUpperCase()}</Text>
                </View>
              </View>
              <Text style={{ fontFamily: "Inter_400Regular", fontSize: 13, color: colors.foreground, lineHeight: 20, opacity: 0.9 }}>{directive.reason}</Text>
            </View>
          ) : null}

          <View style={styles.heroCardTopRow}>
            <Text style={styles.heroCardEyebrow}>{directive ? "PRIMARY MISSION" : "TODAY'S DIRECTIVE"}</Text>
            <View style={[styles.catBadge, { borderColor: missionCat.border }]}>
              <Text style={[styles.catBadgeText, { color: missionCat.color }]}>{mission.category}</Text>
            </View>
          </View>

          <Text style={styles.heroMissionTitle}>{mission.title}</Text>

          <Text style={styles.heroMissionDesc}>
            {mission.briefing ?? mission.description}
          </Text>

          {missionGoalMatch && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Matched to your ${missionGoalMatch} goal. Edit mission profile.`}
              onPress={() => router.push("/onboarding")}
              style={({ pressed }) => [styles.profileMatchChip, pressed && styles.profileMatchChipPressed]}
            >
              <Feather name="target" size={12} color={colors.primary} />
              <Text style={styles.profileMatchText}>MATCHED TO: {missionGoalMatch.toUpperCase()}</Text>
              <Text style={styles.profileMatchEdit}>EDIT</Text>
            </Pressable>
          )}

          <View style={styles.heroXpRow}>
            <View style={[styles.heroXpChip, { backgroundColor: missionCat.bg, borderColor: missionCat.border }]}>
              <Feather name="zap" size={11} color={missionCat.color} />
              <Text style={[styles.heroXpText, { color: missionCat.color }]}>+{mission.xpReward} XP</Text>
            </View>
          </View>

          {/* ── STREAK STAKES ── */}
          <View style={styles.stakesRow}>
            {(stats?.streak ?? 0) > 0 ? (
              <>
                <Feather
                  name={isStreakAtRisk ? "alert-triangle" : "trending-up"}
                  size={11}
                  color={isStreakAtRisk ? "#f97316" : "#f59e0b"}
                />
                <Text style={[styles.stakesText, isStreakAtRisk && styles.stakesTextUrgent]}>
                  {stats?.streak}-day streak on the line
                </Text>
                <Text style={
                  isStreakAtRisk
                    ? styles.stakesCountdown
                    : countdown.hours < 12
                    ? styles.stakesCountdownAmber
                    : styles.stakesCountdownSoft
                }>
                  · {pad(countdown.hours)}h {pad(countdown.minutes)}m left
                </Text>
              </>
            ) : (
              <>
                <Feather name="star" size={11} color={colors.primary} />
                <Text style={[styles.stakesText, styles.stakesTextNew]}>
                  Complete to start your first streak
                </Text>
              </>
            )}
          </View>

          <Pressable
            testID="accept-mission-btn"
            accessibilityRole="button"
            accessibilityLabel={completionError ? "Retry mission confirmation" : "Complete mission"}
            style={({ pressed }) => [
              styles.beginBtn,
              pressed && styles.beginBtnPressed,
              isPending && styles.beginBtnDisabled,
            ]}
            onPress={handleComplete}
            disabled={isPending}
          >
            {isPending ? (
              <ActivityIndicator color="#000000" size="small" />
            ) : (
              <>
                <Feather name={completionError ? "refresh-cw" : "check"} size={16} color="#000000" />
                <Text style={styles.beginBtnText}>{completionError ? "RETRY CONFIRMATION" : "COMPLETE MISSION"}</Text>
              </>
            )}
          </Pressable>
          {completionError && (
            <Text
              testID="mission-completion-error"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.missionErrorBody}
            >
              {completionError}
            </Text>
          )}
        </View>
      )}
    </>
  );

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
      {/* ── Notification nudge bottom sheet ── */}
      <Modal
        visible={showNotifNudge}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={handleNudgeDismiss}
      >
        <Pressable style={styles.nudgeBackdrop} onPress={handleNudgeDismiss}>
          <Pressable style={styles.nudgeSheet} onPress={() => {}}>
            {/* Handle bar */}
            <View style={styles.nudgeHandle} />

            {/* Bell icon */}
            <View style={styles.nudgeIconWrap}>
              <Feather name={nudgeVariant === "denied" ? "settings" : "bell"} size={28} color={colors.primary} />
            </View>

            <Text style={styles.nudgeTitle}>
              {nudgeContent.title}
            </Text>
            <Text style={styles.nudgeBody}>
              {nudgeVariant === "denied"
                ? "Update your notification settings to receive tomorrow's directive and stay on mission."
                : "Get your morning mission briefing at 7am and a 9pm streak alert so you never miss a day."}
            </Text>

            {/* Tomorrow directive preview */}
            <View style={styles.nudgeDirectivePreview}>
              <View style={styles.nudgeDirectiveRow}>
                <Feather name="lock" size={10} color={colors.mutedForeground} />
                <Text style={styles.nudgeDirectiveLabel}>TOMORROW'S DIRECTIVE</Text>
              </View>
              <Text style={styles.nudgeDirectiveTitle}>INTEL INCOMING — ENABLE TO UNLOCK</Text>
            </View>

            {/* Actions */}
            {nudgeVariant === "denied" ? (
              <Pressable
                testID="notif-nudge-settings-btn"
                style={({ pressed }) => [styles.nudgeEnableBtn, pressed && { opacity: 0.85 }]}
                onPress={handleNudgeOpenSettings}
              >
                <Text style={styles.nudgeEnableBtnText}>{nudgeContent.cta}</Text>
              </Pressable>
            ) : (
              <Pressable
                testID="notif-nudge-enable-btn"
                style={({ pressed }) => [styles.nudgeEnableBtn, pressed && { opacity: 0.85 }, reminderEnabling && { opacity: 0.6 }]}
                onPress={handleNudgeEnable}
                disabled={reminderEnabling}
              >
                {reminderEnabling
                  ? <ActivityIndicator color="#000000" size="small" />
                  : <Text style={styles.nudgeEnableBtnText}>ENABLE NOTIFICATIONS</Text>
                }
              </Pressable>
            )}

            <Pressable
              testID="notif-nudge-dismiss-btn"
              style={({ pressed }) => [styles.nudgeDismissBtn, pressed && { opacity: 0.7 }]}
              onPress={handleNudgeDismiss}
            >
              <Text style={styles.nudgeDismissBtnText}>Not now</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Completion celebration overlay ── */}
      {showCelebration && (
        <Animated.View
          style={[styles.celebOverlay, { opacity: celebFadeAnim }]}
          pointerEvents="none"
        >
          <Animated.View style={[styles.celebCard, { transform: [{ scale: celebScaleAnim }] }]}>
            <Text style={styles.celebEyebrow}>VITAL SYNC COMMAND</Text>
            <View style={styles.celebXpRow}>
              <Feather name="zap" size={22} color="#00e647" />
              <Text style={styles.celebXpNum}>+{xpEarned} XP</Text>
            </View>
            <View style={styles.celebDivider} />
            <Text style={styles.celebTitle}>MISSION COMPLETE</Text>
            {celebStreakCount > 0 && (
              <Text style={styles.celebStreak}>
                DAY {celebStreakCount} CHAIN {streakRecovered ? "RECOVERED" : "SECURED"}
              </Text>
            )}
          </Animated.View>
        </Animated.View>
      )}

      {/* Level-up overlay */}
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
        contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad + 110 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── GREETING SECTION ── */}
        <View style={styles.greetingSection}>
          {/* Full-width centered pulse — absolute background layer */}
          <View style={styles.greetingPulseBg} pointerEvents="none">
            <LoopingHeartbeat width={screenWidth} opacity={0.28} trackOpacity={0.06} />
          </View>
          {/* Foreground text */}
          <Text style={styles.greetingEyebrow}>{greeting}</Text>
          <Text style={styles.greetingName}>{firstName}</Text>
          <View style={styles.greetingDayRow}>
            <MaterialCommunityIcons name="fire" size={15} color="#fb923c" />
            <Text style={styles.greetingDay}>DAY {stats?.streak ?? 0}</Text>
            {stats && (
              <View style={styles.greetingXpChip}>
                <Feather name="zap" size={10} color={colors.primary} />
                <Text style={styles.greetingXpText}>{(stats.xp ?? 0).toLocaleString()} XP</Text>
              </View>
            )}
          </View>
          <Text style={styles.greetingTagline}>KEEP THE PROMISE.</Text>
        </View>

        {/* Keep today&apos;s mission above supporting stats and rewards on mobile. */}
        {missionAction}

        {/* ── XP LEVEL BAR ── */}
        {stats && (
          <View style={styles.levelBarWrap}>
            <View style={styles.levelBarRow}>
              <Text style={styles.levelBarLabel}>LVL {stats.level} · {getLevelName(stats.level).toUpperCase()}</Text>
              <Text style={styles.levelBarXp}>{stats.xpProgress ?? 0} / {stats.xpToNextLevel ?? 100} XP</Text>
            </View>
            <View style={styles.levelBarTrack}>
              <Animated.View
                style={[
                  styles.levelBarFill,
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

        {/* ── DAILY LOGIN REWARD ── */}
        {dailyReward && (
          <DailyRewardCard
            data={dailyReward}
            onClaim={handleClaimReward}
            isPending={claimDailyReward.isPending}
          />
        )}

        {/* ── STREAK CHAIN CARD ── */}
        <StreakChainCard streak={stats?.streak ?? 0} completed={completed} />

        {/* ── STATUS BANNERS ── */}
        {isStreakAtRisk && (
          <View style={styles.riskBanner}>
            <View style={styles.riskPulse} />
            <MaterialCommunityIcons name="alert" size={13} color="#f87171" />
            <Text style={styles.riskText} numberOfLines={1}>
              STREAK AT RISK · {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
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
            <Feather name="shield" size={13} color={colors.primary} />
            <Text style={styles.frozenText}>STREAK SHIELD ACTIVE · {stats.streak}-DAY STREAK PROTECTED</Text>
          </View>
        )}

        {showComebackCard && (
          <View style={styles.comebackCard}>
            <View style={styles.comebackRow}>
              <MaterialCommunityIcons name="fire" size={16} color="#fb923c" />
              <View style={{ flex: 1 }}>
                <Text style={styles.comebackTitle}>{previousStreak}-DAY STREAK ENDED</Text>
                <Text style={styles.comebackBody}>
                  Complete today → start your next streak. Personal best:{" "}
                  <Text style={styles.comebackBest}>{Math.max(previousStreak, stats?.longestStreak ?? 0)} days</Text>
                </Text>
              </View>
            </View>
          </View>
        )}

        {showReminderBanner && (
          <View style={styles.reminderBanner}>
            <View style={styles.reminderRow}>
              <Feather name="bell" size={13} color={colors.primary} />
              <Text style={styles.reminderTitle}>ENABLE DIRECTIVE REMINDERS</Text>
              <Pressable testID="dismiss-reminder-banner-btn" onPress={handleDismissReminderBanner} hitSlop={8}>
                <Feather name="x" size={14} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Text style={styles.reminderBody}>7am mission briefing + 9pm streak alert — silenced automatically when you complete your directive.</Text>
            <Pressable
              testID="enable-reminders-btn"
              style={({ pressed }) => [styles.reminderBtn, pressed && { opacity: 0.8 }, reminderEnabling && { opacity: 0.6 }]}
              onPress={handleEnableReminders}
              disabled={reminderEnabling}
            >
              {reminderEnabling
                ? <ActivityIndicator color="#000000" size="small" />
                : <Text style={styles.reminderBtnText}>ENABLE REMINDERS</Text>}
            </Pressable>
          </View>
        )}

        {/* ── MISSION COMPLETE CARD ── */}
        {completed && mission && (
          <Animated.View
            style={[
              styles.completeCard,
              { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
            ]}
          >
            <Animated.View
              style={[
                styles.completeGlowBorder,
                {
                  borderColor: glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["rgba(0,230,71,0.35)", "rgba(0,230,71,0.9)"],
                  }),
                },
              ]}
            >
              <View style={styles.completeCheckCircle}>
                <Feather name="check" size={28} color="#000000" />
              </View>

              <Text style={styles.completeHeadline}>MISSION COMPLETE</Text>
              <Text style={styles.completeObjectives}>1 OF 1 OBJECTIVES COMPLETED</Text>

              {/* ── PROGRESS RECEIPT ── */}
              <View style={styles.receiptContainer}>
                <View style={styles.receiptRow}>
                  <MissionXpReceipt
                    xpEarned={completionReceipt?.xpEarned ?? xpEarned}
                    labelStyle={styles.receiptLabel}
                    valueStyle={[styles.receiptValue, { color: colors.primary }]}
                  />
                </View>
                <View style={styles.receiptDivider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>CHAIN STATUS</Text>
                  <Text style={[styles.receiptValue, { color: "#fb923c" }]}>{(completionReceipt?.newStreak ?? stats?.streak ?? 0)} DAY STREAK</Text>
                </View>
                <View style={styles.receiptDivider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>RANK</Text>
                  <Text style={styles.receiptValue}>{getLevelName(completionReceipt?.newLevel ?? stats?.level ?? 1).toUpperCase()}</Text>
                </View>
                <View style={styles.receiptDivider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>NEXT RANK</Text>
                  <Text style={styles.receiptValue}>
                    {stats
                      ? (stats.xpToNextLevel ?? 0) > 0
                        ? `${stats.xpToNextLevel} XP AWAY`
                        : "MAX RANK"
                      : "SYNCING"}
                  </Text>
                </View>

                {completionReceipt?.earnedBadge && (
                  <>
                    <View style={styles.receiptDivider} />
                    <Pressable
                      style={styles.earnedBadgeRow}
                      onPress={() => router.push("/badges")}
                      testID="newly-earned-badge"
                    >
                      <View style={styles.earnedBadgeLeft}>
                        <View style={styles.earnedBadgeIconWrap}>
                          <Feather name={completionReceipt.earnedBadge.icon as any} size={14} color="#00e647" />
                        </View>
                        <View>
                          <Text style={styles.earnedBadgeTitle}>BADGE UNLOCKED</Text>
                          <Text style={styles.earnedBadgeName}>{completionReceipt.earnedBadge.name.toUpperCase()}</Text>
                        </View>
                      </View>
                      <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                    </Pressable>
                  </>
                )}
              </View>

              <View style={styles.completeTaglineWrap}>
                <View style={styles.completeTaglineLine} />
                <Text style={styles.completeTagline}>PROMISE KEPT.</Text>
                <View style={styles.completeTaglineLine} />
              </View>

              {/* ── STREAK FORECAST ── */}
              <StreakForecastRow streak={stats?.streak ?? 0} />
            </Animated.View>
          </Animated.View>
        )}

        {/* ── RETURN TOMORROW CUE ── */}
        {completed && (
          <Animated.View style={{ opacity: fadeAnim }}>
            <View style={styles.tomorrowSection}>
              <Text style={styles.tomorrowEyebrow}>INTEL RECEIVED</Text>
              <Text style={styles.tomorrowTitle}>TOMORROW'S DIRECTIVE</Text>
            </View>

            <Animated.View
              style={[
                styles.directiveCard,
                {
                  backgroundColor: dirCat.bg,
                  borderColor: glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [dirCat.border, dirCat.color],
                  }),
                },
              ]}
            >
              <View style={styles.directiveTopRow}>
                <View style={[styles.catBadge, { borderColor: dirCat.border }]}>
                  <Text style={[styles.catBadgeText, { color: dirCat.color }]}>{tomorrowDirective.category}</Text>
                </View>
                <View style={styles.heroXpRow}>
                  <Feather name="lock" size={10} color={dirCat.color} />
                  <Text style={[styles.heroXpText, { color: dirCat.color }]}>{tomorrowDirective.xp} XP</Text>
                </View>
              </View>

              <Text style={[styles.directiveTitle, { color: dirCat.color }]}>{tomorrowDirective.title}</Text>

              <View style={styles.classifiedRow}>
                <View style={[styles.classifiedLine, { backgroundColor: dirCat.color + "30" }]} />
                <Text style={[styles.classifiedText, { color: dirCat.color }]}>DETAILS UNLOCK AT MIDNIGHT</Text>
                <View style={[styles.classifiedLine, { backgroundColor: dirCat.color + "30" }]} />
              </View>
            </Animated.View>

            <View style={styles.returnTomorrowCard}>
              <Feather
                name="clock"
                size={16}
                color={countdownIsFinal ? colors.primary : colors.mutedForeground}
              />
              <View style={styles.returnTomorrowCopy}>
                <Text style={styles.returnTomorrowEyebrow}>NEXT STEP</Text>
                <Text style={styles.returnTomorrowTitle}>RETURN TOMORROW</Text>
              </View>
              <Text
                style={[
                  styles.returnTomorrowTimer,
                  countdownIsFinal && { color: colors.primary },
                ]}
              >
                {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
              </Text>
            </View>
          </Animated.View>
        )}

        {/* ── MISSION PROGRESS ── */}
        <View style={styles.progressSection}>
          <View style={styles.progressLabelRow}>
            <Text style={styles.progressLabel}>MISSION PROGRESS</Text>
            <Animated.Text
              style={[
                styles.progressPct,
                { color: completed ? colors.primary : colors.mutedForeground },
              ]}
            >
              {completed ? "100%" : "0%"}
            </Animated.Text>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0%", "100%"],
                  }),
                },
              ]}
            />
          </View>
        </View>

        {/* ── IDENTITY SECTION ── */}
        {stats && (
          <View style={styles.identitySection}>
            <Text style={styles.identityEyebrow}>WHO YOU'RE BECOMING</Text>
            <View style={styles.identityCard}>
              <View style={styles.identityItem}>
                <Text style={styles.identityLabel}>IDENTITY</Text>
                <Text style={styles.identityValue}>{getLevelName(stats.level).toUpperCase()}</Text>
              </View>
              <View style={styles.identityDivider} />
              <View style={styles.identityItem}>
                <Text style={styles.identityLabel}>LEVEL</Text>
                <Text style={[styles.identityValue, { color: colors.primary }]}>{stats.level}</Text>
              </View>
              <View style={styles.identityDivider} />
              <View style={styles.identityItem}>
                <Text style={styles.identityLabel}>STREAK</Text>
                <Text style={[styles.identityValue, { color: "#fb923c" }]}>{stats.streak}D</Text>
              </View>
              <View style={styles.identityDivider} />
              <View style={styles.identityItem}>
                <Text style={styles.identityLabel}>XP</Text>
                <Text style={[styles.identityValue, { color: colors.primary }]}>
                  {(stats.xp ?? 0).toLocaleString()}
                </Text>
              </View>
            </View>

            {/* ── XP progress toward next level ── */}
            <View style={styles.idXpBarWrap}>
              <View style={styles.idXpBarRow}>
                <Text style={styles.idXpBarLeft}>
                  LVL {stats.level} · {getLevelName(stats.level).toUpperCase()}
                </Text>
                <Text style={styles.idXpBarRight}>
                  {(stats.xpToNextLevel ?? 0).toLocaleString()} XP TO NEXT LEVEL
                </Text>
              </View>
              <View style={styles.idXpTrack}>
                <View
                  style={[
                    styles.idXpFill,
                    { width: `${Math.min(100, stats.xpProgress ?? 0)}%` as any },
                  ]}
                />
              </View>
            </View>
          </View>
        )}

        {/* ── TOMORROW'S DIRECTIVE (after completion) ── */}
        {completed && (
          <Animated.View style={{ opacity: fadeAnim }}>
            {/* ── BONUS XP ACTIONS ── */}
            <View style={styles.bonusSection}>
              <View style={styles.bonusTitleRow}>
                <View style={styles.bonusTitleLine} />
                <Text style={styles.bonusEyebrow}>STACK MORE XP TODAY</Text>
                <View style={styles.bonusTitleLine} />
              </View>
              <View style={styles.bonusRow}>
                <Pressable
                  style={({ pressed }) => [styles.bonusCard, pressed && styles.bonusCardPressed]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/(tabs)/train");
                  }}
                >
                  <View style={styles.bonusCardTop}>
                    <MaterialCommunityIcons name="dumbbell" size={20} color={colors.primary} />
                    <View style={styles.bonusXpBadge}>
                      <Feather name="zap" size={9} color={colors.primary} />
                      <Text style={styles.bonusXpText}>+50 XP</Text>
                    </View>
                  </View>
                  <Text style={styles.bonusCardLabel}>LOG WORKOUT</Text>
                  <Text style={styles.bonusCardSub}>Earn XP in Train tab</Text>
                  <Feather name="chevron-right" size={13} color={colors.border} style={styles.bonusArrow} />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.bonusCard, styles.bonusCardOrange, pressed && styles.bonusCardPressed]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/(tabs)/nutrition");
                  }}
                >
                  <View style={styles.bonusCardTop}>
                    <Feather name="coffee" size={20} color="#fb923c" />
                    <View style={[styles.bonusXpBadge, styles.bonusXpBadgeOrange]}>
                      <Feather name="zap" size={9} color="#fb923c" />
                      <Text style={[styles.bonusXpText, { color: "#fb923c" }]}>+40 XP</Text>
                    </View>
                  </View>
                  <Text style={styles.bonusCardLabel}>LOG FUEL</Text>
                  <Text style={styles.bonusCardSub}>Earn XP in Fuel tab</Text>
                  <Feather name="chevron-right" size={13} color={colors.border} style={styles.bonusArrow} />
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Countdown (not completed) */}
        {!completed && (
          <View style={styles.windowRow}>
            <Text style={styles.windowLabel}>TODAY'S WINDOW CLOSES IN</Text>
            <Text style={styles.windowTimer}>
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
    missionErrorCard: {
      marginHorizontal: 20,
      marginBottom: 20,
      padding: 22,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: "rgba(251,146,60,0.35)",
      backgroundColor: colors.card,
      alignItems: "center",
    },
    missionErrorIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: "rgba(251,146,60,0.35)",
      backgroundColor: "rgba(251,146,60,0.10)",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    missionErrorTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 15,
      color: colors.foreground,
      letterSpacing: 1.4,
      textAlign: "center",
    },
    missionErrorBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      lineHeight: 19,
      color: colors.mutedForeground,
      textAlign: "center",
      marginTop: 7,
      marginBottom: 16,
    },
    missionRetryBtn: {
      minHeight: 44,
      minWidth: 180,
      paddingHorizontal: 20,
      borderRadius: colors.radius,
      backgroundColor: colors.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    missionRetryText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#000000",
      letterSpacing: 1.8,
    },

    // ── Greeting ──
    greetingSection: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 20,
      marginBottom: 4,
      position: "relative",
      overflow: "hidden",
    },
    greetingPulseBg: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    greetingEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 4,
      marginBottom: 4,
    },
    greetingName: {
      fontFamily: "Inter_700Bold",
      fontSize: 34,
      color: colors.foreground,
      letterSpacing: 2,
      marginBottom: 8,
    },
    greetingDayRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 14,
    },
    greetingDay: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: "#fb923c",
      letterSpacing: 2,
    },
    greetingXpChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(0,230,71,0.1)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.25)",
      borderRadius: 20,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    greetingXpText: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.primary,
      letterSpacing: 1,
    },
    greetingTagline: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: colors.primary,
      letterSpacing: 4,
    },

    // ── Level bar ──
    levelBarWrap: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    levelBarRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    levelBarLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.primary,
      letterSpacing: 2,
      opacity: 0.85,
    },
    levelBarXp: {
      fontFamily: "Inter_400Regular",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 1,
    },
    levelBarTrack: {
      height: 4,
      backgroundColor: "rgba(255,255,255,0.06)",
      borderRadius: 2,
      overflow: "hidden",
    },
    levelBarFill: {
      height: "100%",
      backgroundColor: colors.primary,
      borderRadius: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.7,
      shadowRadius: 6,
    },

    // ── Status banners ──
    riskBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 20,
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
    },
    shieldBtnPressed: { backgroundColor: "rgba(0,230,71,0.22)" },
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
      marginHorizontal: 20,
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
      marginHorizontal: 20,
      marginBottom: 12,
      backgroundColor: "rgba(251,146,60,0.05)",
      borderWidth: 1,
      borderColor: "rgba(249,115,22,0.3)",
      borderRadius: colors.radius,
      padding: 14,
    },
    comebackRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    comebackTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#fb923c",
      letterSpacing: 2,
      marginBottom: 3,
    },
    comebackBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
      lineHeight: 17,
    },
    comebackBest: {
      fontFamily: "Inter_700Bold",
      color: "#fb923c",
    },
    reminderBanner: {
      marginHorizontal: 20,
      marginBottom: 16,
      backgroundColor: "rgba(0,230,71,0.06)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.3)",
      borderRadius: colors.radius,
      padding: 14,
      gap: 8,
    },
    reminderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    reminderTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.foreground,
      letterSpacing: 2,
      flex: 1,
    },
    reminderBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
      lineHeight: 17,
    },
    reminderBtn: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      paddingVertical: 11,
    },
    reminderBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#000000",
      letterSpacing: 2,
    },

    // ── Hero mission card ──
    heroCard: {
      marginHorizontal: 20,
      marginBottom: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderRadius: 20,
      padding: 22,
      overflow: "hidden",
      position: "relative",
    },
    heroGlowAccent: {
      position: "absolute",
      top: -30,
      right: -30,
      width: 100,
      height: 100,
      borderRadius: 50,
      opacity: 0.07,
    },
    heroCardTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    heroCardEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 4,
    },
    catBadge: {
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    catBadgeText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 2,
    },
    heroMissionTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 26,
      color: colors.foreground,
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 12,
      lineHeight: 32,
    },
    heroMissionDesc: {
      fontFamily: "Inter_400Regular",
      fontSize: 14,
      color: colors.mutedForeground,
      lineHeight: 21,
      marginBottom: 18,
    },
    profileMatchChip: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      borderRadius: 7,
      backgroundColor: "rgba(0,230,71,0.06)",
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    profileMatchChipPressed: {
      opacity: 0.65,
    },
    profileMatchText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 1,
    },
    profileMatchEdit: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.primary,
      letterSpacing: 1,
      opacity: 0.5,
    },
    heroXpRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 10,
    },
    heroXpChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    heroXpText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      letterSpacing: 1,
    },
    stakesRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 5,
      marginBottom: 20,
    },
    stakesText: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#f59e0b",
      letterSpacing: 0.3,
    },
    stakesTextNew: {
      color: colors.primary,
    },
    stakesTextUrgent: {
      color: "#f97316",
    },
    stakesCountdown: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#f97316",       // orange  — < 6 h (isStreakAtRisk)
      letterSpacing: 0.3,
    },
    stakesCountdownAmber: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: "#f59e0b",       // amber   — 6–12 h (afternoon window)
      letterSpacing: 0.3,
    },
    stakesCountdownSoft: {
      fontFamily: "Inter_400Regular",
      fontSize: 11,
      color: colors.mutedForeground, // muted   — > 12 h (morning)
      letterSpacing: 0.3,
    },
    beginBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 18,
    },
    beginBtnPressed: {
      opacity: 0.85,
      transform: [{ scale: 0.98 }],
    },
    beginBtnDisabled: {
      opacity: 0.6,
    },
    beginBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 14,
      color: "#000000",
      letterSpacing: 3,
    },

    // ── Mission complete card ──
    completeCard: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    completeGlowBorder: {
      borderWidth: 1,
      borderRadius: 20,
      backgroundColor: "rgba(0,230,71,0.05)",
      padding: 28,
      alignItems: "center",
      gap: 10,
    },
    completeCheckCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.5,
      shadowRadius: 20,
    },
    completeHeadline: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      color: colors.foreground,
      letterSpacing: 3,
      textAlign: "center",
    },
    completeObjectives: {
      fontFamily: "Inter_400Regular",
      fontSize: 12,
      color: colors.mutedForeground,
      letterSpacing: 2,
      textAlign: "center",
    },
    completeRewardsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 20,
      marginTop: 4,
    },
    completeReward: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    completeRewardText: {
      fontFamily: "Inter_700Bold",
      fontSize: 14,
      color: colors.primary,
      letterSpacing: 2,
    },
    receiptContainer: {
      width: "100%",
      backgroundColor: "rgba(0,0,0,0.2)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      borderRadius: 12,
      padding: 14,
      marginTop: 4,
      gap: 12,
    },
    receiptRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    receiptLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    receiptValue: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: colors.foreground,
      letterSpacing: 1,
    },
    receiptDivider: {
      height: 1,
      backgroundColor: "rgba(0,230,71,0.1)",
    },
    earnedBadgeRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: "rgba(0,230,71,0.05)",
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      marginTop: 4,
    },
    earnedBadgeLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    earnedBadgeIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "rgba(0,230,71,0.1)",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.3)",
    },
    earnedBadgeTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "#00e647",
      letterSpacing: 2,
      marginBottom: 2,
    },
    earnedBadgeName: {
      fontFamily: "Inter_700Bold",
      fontSize: 12,
      color: colors.foreground,
      letterSpacing: 1,
    },
    completeTaglineWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 16,
      width: "100%",
    },
    completeTaglineLine: {
      flex: 1,
      height: 1,
      backgroundColor: "rgba(0,230,71,0.2)",
    },
    completeTagline: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      color: colors.primary,
      letterSpacing: 4,
    },

    // ── Progress bar ──
    progressSection: {
      marginHorizontal: 20,
      marginBottom: 24,
    },
    progressLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    progressLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 3,
    },
    progressPct: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      letterSpacing: 1,
    },
    progressTrack: {
      height: 6,
      backgroundColor: "rgba(255,255,255,0.06)",
      borderRadius: 3,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: colors.primary,
      borderRadius: 3,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.8,
      shadowRadius: 6,
    },

    // ── Identity section ──
    identitySection: {
      marginHorizontal: 20,
      marginBottom: 28,
    },
    identityEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 4,
      marginBottom: 12,
    },
    identityCard: {
      flexDirection: "row",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 16,
      paddingHorizontal: 8,
    },
    identityItem: {
      flex: 1,
      alignItems: "center",
      gap: 4,
    },
    identityDivider: {
      width: 1,
      backgroundColor: colors.border,
      marginVertical: 4,
    },
    identityLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    identityValue: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: colors.foreground,
      letterSpacing: 1,
      textAlign: "center",
    },

    // ── Identity XP progress bar ──
    idXpBarWrap: {
      marginTop: 12,
    },
    idXpBarRow: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      marginBottom: 6,
    },
    idXpBarLeft: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 2,
      opacity: 0.85,
    },
    idXpBarRight: {
      fontFamily: "Inter_400Regular",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 0.5,
    },
    idXpTrack: {
      height: 4,
      backgroundColor: "rgba(255,255,255,0.06)",
      borderRadius: 2,
      overflow: "hidden" as const,
    },
    idXpFill: {
      height: "100%" as any,
      backgroundColor: colors.primary,
      borderRadius: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.6,
      shadowRadius: 6,
    },

    // ── Tomorrow directive ──
    tomorrowSection: {
      paddingHorizontal: 20,
      marginBottom: 14,
    },
    tomorrowEyebrow: {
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
      marginHorizontal: 20,
      borderWidth: 1,
      borderRadius: 16,
      padding: 20,
      marginBottom: 10,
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
    classifiedRow: {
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
    countdownRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 20,
      marginBottom: 10,
    },
    countdownText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    returnTomorrowCard: {
      marginHorizontal: 20,
      marginBottom: 18,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primary + "55",
      backgroundColor: colors.primary + "0D",
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    returnTomorrowCopy: {
      flex: 1,
      gap: 3,
    },
    returnTomorrowEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      color: colors.mutedForeground,
      letterSpacing: 2,
    },
    returnTomorrowTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 14,
      color: colors.foreground,
      letterSpacing: 1.5,
    },
    returnTomorrowTimer: {
      fontFamily: "Inter_700Bold",
      fontSize: 15,
      color: colors.mutedForeground,
      letterSpacing: 1,
    },

    // ── Window countdown (pre-completion) ──
    windowRow: {
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 4,
      gap: 6,
    },
    windowLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 3,
    },
    windowTimer: {
      fontFamily: "Inter_700Bold",
      fontSize: 32,
      color: colors.foreground,
      letterSpacing: 4,
      opacity: 0.2,
    },

    // ── Bonus XP actions ──
    bonusSection: {
      marginHorizontal: 20,
      marginTop: 8,
      marginBottom: 4,
    },
    bonusTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
    },
    bonusTitleLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    bonusEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 3,
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    bonusRow: {
      flexDirection: "row",
      gap: 10,
    },
    bonusCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      borderRadius: 14,
      padding: 14,
      gap: 5,
    },
    bonusCardOrange: {
      borderColor: "rgba(251,146,60,0.2)",
    },
    bonusCardPressed: {
      opacity: 0.65,
    },
    bonusCardTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    bonusXpBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      backgroundColor: "rgba(0,230,71,0.08)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    bonusXpBadgeOrange: {
      backgroundColor: "rgba(251,146,60,0.08)",
      borderColor: "rgba(251,146,60,0.2)",
    },
    bonusXpText: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: colors.primary,
      letterSpacing: 1,
    },
    bonusCardLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 12,
      color: colors.foreground,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    bonusCardSub: {
      fontFamily: "Inter_400Regular",
      fontSize: 10,
      color: colors.mutedForeground,
    },
    bonusArrow: {
      alignSelf: "flex-end",
      marginTop: 4,
    },

    // ── Completion celebration overlay ──
    celebOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 40,
      backgroundColor: "rgba(0,0,0,0.78)",
      alignItems: "center",
      justifyContent: "center",
    },
    celebCard: {
      backgroundColor: "#080808",
      borderWidth: 1.5,
      borderColor: "rgba(0,230,71,0.55)",
      borderRadius: 24,
      paddingHorizontal: 32,
      paddingVertical: 30,
      alignItems: "center",
      width: "82%",
      maxWidth: 320,
      shadowColor: "#00e647",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.45,
      shadowRadius: 44,
      elevation: 12,
    },
    celebEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "rgba(0,230,71,0.65)",
      letterSpacing: 4,
      marginBottom: 16,
    },
    celebXpRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    celebXpNum: {
      fontFamily: "Inter_700Bold",
      fontSize: 52,
      color: "#00e647",
      letterSpacing: -1,
    },
    celebDivider: {
      width: 48,
      height: 2,
      backgroundColor: "rgba(0,230,71,0.35)",
      marginVertical: 16,
    },
    celebTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 18,
      color: "#ffffff",
      letterSpacing: 3,
      marginBottom: 8,
    },
    celebStreak: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      color: "rgba(0,230,71,0.65)",
      letterSpacing: 3,
    },

    // ── Level-up overlay ──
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

    // ── Notification nudge bottom sheet ──
    nudgeBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.72)",
      justifyContent: "flex-end",
    },
    nudgeSheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.border,
      paddingTop: 12,
      paddingBottom: 36,
      paddingHorizontal: 24,
      alignItems: "center",
    },
    nudgeHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      marginBottom: 24,
    },
    nudgeIconWrap: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: "rgba(0,230,71,0.08)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.25)",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 20,
    },
    nudgeTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 16,
      letterSpacing: 3,
      color: colors.foreground,
      textAlign: "center",
      marginBottom: 10,
    },
    nudgeBody: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 20,
    },
    nudgeDirectivePreview: {
      width: "100%",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.2)",
      borderRadius: 12,
      backgroundColor: "rgba(0,230,71,0.04)",
      paddingHorizontal: 16,
      paddingVertical: 14,
      marginBottom: 24,
      gap: 6,
    },
    nudgeDirectiveRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    nudgeDirectiveLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 2,
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    nudgeDirectiveTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      letterSpacing: 1.5,
      color: "rgba(0,230,71,0.45)",
      textTransform: "uppercase",
    },
    nudgeEnableBtn: {
      width: "100%",
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    nudgeEnableBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      letterSpacing: 2,
      color: "#000000",
    },
    nudgeDismissBtn: {
      paddingVertical: 10,
      paddingHorizontal: 24,
    },
    nudgeDismissBtnText: {
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      color: colors.mutedForeground,
    },
  });
}

function makeChainStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    card: {
      marginHorizontal: 20,
      marginBottom: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 18,
      gap: 14,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    headerLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 3,
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    headerRight: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 3,
    },
    streakNum: {
      fontFamily: "Inter_700Bold",
      fontSize: 22,
      letterSpacing: -0.5,
    },
    streakUnit: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 2,
      color: colors.mutedForeground,
    },
    chainRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    dayCell: {
      alignItems: "center",
      gap: 5,
      width: 28,
    },
    connector: {
      flex: 1,
      height: 1.5,
      marginBottom: 18,
    },
    nodeDone: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,230,71,0.15)",
      borderWidth: 2,
      borderColor: "#00e647",
      shadowColor: "#00e647",
      shadowRadius: 6,
      shadowOpacity: 0.45,
      shadowOffset: { width: 0, height: 0 },
      elevation: 3,
    },
    dotDone: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#00e647",
    },
    nodeToday: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(251,146,60,0.12)",
      borderWidth: 2,
      borderColor: "#fb923c",
    },
    dotToday: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: "rgba(251,146,60,0.75)",
    },
    nodeEmpty: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
      borderWidth: 2,
      borderColor: colors.border,
      opacity: 0.45,
    },
    dotEmpty: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: colors.border,
    },
    // Future day nodes — hollow with a faint green tint, no fill
    nodeFuture: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
      borderWidth: 1.5,
      borderColor: colors.primary + "35",
    },
    dotFuture: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: colors.primary + "30",
    },
    dayLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    urgency: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 1.5,
      textAlign: "center",
      textTransform: "uppercase",
    },
    milestoneSection: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
      gap: 8,
    },
    milestoneTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    milestoneTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    milestoneLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 2,
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    milestoneAway: {
      fontFamily: "Inter_700Bold",
      fontSize: 8,
      letterSpacing: 1,
      color: "rgba(0,230,71,0.6)",
      textTransform: "uppercase",
    },
    progressTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: "rgba(0,230,71,0.5)",
      borderRadius: 2,
    },
    milestoneFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    milestoneName: {
      fontFamily: "Inter_700Bold",
      fontSize: 12,
      color: colors.foreground,
    },
    milestoneDays: {
      fontFamily: "Inter_400Regular",
      fontSize: 10,
      color: colors.mutedForeground,
    },
    celebRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    celebIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: "rgba(0,230,71,0.12)",
      borderWidth: 1,
      borderColor: "rgba(0,230,71,0.35)",
      alignItems: "center",
      justifyContent: "center",
    },
    celebEyebrow: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 2,
      color: "#00e647",
      textTransform: "uppercase",
      marginBottom: 2,
    },
    celebName: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: colors.foreground,
    },
  });
}

function makeDailyRewardStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    card: {
      marginHorizontal: 20,
      marginBottom: 16,
      backgroundColor: "rgba(245,158,11,0.04)",
      borderWidth: 1,
      borderColor: "rgba(245,158,11,0.25)",
      borderRadius: 16,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 10,
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    headerLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 10,
      letterSpacing: 2,
      color: "#f59e0b",
      textTransform: "uppercase",
    },
    headerDay: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 2,
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    strip: {
      flexDirection: "row",
      paddingHorizontal: 10,
      paddingBottom: 12,
      gap: 3,
    },
    dayCell: {
      flex: 1,
      alignItems: "center",
      gap: 4,
      borderRadius: 10,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: "transparent",
    },
    dayCellTodayUnclaimed: {
      backgroundColor: "rgba(245,158,11,0.14)",
      borderColor: "rgba(245,158,11,0.4)",
    },
    dayCellTodayClaimed: {
      backgroundColor: "rgba(245,158,11,0.07)",
      borderColor: "rgba(245,158,11,0.15)",
    },
    dayCellFuture: {
      opacity: 0.3,
    },
    dayNum: {
      fontFamily: "Inter_700Bold",
      fontSize: 7,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    dayNumToday: { color: "#f59e0b" },
    dayNumClaimed: { color: "rgba(245,158,11,0.55)" },
    dayNumFuture: { color: colors.mutedForeground },
    dayIconWrap: {
      width: 26,
      height: 26,
      borderRadius: 7,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.card,
    },
    dayIconWrapClaimed: { backgroundColor: "rgba(245,158,11,0.2)" },
    dayIconWrapToday: { backgroundColor: "rgba(245,158,11,0.22)" },
    dayLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 7,
      textAlign: "center",
      textTransform: "uppercase",
    },
    dayLabelToday: { color: "#f59e0b" },
    dayLabelClaimed: { color: "rgba(245,158,11,0.45)" },
    dayLabelFuture: { color: colors.mutedForeground + "50" },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: "rgba(245,158,11,0.15)",
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
    rewardTitle: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: colors.foreground,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    rewardSub: {
      fontFamily: "Inter_400Regular",
      fontSize: 10,
      color: colors.mutedForeground,
      marginTop: 3,
    },
    claimBtn: {
      backgroundColor: "#f59e0b",
      borderRadius: 10,
      paddingHorizontal: 22,
      paddingVertical: 11,
      alignItems: "center",
      justifyContent: "center",
      minWidth: 76,
    },
    claimBtnPressed: { opacity: 0.82 },
    claimBtnPending: { opacity: 0.55 },
    claimBtnText: {
      fontFamily: "Inter_700Bold",
      fontSize: 12,
      letterSpacing: 2,
      color: "#000",
    },
    securedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 3,
    },
    securedLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 11,
      letterSpacing: 2,
      color: "rgba(245,158,11,0.75)",
      textTransform: "uppercase",
    },
    nextLabel: {
      fontFamily: "Inter_400Regular",
      fontSize: 10,
      color: colors.mutedForeground,
    },
    milestoneChip: {
      fontFamily: "Inter_700Bold",
      fontSize: 9,
      letterSpacing: 1,
      color: "rgba(245,158,11,0.65)",
      textTransform: "uppercase",
      textAlign: "right",
    },
  });
}

