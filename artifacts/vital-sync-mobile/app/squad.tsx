import React, { useEffect, useState } from "react";
import {
  ScrollView, View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetSquads, useGetMySquad, useJoinSquad, useGetSquadLeaderboard,
  getGetMySquadQueryKey, getGetSquadsQueryKey, getGetSquadLeaderboardQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const RANK_ICONS = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];

function getSquadStyle(color: string) {
  switch (color) {
    case "red":    return { text: "#f87171", border: "rgba(248,113,113,0.4)", bg: "rgba(248,113,113,0.1)" };
    case "amber":  return { text: "#facc15", border: "rgba(250,204,21,0.4)",  bg: "rgba(250,204,21,0.1)"  };
    case "violet": return { text: "#a78bfa", border: "rgba(167,139,250,0.4)", bg: "rgba(167,139,250,0.1)" };
    default:       return { text: "#00e647", border: "rgba(0,230,71,0.4)",    bg: "rgba(0,230,71,0.1)"    };
  }
}

export default function SquadScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const queryClient = useQueryClient();

  const { data: mySquad, isLoading: myLoading } = useGetMySquad();
  const { data: squads, isLoading: squadsLoading } = useGetSquads();
  const { data: leaderboard, isLoading: lbLoading } = useGetSquadLeaderboard();
  const joinSquad = useJoinSquad();
  const [joining, setJoining] = useState<number | null>(null);

  useEffect(() => {
    void trackAnalyticsEvent("squad_viewed", { hasSquad: Boolean(mySquad?.joined) }, { platform: "mobile", screen: "squad" });
  }, [mySquad?.joined]);

  const s = makeStyles(colors);
  const isLoading = myLoading || squadsLoading;

  const handleJoin = (squadId: number) => {
    setJoining(squadId);
    joinSquad.mutate({ data: { squadId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMySquadQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSquadsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSquadLeaderboardQueryKey() });
        setJoining(null);
        void trackAnalyticsEvent("squad_joined", {}, { platform: "mobile", screen: "squad" });
      },
      onError: () => setJoining(null),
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

      <View style={s.titleRow}>
        <Feather name="users" size={22} color={colors.primary} />
        <Text style={s.screenTitle}>SQUAD</Text>
      </View>
      <Text style={s.subtitle}>ACCOUNTABILITY · RETENTION · DISCIPLINE</Text>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !mySquad?.joined ? (
        /* Squad selection */
        <View style={s.section}>
          <View style={s.briefCard}>
            <Text style={s.briefLabel}>MISSION BRIEFING</Text>
            <Text style={s.briefTitle}>Choose your accountability squad.</Text>
            <Text style={s.briefSub}>Every member and completion is real. Join a squad to build accountability together.</Text>
          </View>

          <View style={s.squadGrid}>
            {(squads ?? []).map(squad => {
              const c = getSquadStyle(squad.color);
              const pct = squad.completionPct ?? 0;
              return (
                <View key={squad.id} style={[s.squadCard, { borderColor: c.border }]}>
                  <Text style={[s.squadMemberCount, { color: c.text }]}>
                    {squad.memberCount === 0 ? "NEW SQUAD" : `${squad.memberCount} MEMBER${squad.memberCount === 1 ? "" : "S"}`}
                  </Text>
                  <Text style={s.squadName}>{squad.name.toUpperCase()}</Text>
                  <Text style={s.squadDesc}>{squad.description}</Text>
                  <View style={s.squadProgress}>
                    <View style={s.progressLabelRow}>
                      <Text style={s.progressLabelText}>TODAY'S COMPLETION</Text>
                      <Text style={[s.progressLabelValue, { color: c.text }]}>{pct}%</Text>
                    </View>
                    <View style={s.progressTrack}>
                      <View style={[s.progressFill, { width: `${pct}%` as any, backgroundColor: c.text }]} />
                    </View>
                    <Text style={s.progressSub}>
                      {squad.memberCount === 0 ? "BE THE FIRST TO JOIN" : `${squad.completedToday}/${squad.memberCount} COMPLETED · ${squad.weeklyStreak}D STREAK`}
                    </Text>
                  </View>
                  <Pressable
                    style={[s.joinBtn, { backgroundColor: c.text }]}
                    onPress={() => handleJoin(squad.id)}
                    disabled={joining === squad.id}
                  >
                    <Text style={s.joinBtnText}>
                      {joining === squad.id ? "JOINING..." : `JOIN ${squad.name.split(" ")[0].toUpperCase()}`}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        /* My squad + leaderboard */
        <View style={s.section}>
          {mySquad.squad && (() => {
            const squad = mySquad.squad!;
            const c = getSquadStyle(squad.color);
            const pct = squad.completionPct ?? 0;
            return (
              <>
                <View style={[s.mySquadCard, { borderColor: c.border }]}>
                  <Text style={[s.mySquadLabel, { color: c.text }]}>YOUR SQUAD</Text>
                  <Text style={s.mySquadName}>{squad.name.toUpperCase()}</Text>
                  <Text style={s.mySquadDesc}>{squad.description}</Text>
                  {mySquad.squadContributionMessage && (
                    <View style={[s.contributionRow, { borderColor: c.border, backgroundColor: c.bg }]}>
                      <Feather name="check-circle" size={14} color={c.text} />
                      <Text style={[s.contributionText, { color: c.text }]}>{mySquad.squadContributionMessage}</Text>
                    </View>
                  )}
                  {mySquad.accountabilityMessage && (
                    <Text style={[s.accountabilityMsg, { color: c.text, borderLeftColor: c.text }]}>
                      {mySquad.accountabilityMessage}
                    </Text>
                  )}
                  <View style={s.mySquadStats}>
                    <View style={[s.myStatCard, { borderColor: colors.border }]}>
                      <Text style={[s.myStatValue, { color: c.text }]}>{squad.completedToday}</Text>
                      <Text style={s.myStatLabel}>COMPLETED TODAY</Text>
                    </View>
                    <View style={[s.myStatCard, { borderColor: colors.border }]}>
                      <Text style={[s.myStatValue, { color: c.text }]}>{pct}%</Text>
                      <Text style={s.myStatLabel}>COMPLETION RATE</Text>
                    </View>
                    <View style={[s.myStatCard, { borderColor: colors.border }]}>
                      <Text style={[s.myStatValue, { color: "#fb923c" }]}>{squad.weeklyStreak}</Text>
                      <Text style={s.myStatLabel}>DAY STREAK</Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => queryClient.setQueryData(getGetMySquadQueryKey(), { joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null })}
                  >
                    <Text style={s.switchSquad}>SWITCH SQUAD →</Text>
                  </Pressable>
                </View>

                {/* Leaderboard */}
                <Text style={s.lbTitle}>WEEKLY LEADERBOARD</Text>
                {lbLoading ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <View style={s.lbList}>
                    {(leaderboard ?? []).map(entry => {
                      const ec = getSquadStyle(entry.squad.color);
                      const isMe = entry.squad.id === mySquad.squad?.id;
                      return (
                        <View key={entry.squad.id} style={[s.lbRow, isMe && { borderColor: ec.border }]}>
                          <Text style={s.lbRank}>{RANK_ICONS[entry.rank - 1] ?? `${entry.rank}.`}</Text>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
                              <Text style={[s.lbName, isMe && { color: ec.text }]}>{entry.squad.name.toUpperCase()}</Text>
                              {isMe && <View style={[s.youBadge, { borderColor: ec.border, backgroundColor: ec.bg }]}><Text style={[s.youBadgeText, { color: ec.text }]}>YOU</Text></View>}
                            </View>
                            <Text style={s.lbMeta}>
                              {entry.weeklyCompletionPct}% weekly · {entry.weeklyXp.toLocaleString()} XP · {entry.consistencyDays}/7 days
                            </Text>
                          </View>
                          <View style={s.lbBar}>
                            <View style={[s.lbBarFill, { height: `${entry.weeklyCompletionPct}%` as any, backgroundColor: ec.text }]} />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            );
          })()}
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
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, marginBottom: 4 },
    screenTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.foreground, letterSpacing: 3, textTransform: "uppercase" },
    subtitle: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, paddingHorizontal: 20, marginBottom: 20 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
    section: { paddingHorizontal: 16 },
    briefCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}33`, borderRadius: 12, padding: 16, marginBottom: 16, gap: 4 },
    briefLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 3 },
    briefTitle: { fontFamily: "Inter_700Bold", fontSize: 16, color: colors.foreground },
    briefSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground },
    squadGrid: { gap: 12 },
    squadCard: { backgroundColor: colors.card, borderWidth: 1, borderRadius: 14, padding: 18, gap: 10 },
    squadMemberCount: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 3 },
    squadName: { fontFamily: "Inter_700Bold", fontSize: 20, color: colors.foreground },
    squadDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground },
    squadProgress: { gap: 6 },
    progressLabelRow: { flexDirection: "row", justifyContent: "space-between" },
    progressLabelText: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.mutedForeground, letterSpacing: 2 },
    progressLabelValue: { fontFamily: "Inter_700Bold", fontSize: 10 },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    progressSub: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground },
    joinBtn: { borderRadius: 10, paddingVertical: 12, alignItems: "center", marginTop: 4 },
    joinBtnText: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.background, letterSpacing: 2 },
    mySquadCard: { backgroundColor: colors.card, borderWidth: 1, borderRadius: 14, padding: 18, gap: 12, marginBottom: 20 },
    mySquadLabel: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 3 },
    mySquadName: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.foreground },
    mySquadDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground },
    contributionRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    contributionText: { fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 1 },
    accountabilityMsg: { fontFamily: "Inter_700Bold", fontSize: 13, paddingLeft: 12, borderLeftWidth: 2, fontStyle: "italic" },
    mySquadStats: { flexDirection: "row", gap: 8 },
    myStatCard: { flex: 1, backgroundColor: colors.background, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center", gap: 4 },
    myStatValue: { fontFamily: "Inter_700Bold", fontSize: 22 },
    myStatLabel: { fontFamily: "Inter_700Bold", fontSize: 7, color: colors.mutedForeground, letterSpacing: 2, textAlign: "center" },
    switchSquad: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2, textAlign: "center" },
    lbTitle: { fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground, letterSpacing: 3, marginBottom: 12 },
    lbList: { gap: 8 },
    lbRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
    lbRank: { fontSize: 22, width: 32, textAlign: "center" },
    lbName: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground },
    youBadge: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
    youBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, letterSpacing: 1 },
    lbMeta: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 },
    lbBar: { width: 16, height: 40, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden", justifyContent: "flex-end" },
    lbBarFill: { width: "100%", borderRadius: 3 },
  });
}
