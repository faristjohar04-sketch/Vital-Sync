import { useSignIn, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  Keyboard,
  View,
  ActivityIndicator,
} from "react-native";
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
  if (l.includes("identifier") || (l.includes("email") && !l.includes("password")))
    return "Enter a valid email address.";
  if (l.includes("password") || l.includes("credentials") || l.includes("incorrect") || l.includes("invalid"))
    return "Your email or password is incorrect.";
  if (l.includes("network") || l.includes("connection") || l.includes("fetch"))
    return "We couldn't sign you in. Check your connection and try again.";
  return msg;
}

export default function SignInPage() {
  useWarmUpBrowser();

  const router = useRouter();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { startSSOFlow } = useSSO();

  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [verifyCode, setVerifyCode]     = useState("");
  const [ssoLoading, setSsoLoading]     = useState(false);

  const isLoading = fetchStatus === "fetching";
  const canSubmit = !!email && !!password && !isLoading;

  // Form entry animation — starts after header animation (~380ms)
  const formStyle = useFormAnimation(380);

  const handleEmailSignIn = async () => {
    const { error } = await signIn.password({ emailAddress: email, password });
    if (error) return;
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace(decorateUrl("/") as any);
        },
      });
    }
  };

  const handleVerify = async () => {
    await signIn.mfa.verifyEmailCode({ code: verifyCode });
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          router.replace(decorateUrl("/") as any);
        },
      });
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
        setActive!({
          session: createdSessionId,
          navigate: async ({ decorateUrl }) => {
            router.replace(decorateUrl("/") as any);
          },
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSsoLoading(false);
    }
  }, [startSSOFlow, router]);

  // ── MFA verify step ──────────────────────────────────────────────────────────
  if (signIn.status === "needs_client_trust") {
    return (
      <SafeAreaView style={s.safe}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={s.centeredContainer}>
            <AuthHeader />
            <Text style={s.headline}>Verify your identity</Text>
            <Text style={s.support}>Enter the code sent to your email.</Text>

            <AuthInput
              label="Verification code"
              iconName="key-outline"
              value={verifyCode}
              onChangeText={setVerifyCode}
              placeholder="000000"
              keyboardType="numeric"
              autoFocus
              error={errors?.fields?.code ? humanError(errors.fields.code.message) : undefined}
              accessibilityLabel="Verification code"
            />

            <PrimaryButton
              label="Verify"
              onPress={handleVerify}
              loading={isLoading}
              disabled={!verifyCode}
            />

            <View style={s.linkRow}>
              <Pressable onPress={() => signIn.mfa.sendEmailCode()} accessibilityRole="button">
                <Text style={s.linkText}>Resend code</Text>
              </Pressable>
              <Pressable onPress={() => signIn.reset()} accessibilityRole="button">
                <Text style={s.linkText}>Start over</Text>
              </Pressable>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    );
  }

  // ── Main sign-in ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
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
            {/* Hero — self-animated */}
            <AuthHeader />

            {/* Form — rises in after header */}
            <Animated.View style={formStyle}>
              <Text style={s.headline}>Welcome to Vital Sync</Text>
              <Text style={s.support}>
                {"Track your training.\nOptimize recovery.\nStay consistent.\n\nEverything in one place."}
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
                error={errors?.fields?.identifier ? humanError(errors.fields.identifier.message) : undefined}
                accessibilityLabel="Email address"
              />

              <PasswordInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                autoComplete="password"
                error={errors?.fields?.password ? humanError(errors.fields.password.message) : undefined}
                accessibilityLabel="Password"
              />

              <View style={s.forgotRow}>
                <Pressable
                  onPress={() => router.push("/(auth)/forgot-password")}
                  accessibilityRole="link"
                  hitSlop={8}
                >
                  <Text style={s.forgotText}>Forgot password?</Text>
                </Pressable>
              </View>

              <PrimaryButton
                label="Sign In"
                onPress={handleEmailSignIn}
                disabled={!canSubmit}
                loading={isLoading}
              />

              <AuthFooter
                prompt="New to Vital Sync?"
                linkLabel="Create an account"
                onPress={() => router.push("/(auth)/sign-up")}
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
  scroll: {
    flexGrow: 1,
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
    fontSize: 28,
    letterSpacing: -0.5,
    marginBottom: 10,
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
  forgotRow: {
    alignItems: "flex-end",
    marginTop: -4,
    marginBottom: 20,
  },
  forgotText: {
    color: T.GREEN,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  linkRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
    marginTop: 4,
  },
  linkText: {
    color: T.GREEN,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    textAlign: "center",
  },
});
