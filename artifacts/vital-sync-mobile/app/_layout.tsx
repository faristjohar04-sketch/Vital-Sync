import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { ClerkProvider, ClerkLoaded, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setAnalyticsStorage, setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AnimatedSplash } from "@/components/AnimatedSplash";
import { ClerkLoadingObserver, ClerkLoadingScreen, ClerkPreviewFallback, useClerkPreviewState } from "@/components/ClerkPreviewFallback";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  refreshScheduledMissionAlerts,
  getNotificationPermissionStatus,
  getMissionAlertsEnabled,
  registerExpoPushToken,
  unregisterExpoPushToken,
} from "@/hooks/useStreakNotifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowList: true,
    }),
  });
}

const domain = process.env.EXPO_PUBLIC_DOMAIN;
if (domain) setBaseUrl(`https://${domain}`);

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;
const proxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL || undefined;

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function ClerkReady({ onReady, children }: { onReady: () => void; children: React.ReactNode }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return <>{children}</>;
}

function AnalyticsBridge({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    setAnalyticsStorage(AsyncStorage);
    return () => {
      setAuthTokenGetter(null);
      setAnalyticsStorage(null);
    };
  }, [getToken]);

  useEffect(() => {
    let active = true;

    Promise.all([getNotificationPermissionStatus(), getMissionAlertsEnabled()]).then(
      async ([status, alertsEnabled]) => {
        if (!active) return;

        const authToken = await getToken();
        if (!active || !authToken) return;

        if (!alertsEnabled) {
          try {
            await unregisterExpoPushToken(authToken);
          } catch {
            // Keep the stored/current token available for a later retry.
          }
          return;
        }

        if (status === "granted") {
          await refreshScheduledMissionAlerts();
          try {
            await registerExpoPushToken(authToken);
          } catch {
            // Non-fatal — token registration failure should not block startup.
          }
        }
      },
    );

    return () => {
      active = false;
    };
  }, [getToken]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Show the custom animated splash until it signals completion
  const [showAnimatedSplash, setShowAnimatedSplash] = useState(true);
  const { ready: clerkReady, failed: clerkFailed, slow: clerkSlow, onReady: handleClerkReady, onLoadingEnd: handleClerkLoadingEnd } =
    useClerkPreviewState(Platform.OS === "web");

  useEffect(() => {
    if (fontsLoaded || fontError) {
      // Hide the native OS splash screen; our animated overlay takes over
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  const handleSplashComplete = useCallback(() => {
    setShowAnimatedSplash(false);
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        {clerkFailed ? (
          <ClerkPreviewFallback />
        ) : (
          <ClerkProvider
            publishableKey={publishableKey}
            tokenCache={tokenCache}
            proxyUrl={proxyUrl}
          >
            <ClerkLoadingObserver onLoadingEnd={handleClerkLoadingEnd} />
            <ClerkLoaded>
              <ClerkReady onReady={handleClerkReady}>
                <AnalyticsBridge>
                  <QueryClientProvider client={queryClient}>
                    <GestureHandlerRootView>
                      <KeyboardProvider>
                        <Stack screenOptions={{ headerBackTitle: "Back" }}>
                          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
                          <Stack.Screen name="profile" options={{ headerShown: false }} />
                          <Stack.Screen name="badges" options={{ headerShown: false }} />
                          <Stack.Screen name="squad" options={{ headerShown: false }} />
                          <Stack.Screen name="evidence" options={{ headerShown: false }} />
                          <Stack.Screen name="recovery" options={{ headerShown: false }} />
                          <Stack.Screen name="challenges" options={{ headerShown: false }} />
                        </Stack>
                        {showAnimatedSplash && (
                          <AnimatedSplash onComplete={handleSplashComplete} />
                        )}
                      </KeyboardProvider>
                    </GestureHandlerRootView>
                  </QueryClientProvider>
                </AnalyticsBridge>
              </ClerkReady>
            </ClerkLoaded>
          </ClerkProvider>
        )}
        {!clerkReady && !clerkFailed && (
          clerkSlow ? <ClerkPreviewFallback stillConnecting /> : <ClerkLoadingScreen />
        )}
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
