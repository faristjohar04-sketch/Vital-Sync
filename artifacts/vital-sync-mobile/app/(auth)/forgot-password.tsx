import { useSignIn } from "@clerk/expo";
import { useRouter } from "expo-router";
import React, { useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import {
  AuthHeader,
  AuthInput,
  PrimaryButton,
  AuthFooter,
  useFormAnimation,
} from "@/components/auth";
import { T } from "@/components/auth/theme";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { signIn, fetchStatus } = useSignIn();

  const [email, setEmail]   = useState("");
  const [sent, setSent]     = useState(false);
  const [error, setError]   = useState("");

  const isLoading = fetchStatus === "fetching";
  const formStyle = useFormAnimation(380);

  const handleSend = async () => {
    if (!email) return;
    setError("");
    try {
      await signIn.create({
        strategy: "reset_password_email_code" as any,
        identifier: email,
      });
      setSent(true);
    } catch (err: any) {
      const msg: string = err?.errors?.[0]?.message ?? "";
      const l = msg.toLowerCase();
      if (l.includes("identifier") || l.includes("email"))
        setError("Enter a valid email address.");
      else if (l.includes("not found") || l.includes("no account"))
        setError("We couldn't find an account with that email.");
      else if (l.includes("network") || l.includes("connection"))
        setError("We couldn't send the link. Check your connection and try again.");
      else
        setError("Something went wrong. Please try again.");
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      {/* Full-screen background pulse */}
      <View style={s.bgPulse} pointerEvents="none">
        <LoopingHeartbeat width={SCREEN_W} opacity={0.11} trackOpacity={0.025} />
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
            {/* Back */}
            <Pressable
              style={s.backBtn}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={12}
            >
              <Ionicons name="arrow-back" size={20} color={T.MUTED} />
            </Pressable>

            <AuthHeader />

            <Animated.View style={formStyle}>
              {sent ? (
                /* ── Success ──────────────────────────────────────────────── */
                <View style={s.successWrap}>
                  <View style={s.successIcon}>
                    <Ionicons name="mail-outline" size={30} color={T.GREEN} />
                  </View>
                  <Text style={s.headline}>Check your email</Text>
                  <Text style={s.support}>
                    {"We sent a password reset link to\n"}
                    <Text style={s.highlight}>{email}</Text>
                  </Text>
                  <Text style={[s.support, { marginBottom: 32 }]}>
                    Follow the link in the email to set a new password.
                  </Text>
                  <AuthFooter
                    prompt="Ready to sign in?"
                    linkLabel="Back to Sign In"
                    onPress={() => router.replace("/(auth)/sign-in")}
                  />
                </View>
              ) : (
                /* ── Request form ─────────────────────────────────────────── */
                <>
                  <Text style={s.headline}>Reset your password</Text>
                  <Text style={s.support}>
                    Enter your email and we'll send you a reset link.
                  </Text>

                  <AuthInput
                    label="Email address"
                    iconName="mail-outline"
                    value={email}
                    onChangeText={v => { setEmail(v); setError(""); }}
                    placeholder="name@example.com"
                    keyboardType="email-address"
                    autoComplete="email"
                    autoCapitalize="none"
                    error={error || undefined}
                    accessibilityLabel="Email address"
                  />

                  <PrimaryButton
                    label="Send Reset Link"
                    onPress={handleSend}
                    disabled={!email || isLoading}
                    loading={isLoading}
                  />

                  <AuthFooter
                    prompt="Remember your password?"
                    linkLabel="Sign in"
                    onPress={() => router.back()}
                  />
                </>
              )}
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
    paddingTop: 16,
    paddingBottom: 36,
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  headline: {
    color: T.WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.4,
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
  highlight: {
    color: T.WHITE,
    fontFamily: "Inter_600SemiBold",
  },
  successWrap: {
    alignItems: "center",
    paddingTop: 8,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: `${T.GREEN}18`,
    borderWidth: 1.5,
    borderColor: `${T.GREEN}35`,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
});
