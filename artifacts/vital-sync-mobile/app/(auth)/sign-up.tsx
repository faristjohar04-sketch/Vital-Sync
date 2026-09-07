import { useSignUp, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  Keyboard,
  View,
} from "react-native";
import { LoopingHeartbeat } from "@/components/LoopingHeartbeat";

const SCREEN_W = Dimensions.get("window").width;
import { SafeAreaView } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import {
  AuthHeader,
  AuthInput,
  PasswordInput,
  PrimaryButton,
  GoogleButton,
  AuthDivider,
  AuthFooter,
  useFormAnimation,
} from "@/components/auth";
import { T } from "@/components/auth/theme";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

WebBrowser.maybeCompleteAuthSession();

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => { void WebBrowser.coolDownAsync(); };
  }, []);
}

function humanError(msg: string): string {
  if (!msg) return msg;
  const l = msg.toLowerCase();
  if (l.includes("email") && !l.includes("password"))
    return "Enter a valid email address.";
  if (l.includes("taken") || l.includes("already"))
    return "An account with this email already exists.";
  if ((l.includes("password") && l.includes("length")) || l.includes("8"))
    return "Use at least 8 characters.";
  if (l.includes("password"))
    return "Choose a stronger password.";
  if (l.includes("network") || l.includes("connection"))
    return "We couldn't create your account. Check your connection and try again.";
  return msg;
}

export default function SignUpPage() {
  useWarmUpBrowser();

  const router = useRouter();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { startSSOFlow } = useSSO();

  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [code, setCode]                 = useState("");
  const [ssoLoading, setSsoLoading]     = useState(false);

  const isLoading = fetchStatus === "fetching";
  const canSubmit = !!email && !!password && !isLoading;

  const formStyle = useFormAnimation(380);

  useEffect(() => {
    void trackAnalyticsEvent("signup_started", { path: "/signup" }, { platform: "mobile", screen: "signup" });
  }, []);

  const handleSignUp = async () => {
    const { error } = await signUp.password({ emailAddress: email, password });
    if (error) return;
    await signUp.verifications.sendEmailCode();
  };

  const handleVerify = async () => {
    await signUp.verifications.verifyEmailCode({ code });
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace(decorateUrl("/") as any);
        },
      });
      void trackAnalyticsEvent("signup_completed", {}, { platform: "mobile", screen: "signup" });
    }
  };

  const handleGoogle = useCallback(async () => {
    try {
      setSsoLoading(true);
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri(),
      });
      if (createdSessionId) {
        await setActive!({
          session: createdSessionId,
          navigate: async ({ decorateUrl }) => {
            router.replace(decorateUrl("/") as any);
          },
        });
        void trackAnalyticsEvent("signup_completed", {}, { platform: "mobile", screen: "signup" });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSsoLoading(false);
    }
  }, [startSSOFlow, router]);

  // ── Email verification step ─────────────────────────────────────────────────
  if (
    signUp.status === "missing_requirements" &&
    signUp.unverifiedFields.includes("email_address") &&
    signUp.missingFields.length === 0
  ) {
    return (
      <SafeAreaView style={s.safe}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={s.centeredContainer}>
            <Text style={s.headline}>Verify your email</Text>
            <Text style={s.support}>
              Enter the 6-digit code sent to{"\n"}
              <Text style={s.emailHighlight}>{email}</Text>
            </Text>

            <AuthInput
              label="Verification code"
              iconName="key-outline"
              value={code}
              onChangeText={setCode}
              placeholder="000000"
              keyboardType="numeric"
              autoFocus
              error={errors?.fields?.code ? errors.fields.code.message : undefined}
              accessibilityLabel="Verification code"
            />

            <PrimaryButton
              label="Verify Email"
              onPress={handleVerify}
              loading={isLoading}
              disabled={!code}
            />

            <View style={s.linkRow}>
              <Pressable
                onPress={() => signUp.verifications.sendEmailCode()}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={s.linkText}>Resend code</Text>
              </Pressable>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    );
  }

  // ── Main sign-up ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      {/* Full-screen background pulse */}
      <View style={s.bgPulse} pointerEvents="none">
        <LoopingHeartbeat width={SCREEN_W} opacity={0.40} trackOpacity={0.10} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={s.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View style={formStyle}>
              <Text style={s.headline}>WELCOME TO{"\n"}VITAL SYNC</Text>
              <Text style={s.support}>
                Build a system for your training, nutrition, recovery, and consistency.
              </Text>

              <GoogleButton
                onPress={handleGoogle}
                loading={ssoLoading}
                disabled={isLoading}
              />

              <AuthDivider />

              <AuthInput
                label="Email address"
                iconName="mail-outline"
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoComplete="email"
                autoCapitalize="none"
                error={errors?.fields?.emailAddress ? humanError(errors.fields.emailAddress.message) : undefined}
                accessibilityLabel="Email address"
              />

              <PasswordInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Create a password"
                autoComplete="new-password"
                error={errors?.fields?.password ? humanError(errors.fields.password.message) : undefined}
                hint="Use at least 8 characters."
                accessibilityLabel="Password"
              />

              <View nativeID="clerk-captcha" />

              <PrimaryButton
                label="Create Account"
                onPress={handleSignUp}
                disabled={!canSubmit}
                loading={isLoading}
              />

              <AuthFooter
                prompt="Already have an account?"
                linkLabel="Sign in"
                onPress={() => router.push("/(auth)/sign-in")}
              />
            </Animated.View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: T.BG,
  },
  bgPulse: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 0,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  centeredContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: "center",
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  headline: {
    color: T.WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    letterSpacing: 6,
    marginBottom: 6,
    textAlign: "center",
  },
  support: {
    color: T.MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 28,
  },
  emailHighlight: {
    color: T.WHITE,
    fontFamily: "Inter_600SemiBold",
  },
  linkRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 4,
  },
  linkText: {
    color: T.GREEN,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    textAlign: "center",
  },
});
