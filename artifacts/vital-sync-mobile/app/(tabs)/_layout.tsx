import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Redirect, Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";
import { useAuth } from "@clerk/expo";
import {
  getGetOnboardingQueryKey,
  trackAnalyticsEvent,
  useGetOnboarding,
} from "@workspace/api-client-react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useColors } from "@/hooks/useColors";

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "target", selected: "target" }} />
        <Label>Mission</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="train">
        <Icon sf={{ default: "dumbbell", selected: "dumbbell.fill" }} />
        <Label>Train</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="nutrition">
        <Icon sf={{ default: "fork.knife", selected: "fork.knife.circle.fill" }} />
        <Label>Fuel</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="coach">
        <Icon sf={{ default: "bolt", selected: "bolt.fill" }} />
        <Label>Viper</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stats">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Record</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={80}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
          ) : isWeb ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.background },
              ]}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Mission",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="scope" tintColor={color} size={22} />
            ) : (
              <Feather name="target" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="train"
        options={{
          title: "Train",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="dumbbell.fill" tintColor={color} size={22} />
            ) : (
              <MaterialCommunityIcons name="dumbbell" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="nutrition"
        options={{
          title: "Fuel",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="fork.knife" tintColor={color} size={22} />
            ) : (
              <Feather name="coffee" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          title: "Viper",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="bolt.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="zap" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: "Record",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="chart.bar.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="bar-chart-2" size={22} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  const {
    data: onboarding,
    isLoading: onboardingLoading,
    isError: onboardingError,
    refetch: retryOnboarding,
    isFetching: onboardingRetrying,
  } = useGetOnboarding({
    query: {
      queryKey: getGetOnboardingQueryKey(),
      enabled: isLoaded && !!isSignedIn,
    },
  });
  const hasTrackedSession = useRef(false);

  useEffect(() => {
    if (isSignedIn && !hasTrackedSession.current) {
      hasTrackedSession.current = true;
      void (async () => {
        const hasStartedBefore = (await AsyncStorage.getItem("vs_analytics_has_started_session")) === "true";
        await AsyncStorage.setItem("vs_analytics_has_started_session", "true");
        await trackAnalyticsEvent(
          "session_started",
          { isReturning: hasStartedBefore },
          { platform: "mobile", screen: "tabs" },
        );
      })();
    }
  }, [isSignedIn]);

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;
  if (onboardingLoading) return null;
  if (onboardingError || !onboarding) {
    return (
      <View style={gateStyles.root}>
        <Feather name="wifi-off" size={24} color="#00e647" />
        <Text style={gateStyles.title}>COULD NOT LOAD YOUR PROFILE</Text>
        <Text style={gateStyles.message}>Check your connection, then try again.</Text>
        <Pressable
          testID="onboarding-gate-retry"
          disabled={onboardingRetrying}
          onPress={() => void retryOnboarding()}
          style={[gateStyles.button, onboardingRetrying && gateStyles.buttonDisabled]}
        >
          <Text style={gateStyles.buttonText}>{onboardingRetrying ? "RETRYING…" : "TRY AGAIN"}</Text>
        </Pressable>
      </View>
    );
  }
  if (!onboarding.completed) return <Redirect href="/onboarding" />;

  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}

const gateStyles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    backgroundColor: "#050507",
  },
  title: {
    marginTop: 18,
    color: "#f5f5f8",
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    letterSpacing: 1.2,
    textAlign: "center",
  },
  message: {
    marginTop: 8,
    color: "#858795",
    fontSize: 13,
    textAlign: "center",
  },
  button: {
    marginTop: 22,
    borderRadius: 12,
    backgroundColor: "#00e647",
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: {
    color: "#050507",
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 1.5,
  },
});
