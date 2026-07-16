import React, { useState } from "react";
import {
  ScrollView, View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@clerk/expo";
import { useGetProfile, useGetBadges, useGetAlignment } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};
function getLevelName(level: number) {
  const keys = [1,2,3,4,5,6,7,8,9,10,20,50];
  const match = [...keys].reverse().find(k => k <= level);
  return match ? (LEVEL_NAMES[match] ?? `LVL ${level}`) : "Rookie";
}

const BADGE_ICONS: Record<string, string> = {
  target: "target", flame: "zap", zap: "zap", shield: "shield",
  dumbbell: "activity", droplets: "droplet", skull: "award",
  award: "award", moon: "star", swords: "shield", trophy: "award",
  activity: "activity", flag: "flag", "trending-up": "trending-up",
};

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const { data: profile, isLoading } = useGetProfile();
  const { data: badges } = useGetBadges();
  const { data: alignment } = useGetAlignment();

  const s = makeStyles(colors);

  const handleSignOut = () => {
    Alert.alert(
      "End Mission Session?",
      "You'll be signed out of Vital Sync. Your streak, XP, and progress are saved.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            setSigningOut(true);
            await signOut();
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={[s.loadingContainer, { paddingTop: topPad + 20 }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={s.loadingText}>LOADING PROFILE...</Text>
      </View>
    );
  }

  const identityName = profile?.identityName ?? "Civilian";
  const earnedBadges = badges?.filter(b => b.unlocked) ?? [];

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: botPad + 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Custom header */}
      <View style={s.navHeader}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={18} color={colors.foreground} />
          <Text style={s.backBtnText}>BACK</Text>
        </Pressable>
      </View>

      <View style={s.titleRow}>
        <Feather name="shield" size={22} color={colors.primary} />
        <Text style={s.screenTitle}>OPERATIVE PROFILE</Text>
      </View>

      {profile ? (
        <>
          {/* Hero card */}
          <View style={s.section}>
            <View style={s.heroCard}>
              {/* Avatar */}
              <View style={s.avatarWrap}>
                <Text style={s.avatarSymbol}>
                  {identityName === "Champion" ? "★"
                    : identityName === "Spartan" ? "Ψ"
                    : identityName === "Warrior" ? "⚔"
                    : identityName === "Operative" ? "◈"
                    : identityName === "Cadet" ? "▲" : "○"}
                </Text>
              </View>
              {/* Info */}
              <Text style={s.operativeName}>{profile.name}</Text>
              <Text style={s.operativeRank}>{profile.rank} · {identityName}</Text>
              {/* XP Bar */}
              <View style={s.xpBarWrap}>
                <View style={s.xpBarHeader}>
                  <Text style={s.xpBarLabel}>LEVEL {profile.level} · {getLevelName(profile.level)}</Text>
                  <Text style={s.xpBarValue}>{profile.xp} XP</Text>
                </View>
                <View style={s.progressTrack}>
                  <View style={[s.progressFill, { width: `${profile.xpProgress ?? 0}%` as any, backgroundColor: colors.primary }]} />
                </View>
                <Text style={s.xpNextText}>
                  {(profile.xpToNextLevel ?? 0) > 0
                    ? `${profile.xpToNextLevel} XP to next rank`
                    : "Max Rank Achieved"}
                </Text>
              </View>
              {/* Identity progress */}
              <View style={s.xpBarWrap}>
                <View style={s.xpBarHeader}>
                  <Text style={s.xpBarLabel}>IDENTITY PROGRESS</Text>
                  <Text style={s.xpBarValue}>{profile.identityProgress ?? 0}%</Text>
                </View>
                <View style={s.progressTrack}>
                  <View style={[s.progressFill, { width: `${profile.identityProgress ?? 0}%` as any, backgroundColor: `${colors.primary}cc` }]} />
                </View>
                {profile.nextIdentityName && (
                  <Text style={s.xpNextText}>→ {profile.nextIdentityName}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Future Alignment */}
          {alignment && (
            <View style={s.section}>
              <View style={s.alignCard}>
                <View>
                  <Text style={s.alignLabel}>FUTURE ALIGNMENT</Text>
                  <Text style={s.alignScore}>{alignment.futureAlignmentScore}%</Text>
                  <Text style={s.alignHint}>
                    {alignment.futureAlignmentScore >= 80
                      ? "Elite form — you're becoming that person"
                      : alignment.futureAlignmentScore >= 50
                      ? "On track — keep stacking proof"
                      : "Log meals & recovery to build alignment"}
                  </Text>
                </View>
                <View style={s.alignBreakdown}>
                  <Text style={s.alignSubLabel}>Nutrition: <Text style={s.alignSubValue}>{alignment.nutritionScore}%</Text></Text>
                  <Text style={s.alignSubLabel}>Recovery: <Text style={s.alignSubValue}>{alignment.recoveryScore}%</Text></Text>
                </View>
              </View>
            </View>
          )}

          {/* Discipline Score */}
          <View style={s.section}>
            <View style={s.disciplineCard}>
              <View>
                <Text style={s.disciplineLabel}>DISCIPLINE SCORE</Text>
                <Text style={s.disciplineScore}>{profile.disciplineScore}</Text>
                <Text style={s.disciplineHint}>Permanent — Never Resets</Text>
              </View>
              <Feather name="award" size={32} color="#facc15" style={{ opacity: 0.6 }} />
            </View>
          </View>

          {/* Lifetime stats */}
          <View style={s.section}>
            <Text style={s.sectionLabel}>LIFETIME STATISTICS</Text>
            <View style={s.statsGrid}>
              {[
                { icon: "zap", value: profile.xp, label: "Total XP", color: colors.primary },
                { icon: "target", value: profile.completedMissions, label: "Missions", color: colors.primary },
                { icon: "shield", value: profile.completedChallenges, label: "Challenges Won", color: "#60a5fa" },
                { icon: "activity", value: profile.totalWorkoutsLogged, label: "Workouts", color: "#34d399" },
                { icon: "coffee", value: profile.totalMealsLogged, label: "Meals", color: "#facc15" },
                { icon: "flame" as any, value: profile.longestStreak, label: "Longest Streak", color: "#fb923c" },
                { icon: "trending-up", value: profile.streak, label: "Current Streak", color: "#fb923c" },
                { icon: "award", value: profile.disciplineScore, label: "Discipline Score", color: "#facc15" },
              ].map((stat, i) => (
                <View key={i} style={s.statCard}>
                  <Feather name={stat.icon as any} size={22} color={stat.color} />
                  <Text style={s.statValue}>{stat.value}</Text>
                  <Text style={s.statLabel}>{stat.label.toUpperCase()}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Badge cabinet preview */}
          {earnedBadges.length > 0 && (
            <View style={s.section}>
              <View style={s.badgeSectionHeader}>
                <Text style={s.sectionLabel}>BADGE CABINET</Text>
                <Pressable onPress={() => router.push("/badges")}>
                  <Text style={s.viewAll}>VIEW ALL →</Text>
                </Pressable>
              </View>
              <View style={s.badgeGrid}>
                {earnedBadges.slice(0, 6).map(badge => (
                  <View key={badge.id} style={s.badgeCard}>
                    <View style={s.badgeIconWrap}>
                      <Feather name={(BADGE_ICONS[badge.icon] ?? "award") as any} size={18} color={colors.primary} />
                    </View>
                    <Text style={s.badgeName}>{badge.name.toUpperCase()}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Sign out */}
          <View style={s.section}>
            <View style={s.sessionCard}>
              <View>
                <Text style={s.sessionTitle}>SESSION</Text>
                <Text style={s.sessionSub}>Active operative session</Text>
              </View>
              <Pressable style={s.signOutBtn} onPress={handleSignOut} disabled={signingOut}>
                <Feather name="log-out" size={14} color="#f87171" />
                <Text style={s.signOutText}>{signingOut ? "SIGNING OUT..." : "SIGN OUT"}</Text>
              </Pressable>
            </View>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loadingContainer: { flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12 },
    loadingText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 3 },
    navHeader: { paddingHorizontal: 16, marginBottom: 8 },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
    backBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 2 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, marginBottom: 20 },
    screenTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: colors.foreground, letterSpacing: 3, textTransform: "uppercase" },
    section: { paddingHorizontal: 16, marginBottom: 16 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, marginBottom: 12 },
    heroCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 16, padding: 20, alignItems: "center", gap: 8 },
    avatarWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: `${colors.primary}26`, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    avatarSymbol: { fontSize: 32, color: colors.foreground },
    operativeName: { fontFamily: "Inter_700Bold", fontSize: 22, color: colors.foreground, letterSpacing: 2, textTransform: "uppercase" },
    operativeRank: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, letterSpacing: 3 },
    xpBarWrap: { width: "100%", gap: 6 },
    xpBarHeader: { flexDirection: "row", justifyContent: "space-between" },
    xpBarLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    xpBarValue: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary },
    progressTrack: { height: 6, backgroundColor: colors.muted, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    xpNextText: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground, textAlign: "right" },
    alignCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 14, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    alignLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: `${colors.primary}cc`, letterSpacing: 3, marginBottom: 4 },
    alignScore: { fontFamily: "Inter_700Bold", fontSize: 40, color: colors.primary },
    alignHint: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, marginTop: 4, maxWidth: 180 },
    alignBreakdown: { gap: 4 },
    alignSubLabel: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 1 },
    alignSubValue: { color: colors.foreground },
    disciplineCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(250,204,21,0.3)", borderRadius: 14, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    disciplineLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: "rgba(250,204,21,0.8)", letterSpacing: 3, marginBottom: 4 },
    disciplineScore: { fontFamily: "Inter_700Bold", fontSize: 40, color: "#facc15" },
    disciplineHint: { fontFamily: "Inter_400Regular", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 },
    statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    statCard: { width: "47%", flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, gap: 6, alignItems: "flex-start" },
    statValue: { fontFamily: "Inter_700Bold", fontSize: 20, color: colors.foreground },
    statLabel: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.mutedForeground, letterSpacing: 2 },
    badgeSectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    viewAll: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2 },
    badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    badgeCard: { width: "30%", flexGrow: 1, backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 12, padding: 12, alignItems: "center", gap: 6 },
    badgeIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: `${colors.primary}33`, borderWidth: 1, borderColor: `${colors.primary}66`, alignItems: "center", justifyContent: "center" },
    badgeName: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.foreground, letterSpacing: 1, textAlign: "center" },
    sessionCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    sessionTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 2 },
    sessionSub: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, marginTop: 2 },
    signOutBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "rgba(248,113,113,0.3)", backgroundColor: "rgba(248,113,113,0.05)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    signOutText: { fontFamily: "Inter_700Bold", fontSize: 10, color: "#f87171", letterSpacing: 2 },
  });
}
