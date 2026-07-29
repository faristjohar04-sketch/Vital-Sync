import { useSignIn } from "@clerk/expo";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

// ── Design tokens ─────────────────────────────────────────────────────────────
const BG       = "#0D1117";
const INPUT_BG = "#1C2128";
const BORDER   = "#30363D";
const BORDER_F = "#57F542";
const GREEN    = "#57F542";
const GREEN2   = "#3DD628";
const WHITE    = "#FFFFFF";
const MUTED    = "#8B949E";
const MUTED2   = "#6E7681";
const ERROR    = "#F85149";
const BLACK    = "#000000";
const SUCCESS  = "#57F542";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { signIn, fetchStatus } = useSignIn();

  const [email, setEmail]           = useState("");
  const [focused, setFocused]       = useState(false);
  const [sent, setSent]             = useState(false);
  const [error, setError]           = useState("");

  const isLoading = fetchStatus === "fetching";

  const handleSend = async () => {
    if (!email) return;
    setError("");
    try {
      await signIn.password({ emailAddress: email, password: "" });
    } catch (err: any) {
      // Clerk throws when password is empty — that's expected, we only want
      // to trigger the reset email via the correct API below
    }
    try {
      await signIn.create({
        strategy: "reset_password_email_code" as any,
        identifier: email,
      });
      setSent(true);
    } catch (err: any) {
      const msg: string = err?.errors?.[0]?.message ?? "";
      const lower = msg.toLowerCase();
      if (lower.includes("identifier") || lower.includes("email"))
        setError("Enter a valid email address.");
      else if (lower.includes("not found") || lower.includes("no account"))
        setError("We couldn't find an account with that email.");
      else if (lower.includes("network") || lower.includes("connection"))
        setError("We couldn't send the link. Check your connection and try again.");
      else
        setError("Something went wrong. Please try again.");
    }
  };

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
            {/* Back button */}
            <Pressable
              style={s.backBtn}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color={MUTED} />
            </Pressable>

            {/* Logo */}
            <View style={s.header}>
              <Image
                source={require("../../assets/images/icon.png")}
                style={s.logoImg}
                accessibilityLabel="Vital Sync logo"
              />
              <Text style={s.brandName}>VITAL SYNC</Text>
            </View>

            {sent ? (
              /* ── Success state ──────────────────────────────────────────── */
              <View style={s.successWrap}>
                <View style={s.successIcon}>
                  <Ionicons name="mail-outline" size={32} color={GREEN} />
                </View>
                <Text style={s.headline}>Check your email</Text>
                <Text style={s.support}>
                  We sent a password reset link to{"\n"}
                  <Text style={s.emailHighlight}>{email}</Text>
                </Text>
                <Text style={[s.support, { marginTop: 8 }]}>
                  Follow the link in the email to reset your password.
                </Text>

                <Link href="/(auth)/sign-in" asChild>
                  <Pressable
                    style={s.backToSignIn}
                    accessibilityRole="link"
                    accessibilityLabel="Back to sign in"
                  >
                    <Text style={s.backToSignInText}>Back to Sign In</Text>
                  </Pressable>
                </Link>
              </View>
            ) : (
              /* ── Request form ───────────────────────────────────────────── */
              <>
                <Text style={s.headline}>Reset your password</Text>
                <Text style={s.support}>
                  Enter your email and we'll send you a reset link.
                </Text>

                {/* Email field */}
                <View style={s.fieldWrap}>
                  <Text style={s.fieldLabel}>Email address</Text>
                  <View style={[s.inputWrap, focused && s.inputWrapFocused, !!error && s.inputWrapError]}>
                    <TextInput
                      style={s.input}
                      value={email}
                      onChangeText={v => { setEmail(v); setError(""); }}
                      placeholder="name@example.com"
                      placeholderTextColor={MUTED2}
                      keyboardType="email-address"
                      autoComplete="email"
                      autoCapitalize="none"
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      accessibilityLabel="Email address"
                    />
                  </View>
                  {!!error && (
                    <Text style={s.errorText} accessibilityRole="alert">{error}</Text>
                  )}
                </View>

                {/* Send button */}
                <Pressable
                  onPress={handleSend}
                  disabled={!email || isLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Send Reset Link"
                  accessibilityState={{ disabled: !email || isLoading }}
                  style={({ pressed }) => [
                    s.primaryBtnOuter,
                    (!email || isLoading) && s.disabled,
                    pressed && s.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={[GREEN, GREEN2]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={s.primaryBtn}
                  >
                    {isLoading ? (
                      <ActivityIndicator color={BLACK} size="small" />
                    ) : (
                      <Text style={s.primaryBtnText}>Send Reset Link</Text>
                    )}
                  </LinearGradient>
                </Pressable>

                <View style={s.footer}>
                  <Text style={s.footerText}>Remember your password? </Text>
                  <Link href="/(auth)/sign-in" asChild>
                    <Pressable accessibilityRole="link">
                      <Text style={s.footerLink}>Sign in</Text>
                    </Pressable>
                  </Link>
                </View>
              </>
            )}
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    justifyContent: "center",
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  header: {
    alignItems: "center",
    marginBottom: 36,
  },
  logoImg: {
    width: 56,
    height: 56,
    borderRadius: 14,
    marginBottom: 10,
  },
  brandName: {
    color: WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    letterSpacing: 5,
  },
  headline: {
    color: WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    letterSpacing: -0.3,
    marginBottom: 8,
    textAlign: "center",
  },
  support: {
    color: MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 32,
  },
  emailHighlight: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
  },

  // Field
  fieldWrap: {
    marginBottom: 20,
  },
  fieldLabel: {
    color: MUTED,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: INPUT_BG,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BORDER,
    height: 54,
  },
  inputWrapFocused: {
    borderColor: BORDER_F,
    shadowColor: GREEN,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  inputWrapError: {
    borderColor: ERROR,
  },
  input: {
    flex: 1,
    color: WHITE,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    paddingHorizontal: 16,
    height: "100%",
  },
  errorText: {
    color: ERROR,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
  },

  // Button
  primaryBtnOuter: {
    borderRadius: 14,
    marginBottom: 28,
    overflow: "hidden",
  },
  primaryBtn: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    letterSpacing: 0.2,
  },
  disabled: { opacity: 0.45 },
  pressed:  { opacity: 0.88 },

  // Footer
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
  },
  footerText: {
    color: MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
  footerLink: {
    color: GREEN,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },

  // Success
  successWrap: {
    alignItems: "center",
    paddingVertical: 16,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: `${SUCCESS}18`,
    borderWidth: 1.5,
    borderColor: `${SUCCESS}40`,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  backToSignIn: {
    marginTop: 24,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BORDER,
    backgroundColor: INPUT_BG,
  },
  backToSignInText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
  },
});
