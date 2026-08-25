import React, { useState } from "react";
import {
  ScrollView, View, Text, Pressable, TextInput,
  StyleSheet, ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMeals, useCreateMeal, useCheckInMeal,
  useGetGoals, useGetWaterStatus, useLogWater,
  getGetMealsQueryKey, getGetStatsQueryKey, getGetWaterStatusQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { MissionNudgeBanner } from "@/components/MissionNudgeBanner";

const WATER_AMOUNTS = [8, 12, 16, 20];

const QUICK_PRESETS = [
  { emoji: "🥤", name: "Protein Shake",   calories: 200, protein: 30, carbs: 8,  fat: 4  },
  { emoji: "🍗", name: "Chicken & Rice",  calories: 520, protein: 45, carbs: 60, fat: 8  },
  { emoji: "🥚", name: "Eggs & Toast",    calories: 380, protein: 22, carbs: 30, fat: 14 },
  { emoji: "🥣", name: "Oatmeal",         calories: 300, protein: 10, carbs: 54, fat: 5  },
  { emoji: "🥩", name: "Steak & Veg",     calories: 480, protein: 40, carbs: 20, fat: 18 },
  { emoji: "🫙", name: "Greek Yogurt",    calories: 170, protein: 17, carbs: 20, fat: 0  },
  { emoji: "🌯", name: "Tuna Wrap",       calories: 440, protein: 35, carbs: 45, fat: 10 },
  { emoji: "🥦", name: "Beef & Broccoli", calories: 450, protein: 38, carbs: 30, fat: 16 },
] as const;

function isToday(dateStr: string) {
  const d = new Date(dateStr), n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  const h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 || 12;
  return `${hh}:${m.toString().padStart(2, "0")} ${ampm}`;
}

export default function NutritionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: meals, isLoading } = useGetMeals();
  const { data: goals } = useGetGoals();
  const { data: water } = useGetWaterStatus();
  const createMeal = useCreateMeal();
  const checkInMeal = useCheckInMeal();
  const logWater = useLogWater();

  const [quickLogging, setQuickLogging] = useState<string | null>(null);
  const [pendingCheckinId, setPendingCheckinId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const todayMeals = meals?.filter(m => isToday(m.loggedAt)) ?? [];
  const totalProtein = todayMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const proteinTarget = goals?.proteinTarget ?? 150;
  const proteinPct = Math.min(100, Math.round((totalProtein / proteinTarget) * 100));
  const waterPct = water?.percentage ?? 0;

  const s = makeStyles(colors);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetMealsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetWaterStatusQueryKey() });
  };

  const quickLog = (preset: typeof QUICK_PRESETS[number]) => {
    if (quickLogging) return;
    setQuickLogging(preset.name);
    createMeal.mutate(
      { data: { name: preset.name, calories: preset.calories, protein: preset.protein, carbs: preset.carbs, fat: preset.fat, notes: "" } },
      {
        onSuccess: meal => {
          setQuickLogging(null);
          void trackAnalyticsEvent("nutrition_logged", { mealType: "quick_log" }, { platform: "mobile", screen: "nutrition" });
          invalidate();
          setPendingCheckinId(meal.id);
        },
        onError: () => setQuickLogging(null),
      }
    );
  };

  const handleSubmit = () => {
    if (!mealName.trim()) return;
    setSubmitting(true);
    createMeal.mutate(
      { data: { name: mealName.trim(), calories: parseInt(calories) || 0, protein: parseInt(protein) || 0, carbs: parseInt(carbs) || 0, fat: parseInt(fat) || 0, notes: "" } },
      {
        onSuccess: meal => {
          setSubmitting(false); setFormOpen(false);
          setMealName(""); setCalories(""); setProtein(""); setCarbs(""); setFat("");
          void trackAnalyticsEvent("nutrition_logged", { mealType: "manual_log" }, { platform: "mobile", screen: "nutrition" });
          invalidate(); setPendingCheckinId(meal.id);
        },
        onError: () => setSubmitting(false),
      }
    );
  };

  const handleCheckin = (mealId: number, aligned: boolean) => {
    checkInMeal.mutate({ mealId, data: { aligned } }, {
      onSuccess: () => { setPendingCheckinId(null); invalidate(); },
    });
  };

  const handleWaterLog = (oz: number) => {
    logWater.mutate({ data: { amount: oz } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWaterStatusQueryKey() }),
    });
  };

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad + 100 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerLabel}>NUTRITION TERMINAL</Text>
          <Text style={s.headerTitle}>FUEL LOG</Text>
          <Text style={s.headerSub}>PROTEIN · HYDRATION · ALIGNMENT</Text>
        </View>
        <Pressable style={s.logBtn} onPress={() => setFormOpen(v => !v)}>
          <Feather name="plus" size={14} color={colors.background} />
          <Text style={s.logBtnText}>ADD FUEL</Text>
        </Pressable>
      </View>

      {/* Mission nudge — visible when today's mission is still pending */}
      <MissionNudgeBanner />

      {/* Protein + Water progress */}
      <View style={s.section}>
        <View style={s.progressRow}>
          {/* Protein */}
          <View style={s.progressCard}>
            <View style={s.progressCardHeader}>
              <View style={s.progressCardLabel}>
                <Feather name="zap" size={14} color={colors.primary} />
                <Text style={s.progressCardTitle}>PROTEIN</Text>
              </View>
              <Text style={[s.progressCardValue, proteinPct >= 100 && { color: colors.primary }]}>
                {Math.round(totalProtein)}g<Text style={s.progressCardTarget}> / {proteinTarget}g</Text>
              </Text>
            </View>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${proteinPct}%` as any, backgroundColor: colors.primary }]} />
            </View>
            <Text style={s.progressHint}>
              {proteinPct >= 100 ? "Goal reached ✓" : `${proteinPct}% complete · ${Math.round(proteinTarget - totalProtein)}g remaining`}
            </Text>
          </View>
          {/* Water */}
          <View style={s.progressCard}>
            <View style={s.progressCardHeader}>
              <View style={s.progressCardLabel}>
                <Feather name="droplet" size={14} color="#60a5fa" />
                <Text style={[s.progressCardTitle, { color: "#60a5fa" }]}>HYDRATION</Text>
              </View>
              <Text style={[s.progressCardValue, waterPct >= 100 && { color: "#60a5fa" }]}>
                {water?.totalOz ?? 0}<Text style={s.progressCardTarget}>oz / {water?.goalOz ?? 64}</Text>
              </Text>
            </View>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${waterPct}%` as any, backgroundColor: "#60a5fa" }]} />
            </View>
            <View style={s.waterBtns}>
              {WATER_AMOUNTS.map(oz => (
                <Pressable key={oz} style={s.waterBtn} onPress={() => handleWaterLog(oz)} disabled={logWater.isPending}>
                  <Text style={s.waterBtnText}>+{oz}oz</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Quick log presets */}
      {!formOpen && (
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionLabel}>QUICK LOG — 1 TAP</Text>
            <Pressable onPress={() => setFormOpen(true)}>
              <Text style={s.customLink}>+ CUSTOM</Text>
            </Pressable>
          </View>
          <View style={s.presetGrid}>
            {QUICK_PRESETS.map(preset => {
              const logging = quickLogging === preset.name;
              return (
                <Pressable
                  key={preset.name}
                  style={[s.presetCard, logging && s.presetCardActive]}
                  onPress={() => quickLog(preset)}
                  disabled={!!quickLogging}
                >
                  <View style={s.presetTop}>
                    <Text style={s.presetEmoji}>{preset.emoji}</Text>
                    {logging
                      ? <ActivityIndicator size="small" color={colors.primary} />
                      : <Text style={s.presetXP}>+10 XP</Text>
                    }
                  </View>
                  <Text style={s.presetName}>{preset.name}</Text>
                  <Text style={s.presetMacro}>{preset.protein}g pro · {preset.calories} cal</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Future Self checkin */}
      {pendingCheckinId !== null && (
        <View style={s.section}>
          <View style={s.checkinCard}>
            <Text style={s.checkinLabel}>FUTURE SELF CHECK-IN</Text>
            <Text style={s.checkinTitle}>Will Future You thank you for that meal?</Text>
            <Text style={s.checkinSub}>Did this meal move you closer to your goal?</Text>
            <View style={s.checkinBtns}>
              <Pressable
                style={[s.checkinYes, { backgroundColor: colors.primary }]}
                onPress={() => handleCheckin(pendingCheckinId, true)}
                disabled={checkInMeal.isPending}
              >
                <Text style={s.checkinYesText}>YES — ALIGNED</Text>
              </Pressable>
              <Pressable
                style={s.checkinNo}
                onPress={() => handleCheckin(pendingCheckinId, false)}
                disabled={checkInMeal.isPending}
              >
                <Text style={s.checkinNoText}>NOT THIS TIME</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Custom meal form */}
      {formOpen && (
        <View style={s.section}>
          <View style={s.formCard}>
            <View style={s.formHeader}>
              <Text style={s.formTitle}>LOG FUEL</Text>
              <Pressable onPress={() => setFormOpen(false)}>
                <Feather name="x" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Text style={s.fieldLabel}>MEAL DESIGNATION</Text>
            <TextInput style={s.input} value={mealName} onChangeText={setMealName} placeholder="e.g. Grilled Chicken & Rice" placeholderTextColor={colors.mutedForeground} />
            <View style={s.macroRow}>
              <View style={s.macroField}>
                <Text style={s.fieldLabel}>CALORIES</Text>
                <TextInput style={s.input} value={calories} onChangeText={setCalories} placeholder="650" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" />
              </View>
              <View style={s.macroField}>
                <Text style={s.fieldLabel}>PROTEIN (g)</Text>
                <TextInput style={s.input} value={protein} onChangeText={setProtein} placeholder="45" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" />
              </View>
            </View>
            <View style={s.macroRow}>
              <View style={s.macroField}>
                <Text style={s.fieldLabel}>CARBS (g)</Text>
                <TextInput style={s.input} value={carbs} onChangeText={setCarbs} placeholder="60" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" />
              </View>
              <View style={s.macroField}>
                <Text style={s.fieldLabel}>FAT (g)</Text>
                <TextInput style={s.input} value={fat} onChangeText={setFat} placeholder="15" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" />
              </View>
            </View>
            <View style={s.formBtns}>
              <Pressable style={s.cancelBtn} onPress={() => setFormOpen(false)}>
                <Text style={s.cancelBtnText}>CANCEL</Text>
              </Pressable>
              <Pressable style={[s.submitBtn, { backgroundColor: colors.primary }]} onPress={handleSubmit} disabled={submitting}>
                <Text style={s.submitBtnText}>{submitting ? "LOGGING..." : "LOG FUEL +10 XP"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Today's meals */}
      <View style={s.section}>
        <Text style={s.sectionLabel}>TODAY'S FUEL LOG</Text>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : todayMeals.length === 0 ? (
          <View style={s.emptyCard}>
            <Feather name="coffee" size={28} color={colors.mutedForeground} style={{ opacity: 0.3, marginBottom: 8 }} />
            <Text style={s.emptyTitle}>NO MEALS LOGGED YET</Text>
            <Text style={s.emptySub}>Log your first meal to track progress</Text>
          </View>
        ) : (
          <View style={s.mealList}>
            {todayMeals.map(meal => (
              <View key={meal.id} style={s.mealRow}>
                <View style={{ flex: 1 }}>
                  <View style={s.mealNameRow}>
                    <Text style={s.mealName} numberOfLines={1}>{meal.name.toUpperCase()}</Text>
                    <View style={s.xpBadge}><Text style={s.xpBadgeText}>+10 XP</Text></View>
                    {meal.aligned === true && (
                      <View style={s.alignedBadge}><Text style={s.alignedBadgeText}>ALIGNED</Text></View>
                    )}
                  </View>
                  <Text style={s.mealMeta}>
                    {meal.protein ? `${meal.protein}g protein` : ""}
                    {meal.calories ? ` · ${meal.calories} cal` : ""}
                    {` · ${formatTime(meal.loggedAt)}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, marginBottom: 20 },
    headerLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 4, marginBottom: 4 },
    headerTitle: { fontFamily: "Inter_700Bold", fontSize: 30, color: colors.foreground, letterSpacing: 2, textTransform: "uppercase" },
    headerSub: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 4, marginTop: 4 },
    logBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
    logBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.background, letterSpacing: 2 },
    section: { paddingHorizontal: 20, marginBottom: 16 },
    sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    sectionLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3, marginBottom: 12 },
    customLink: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 2 },
    progressRow: { gap: 10 },
    progressCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 2 },
    progressCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    progressCardLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
    progressCardTitle: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground, letterSpacing: 2 },
    progressCardValue: { fontFamily: "Inter_700Bold", fontSize: 18, color: colors.foreground },
    progressCardTarget: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground },
    progressTrack: { height: 6, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden", marginBottom: 8 },
    progressFill: { height: "100%", borderRadius: 3, shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 6 },
    progressHint: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 },
    waterBtns: { flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" },
    waterBtn: { borderWidth: 1, borderColor: "rgba(96,165,250,0.35)", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
    waterBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: "#60a5fa", letterSpacing: 1 },
    presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    presetCard: { width: "47%", flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, gap: 5 },
    presetCardActive: { borderColor: `${colors.primary}99`, backgroundColor: `${colors.primary}1a` },
    presetTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    presetEmoji: { fontSize: 22 },
    presetXP: { fontFamily: "Inter_700Bold", fontSize: 8, color: `${colors.primary}99`, letterSpacing: 2 },
    presetName: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.foreground, letterSpacing: 1, textTransform: "uppercase" },
    presetMacro: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 1 },
    checkinCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)", borderRadius: 16, padding: 20, gap: 10 },
    checkinLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: "#facc15", letterSpacing: 3 },
    checkinTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: colors.foreground, lineHeight: 24 },
    checkinSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground, lineHeight: 19 },
    checkinBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
    checkinYes: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    checkinYesText: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.background, letterSpacing: 2 },
    checkinNo: { flex: 1, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)", borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    checkinNoText: { fontFamily: "Inter_700Bold", fontSize: 11, color: "#facc15", letterSpacing: 2 },
    formCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: `${colors.primary}66`, borderRadius: 16, padding: 18 },
    formHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
    formTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.primary, letterSpacing: 3 },
    fieldLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 2, marginBottom: 6 },
    input: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: colors.foreground, fontFamily: "Inter_400Regular", fontSize: 14, marginBottom: 14 },
    macroRow: { flexDirection: "row", gap: 10 },
    macroField: { flex: 1 },
    formBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
    cancelBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    cancelBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 2 },
    submitBtn: { flex: 1, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    submitBtnText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.background, letterSpacing: 2 },
    emptyCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 36, alignItems: "center" },
    emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 11, color: colors.mutedForeground, letterSpacing: 2 },
    emptySub: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, marginTop: 6, opacity: 0.6 },
    mealList: { gap: 8 },
    mealRow: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14 },
    mealNameRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 5 },
    mealName: { fontFamily: "Inter_700Bold", fontSize: 12, color: colors.foreground, flex: 1 },
    xpBadge: { backgroundColor: `${colors.primary}33`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    xpBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.primary, letterSpacing: 1 },
    alignedBadge: { backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}33`, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    alignedBadgeText: { fontFamily: "Inter_700Bold", fontSize: 8, color: colors.primary, letterSpacing: 1 },
    mealMeta: { fontFamily: "Inter_400Regular", fontSize: 10, color: colors.mutedForeground, lineHeight: 16 },
  });
}
