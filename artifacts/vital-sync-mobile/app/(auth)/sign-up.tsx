import { useSignUp, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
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

WebBrowser.maybeCompleteAuthSession();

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
const GOOGLE_BG = "#FFFFFF";

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => { void WebBrowser.coolDownAsync(); };
  }, []);
}

function humanError(msg: string): string {
  if (!msg) return msg;
  const lower = msg.toLowerCase();
  if (lower.includes("email")) return "Enter a valid email address.";
  if (lower.includes("password") && lower.includes("length"))
    return "Use at least 8 characters.";
  if (lower.includes("password")) return "Choose a stronger password.";
  if (lower.includes("taken") || lower.includes("already"))
    return "An account with this email already exists.";
  if (lower.includes("network") || lower.includes("connection"))
    return "We couldn't create your account. Check your connection and try again.";
  return msg;
}

// ── Reusable sub-components ───────────────────────────────────────────────────

function AuthHeader() {
  return (
    <View style={s.header}>
      <Image
        source={require("../../assets/images/icon.png")}
        style={s.logoImg}
        accessibilityLabel="Vital Sync logo"
      />
      <Text style={s.brandName}>VITAL SYNC</Text>
      <Text style={s.tagline}>Stay in Sync.</Text>
    </View>
  );
}

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  keyboardType?: "default" | "email-address";
  autoComplete?: "email" | "password" | "new-password" | "off";
  autoCapitalize?: "none" | "sentences" | "words";
  secureTextEntry?: boolean;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
  onFocus?: () => void;
  onBlur?: () => void;
  focused?: boolean;
  accessibilityLabel?: string;
}

function InputField({
  label, value, onChangeText, placeholder, keyboardType = "default",
  autoComplete = "off", autoCapitalize = "none", secureTextEntry = false,
  error, hint, rightElement, onFocus, onBlur, focused = false, accessibilityLabel,
}: InputFieldProps) {
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={[s.inputWrap, focused && s.inputWrapFocused, !!error && s.inputWrapError]}>
        <TextInput
          style={[s.input, rightElement ? { paddingRight: 48 } : null]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={MUTED2}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          secureTextEntry={secureTextEntry}
          onFocus={onFocus}
          onBlur={onBlur}
          accessibilityLabel={accessibilityLabel ?? label}
        />
        {rightElement && <View style={s.inputRight}>{rightElement}</View>}
      </View>
      {!!error && <Text style={s.errorText} accessibilityRole="alert">{error}</Text>}
      {!error && !!hint && <Text style={s.hintText}>{hint}</Text>}
    </View>
  );
}

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

function PrimaryButton({ label, onPress, disabled = false, loading = false }: PrimaryButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [s.primaryBtnOuter, (disabled || loading) && s.disabled, pressed && s.pressed]}
    >
      <LinearGradient
        colors={[GREEN, GREEN2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={s.primaryBtn}
      >
        {loading ? (
          <ActivityIndicator color={BLACK} size="small" />
        ) : (
          <Text style={s.primaryBtnText}>{label}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

function GoogleButton({ onPress, loading = false, disabled = false }: { onPress: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      style={({ pressed }) => [s.googleBtn, (disabled || loading) && s.disabled, pressed && s.pressed]}
    >
      {loading ? (
        <ActivityIndicator color="#1A1A2E" size="small" />
      ) : (
        <>
          <View style={s.googleIconBadge}>
            <Text style={s.googleG}>G</Text>
          </View>
          <Text style={s.googleBtnText}>Continue with Google</Text>
        </>
      )}
    </Pressable>
  );
}

function Divider() {
  return (
    <View style={s.dividerRow}>
      <View style={s.dividerLine} />
      <Text style={s.dividerText}>or</Text>
      <View style={s.dividerLine} />
    </View>
  );
}

// ── Sign-up screen ────────────────────────────────────────────────────────────

export default function SignUpPage() {
  useWarmUpBrowser();

  const router = useRouter();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { startSSOFlow } = useSSO();

  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode]                 = useState("");
  const [ssoLoading, setSsoLoading]     = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | "code" | null>(null);

  const isLoading = fetchStatus === "fetching";
  const canSubmit = !!email && !!password && !isLoading;

  const handleSignUp = async () => {
    const { error } = await signUp.password({ emailAddress: email, password });
    if (error) return;
    if (!error) await signUp.verifications.sendEmailCode();
  };

  const handleVerify = async () => {
    await signUp.verifications.verifyEmailCode({ code });
    if (signUp.status === "complete") {
      await signUp.finalize({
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

  // ── Email verification step ─────────────────────────────────────────────────
  if (
    signUp.status === "missing_requirements" &&
    signUp.unverifiedFields.includes("email_address") &&
    signUp.missingFields.length === 0
  ) {
    return (
      <SafeAreaView style={s.safe}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={s.verifyContainer}>
            <AuthHeader />
            <Text style={s.headline}>Verify your email</Text>
            <Text style={s.support}>
              Enter the 6-digit code sent to {email}.
            </Text>

            <InputField
              label="Verification code"
              value={code}
              onChangeText={setCode}
              placeholder="000000"
              keyboardType="default"
              focused={focusedField === "code"}
              onFocus={() => setFocusedField("code")}
              onBlur={() => setFocusedField(null)}
              error={errors?.fields?.code ? humanError(errors.fields.code.message) : undefined}
            />

            <PrimaryButton
              label="Verify Email"
              onPress={handleVerify}
              loading={isLoading}
              disabled={!code}
            />

            <View style={s.linkRow}>
              <Pressable onPress={() => signUp.verifications.sendEmailCode()} accessibilityRole="button">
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
            <AuthHeader />

            <Text style={s.headline}>Create your Vital Sync account</Text>
            <Text style={s.support}>
              Build a system for your training, nutrition, recovery, and consistency.
            </Text>

            <GoogleButton
              onPress={handleGoogle}
              loading={ssoLoading}
              disabled={isLoading}
            />

            <Divider />

            <InputField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoComplete="email"
              focused={focusedField === "email"}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
              error={errors?.fields?.emailAddress ? humanError(errors.fields.emailAddress.message) : undefined}
              accessibilityLabel="Email address"
            />

            <InputField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Create a password"
              autoComplete="new-password"
              secureTextEntry={!showPassword}
              focused={focusedField === "password"}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              error={errors?.fields?.password ? humanError(errors.fields.password.message) : undefined}
              hint="Use at least 8 characters."
              accessibilityLabel="Password"
              rightElement={
                <Pressable
                  onPress={() => setShowPassword(v => !v)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={MUTED}
                  />
                </Pressable>
              }
            />

            <View nativeID="clerk-captcha" />

            <PrimaryButton
              label="Create Account"
              onPress={handleSignUp}
              disabled={!canSubmit}
              loading={isLoading}
            />

            <View style={s.footer}>
              <Text style={s.footerText}>Already have an account? </Text>
              <Link href="/(auth)/sign-in" asChild>
                <Pressable accessibilityRole="link">
                  <Text style={s.footerLink}>Sign in</Text>
                </Pressable>
              </Link>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: "center",
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  verifyContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: "center",
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },

  // Header
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  logoImg: {
    width: 64,
    height: 64,
    borderRadius: 16,
    marginBottom: 12,
  },
  brandName: {
    color: WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: 5,
    marginBottom: 4,
  },
  tagline: {
    color: MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    letterSpacing: 0.3,
  },

  // Headline
  headline: {
    color: WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 22,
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
    marginBottom: 28,
  },

  // Google button
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GOOGLE_BG,
    borderRadius: 14,
    height: 54,
    marginBottom: 24,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  googleIconBadge: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  googleG: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: "#4285F4",
  },
  googleBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: "#1A1A2E",
    letterSpacing: 0.1,
  },

  // Divider
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: BORDER,
  },
  dividerText: {
    color: MUTED2,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },

  // Fields
  fieldWrap: {
    marginBottom: 16,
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
  inputRight: {
    paddingRight: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    color: ERROR,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
  },
  hintText: {
    color: MUTED2,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
  },

  // Primary button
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

  // States
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.88,
  },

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

  // Link actions
  linkRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
    marginTop: 8,
  },
  linkText: {
    color: GREEN,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    textAlign: "center",
  },
});
