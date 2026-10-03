import { reloadAppAsync } from "expo";
import { ClerkLoading } from "@clerk/expo";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

export function useClerkPreviewState(isWeb: boolean) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const readyRef = useRef(false);
  const onReady = useCallback(() => {
    readyRef.current = true;
    setReady(true);
  }, []);
  const onLoadingEnd = useCallback(() => {
    // ClerkLoading disappears for both "ready" and "error". Give ClerkLoaded's
    // effect a turn to confirm success before treating the transition as failure.
    setTimeout(() => {
      if (!readyRef.current) setFailed(true);
    }, 0);
  }, []);

  useEffect(() => {
    if (!isWeb || ready || failed) return;

    // A slow connection isn't an auth failure: leave Clerk mounted so it can still finish.
    const timeout = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timeout);
  }, [isWeb, ready, failed]);

  return { ready, failed, slow, onReady, onLoadingEnd };
}

function LoadingSignal({ onLoadingEnd }: { onLoadingEnd: () => void }) {
  useEffect(() => {
    return () => onLoadingEnd();
  }, [onLoadingEnd]);
  return null;
}

export function ClerkLoadingObserver({ onLoadingEnd }: { onLoadingEnd: () => void }) {
  return (
    <ClerkLoading>
      <LoadingSignal onLoadingEnd={onLoadingEnd} />
    </ClerkLoading>
  );
}

export function ClerkLoadingScreen() {
  const colors = useColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={colors.primary} />
      <Text style={[styles.message, { color: colors.mutedForeground }]}>Connecting to Vital Sync…</Text>
    </View>
  );
}

export function ClerkPreviewFallback({ stillConnecting = false }: { stillConnecting?: boolean }) {
  const colors = useColors();
  const domain = process.env.EXPO_PUBLIC_DOMAIN;

  const retry = () => {
    if (Platform.OS === "web") {
      window.location.reload();
    } else {
      void reloadAppAsync();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.foreground }]}>
        {stillConnecting ? "Sign-in has not loaded in this preview" : "Sign-in is unavailable in this preview"}
      </Text>
      <Text style={[styles.message, { color: colors.mutedForeground }]}>
        {stillConnecting
          ? "The sign-in service may be slow or blocked by browser settings. You can wait here, try again, or open the web app."
          : "This browser could not connect to the development sign-in service. Your account is safe. Try again, or open the web app to sign in."}
      </Text>
      <Pressable
        onPress={retry}
        accessibilityRole="button"
        style={[styles.button, { backgroundColor: colors.primary }]}
      >
        <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Try again</Text>
      </Pressable>
      {Platform.OS === "web" && domain && (
        <Pressable
          onPress={() => void Linking.openURL(`https://${domain}/`)}
          accessibilityRole="link"
          style={styles.link}
        >
          <Text style={[styles.linkText, { color: colors.primary }]}>Open Vital Sync web app</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    minHeight: "100%",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    gap: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    maxWidth: 380,
  },
  button: {
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  link: {
    padding: 12,
  },
  linkText: {
    fontSize: 15,
    fontWeight: "600",
  },
});