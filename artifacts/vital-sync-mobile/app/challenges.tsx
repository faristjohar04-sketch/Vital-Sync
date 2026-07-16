import React from "react";
import {
  ScrollView, View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetChallenges, useGetBossBattles, useStartBossBattle, useCheckInBossBattle,
  useEnrollChallenge,
  getGetChallengesQueryKey, getGetBossBattlesQueryKey, getGetStatsQueryKey,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

function getCategoryStyle(cat: string) {
  const c = (cat ?? "").toLowerCase();
  if (c.includes("fat")) return { color: "#fb923c", border: "rgba(251,146,60,0.4)", bg: "rgba(251,146,60,0.1)" };
  if (c.includes("muscle")) return { color: "#facc15", border: "rgba(250,204,21,0.4)", bg: "rgba(250,204,21,0.1)" };
  if (c.includes("discipline")) return { color: "#a78bfa", border: "rgba(167,139,250,0.4)", bg: "rgba(167,139,250,0.1)" };
  return { color: "#00e647", border: "rgba(0,230,71,0.4)", bg: "rgba(0,230,71,0.1)" };
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function ChallengesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const queryClient = useQueryClient();

  const { data: challenges, isLoading: challengesLoading } = useGetChallenges();
  const { data: bossBattles, isLoading: bossLoading } = useGetBossBattles();
  const startBoss = useStartBossBattle();
  const checkInBoss = useCheckInBossBattle();
  const enrollChallenge = useEnrollChallenge();

  const s = makeStyles(colors);

  const handleStartBoss = (bossId: number) => {
    startBoss.mutate({ bossId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBossBattlesQueryKey() }),
    });
  };

  const handleCheckIn = (bossId: number) => {
    checkInBoss.mutate({ bossId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBossBattlesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
      },
    });
  };

  const handleEnroll = (challengeId: number) => {
    enrollChallenge.mutate({ challengeId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetChallengesQueryKey() }),
    });
  };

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

      {/* Boss Battles */}
      <View style={s.sectionHeader}>
        <View style={s.titleRow}>
          <Feather name="alert-triangle" size={20} color="#ef4444" />
          <Text style={[s.screenTitle, { color: "#ef4444" }]}>BOSS BATTLES</Text>
        </View>
        <Text style={s.subtitle}>DEFEAT THE ENEMY WITHIN</Text>
      </View>

      {bossLoading ? (
        <View style={s.loading}><ActivityIndicator color={colors.primary} /></View>
      ) : (bossBattles ?? []).length === 0 ? (
        <View style={[s.section, { marginBottom: 24 }]}>
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>NO BOSS BATTLES AVAILABLE</Text>
          </View>
        </View>
      ) : (
        <View style={[s.section, { marginBottom: 24 }]}>
          {(bossBattles ?? []).map(boss => (
            <View key={boss.id} style={s.bossCard}>
              <View style={s.bossBadge}><Text style={s.bossBadgeText}>BOSS BATTLE</Text></View>
              <Text style={s.bossTitle}>{boss.title.toUpperCase()}</Text>
              <Text style={s.bossObjective}>{boss.objective}</Text>
              <View style={s.bossTagRow}>
                <View style={s.xpTag}><Text style={s.xpTagText}>+{boss.xpReward} XP</Text></View>
                <View style={s.daysTag}><Text style={s.daysTagText}>{boss.durationDays} DAYS</Text></View>
                <View style={s.badgeTag}><Text style={s.badgeTagText}>{boss.badgeName}</Text></View>
              </View>

              {boss.status === "completed" ? (
                <View style={s.completedRow}>
                  <Feather name="check-circle" size={16} color={colors.primary} />
                  <Text style={s.completedText}>BOSS DEFEATED</Text>
                </View>
              ) : boss.enrolled ? (
                <View style={{ gap: 8 }}>
                  <View style={s.bossProgressRow}>
                    <Text style={s.bossProgressLabel}>BATTLE PROGRESS</Text>
                    <Text style={s.bossProgressValue}>{boss.completedDays}/{boss.durationDays}</Text>
                  </View>
                  <View style={s.progressTrack}>
                    <View style={[s.progressFill, { width: `${(boss.completedDays / boss.durationDays) * 100}%` as any, backgroundColor: "#ef4444" }]} />
                  </View>
                  <Pressable
                    style={[s.bossBtn, boss.lastCheckIn === todayStr() && s.bossBtnDisabled]}
                    onPress={() => handleCheckIn(boss.id)}
                    disabled={checkInBoss.isPending || boss.lastCheckIn === todayStr()}
                  >
                    <Text style={s.bossBtnText}>
                      {boss.lastCheckIn === todayStr() ? "CHECKED IN TODAY" : "CHECK IN TODAY"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable style={s.bossBtn} onPress={() => handleStartBoss(boss.id)} disabled={startBoss.isPending}>
                  <Text style={s.bossBtnText}>CHALLENGE BOSS</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}

      {/* 30-Day Challenges */}
      <View style={s.sectionHeader}>
        <View style={s.titleRow}>
          <Feather name="shield" size={20} color={colors.primary} />
          <Text style={s.screenTitle}>ACTIVE DIRECTIVES</Text>
        </View>
        <Text style={s.subtitle}>COMMIT TO A 30-DAY PROGRAM</Text>
      </View>

      {challengesLoading ? (
        <View style={s.loading}><ActivityIndicator color={colors.primary} /></View>
      ) : (challenges ?? []).length === 0 ? (
        <View style={s.section}>
          <View style={s.emptyCard}><Text style={s.emptyText}>NO CHALLENGES AVAILABLE</Text></View>
        </View>
      ) : (
        <View style={s.section}>
          {(challenges ?? []).map(challenge => {
            const c = getCategoryStyle(challenge.category ?? "");
            const progress = challenge.totalDays > 0 ? (challenge.completedDays / challenge.totalDays) * 100 : 0;
            return (
              <View key={challenge.id} style={[s.challengeCard, { borderColor: challenge.enrolled ? `${colors.primary}66` : colors.border }]}>
                <View style={s.challengeTop}>
                  <View style={[s.challengeIconWrap, { borderColor: c.border, backgroundColor: c.bg }]}>
                    <Feather name="shield" size={18} color={c.color} />
                  </View>
                  <View style={[s.enrolledBadge, challenge.enrolled ? { backgroundColor: colors.primary } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                    <Text style={[s.enrolledBadgeText, { color: challenge.enrolled ? colors.background : colors.mutedForeground }]}>
                      {challenge.enrolled ? "ENROLLED" : "AVAILABLE"}
                    </Text>
                  </View>
                </View>
                <View style={[s.catTag, { borderColor: c.border, backgroundColor: c.bg }]}>
                  <Text style={[s.catTagText, { color: c.color }]}>{(challenge.category ?? "").toUpperCase()}</Text>
                </View>
                <Text style={s.challengeTitle}>{challenge.title.toUpperCase()}</Text>
                <Text style={s.challengeDesc} numberOfLines={2}>{challenge.description}</Text>

                {challenge.enrolled ? (
                  <View style={{ gap: 6 }}>
                    <View style={s.challengeProgressRow}>
                      <Text style={s.challengeProgressLabel}>PROGRESS</Text>
                      <Text style={s.challengeProgressValue}>{challenge.completedDays} / {challenge.totalDays}</Text>
                    </View>
                    <View style={s.progressTrack}>
                      <View style={[s.progressFill, { width: `${progress}%` as any, backgroundColor: colors.primary }]} />
                    </View>
                  </View>
                ) : (
                  <Pressable
                    style={[s.enrollBtn, { backgroundColor: c.color }]}
                    onPress={() => handleEnroll(challenge.id)}
                    disabled={enrollChallenge.isPending}
                  >
                    <Text style={s.enrollBtnText}>ENROLL — START DIRECTIVE</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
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
    sectionHeader: { paddingHorizontal: 20, marginBottom: 16 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
    screenTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: colors.foreground, letterSpacing: 3, textTransform: "uppercase" },
    subtitle: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3 },
    loading: { paddingVertical: 20, alignItems: "center" },
    section: { paddingHorizontal: 16, gap: 12 },
    emptyCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 24, alignItems: "center" },
    emptyText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 2 },
    bossCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(239,68,68,0.2)", borderRadius: 14, padding: 18, gap: 10 },
    bossBadge: { backgroundColor: "rgba(239,68,68,0.2)", borderWidth: 1, borderColor: "rgba(239,68,68,0.3)", borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
    bossBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: "#ef4444", letterSpacing: 2 },
    bossTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: colors.foreground },
    bossObjective: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground },
    bossTagRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
    xpTag: { backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}33`, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    xpTagText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 1 },
    daysTag: { backgroundColor: colors.muted, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    daysTagText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 },
    badgeTag: { backgroundColor: "rgba(250,204,21,0.1)", borderWidth: 1, borderColor: "rgba(250,204,21,0.2)", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    badgeTagText: { fontFamily: "Inter_700Bold", fontSize: 9, color: "#facc15", letterSpacing: 1 },
    bossProgressRow: { flexDirection: "row", justifyContent: "space-between" },
    bossProgressLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    bossProgressValue: { fontFamily: "Inter_700Bold", fontSize: 11, color: "#ef4444" },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    bossBtn: { backgroundColor: "#dc2626", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
    bossBtnDisabled: { opacity: 0.5 },
    bossBtnText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 2 },
    completedRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
    completedText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, letterSpacing: 2 },
    challengeCard: { backgroundColor: colors.card, borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
    challengeTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    challengeIconWrap: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    enrolledBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    enrolledBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 2 },
    catTag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
    catTagText: { fontFamily: "Inter_700Bold", fontSize: 8, letterSpacing: 2 },
    challengeTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: colors.foreground },
    challengeDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground, lineHeight: 18 },
    challengeProgressRow: { flexDirection: "row", justifyContent: "space-between" },
    challengeProgressLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    challengeProgressValue: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary },
    enrollBtn: { borderRadius: 10, paddingVertical: 12, alignItems: "center" },
    enrollBtnText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.background, letterSpacing: 2 },
  });
}
