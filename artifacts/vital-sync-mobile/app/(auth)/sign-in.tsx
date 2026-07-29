import { useSignIn, useSSO } from "@clerk/expo";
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
const SURFACE  = "#161B22";
const INPUT_BG = "#1C2128";
const BORDER   = "#30363D";
const BORDER_F = "#57F542";   // focused green
const GREEN    = "#57F542";
const GREEN2   = "#3DD628";   // gradient end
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
  if (lower.includes("identifier") || lower.includes("email"))
    return "Enter a valid email address.";
  if (lower.includes("password") || lower.includes("credentials") || lower.includes("incorrect"))
    return "Your email or password is incorrect.";
  if (lower.includes("network") || lower.includes("connection"))
    return "We couldn't sign you in. Check your connection and try again.";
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
  autoCapitalize?: "none" | "sentences";
  secureTextEntry?: boolean;
  error?: string;
  rightElement?: React.ReactNode;
  onFocus?: () => void;
  onBlur?: () => void;
  focused?: boolean;
  accessibilityLabel?: string;
}

function InputField({
  label, value, onChangeText, placeholder, keyboardType = "default",
  autoComplete = "off", autoCapitalize = "none", secureTextEntry = false,
  error, rightElement, onFocus, onBlur, focused = false, accessibilityLabel,
}: InputFieldProps) {
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View
        style={[
          s.inputWrap,
          focused && s.inputWrapFocused,
          !!error && s.inputWrapError,
        ]}
      >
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
          accessibilityHint={error ? error : undefined}
        />
        {rightElement && (
          <View style={s.inputRight}>{rightElement}</View>
        )}
      </View>
      {!!error && (
        <Text style={s.errorText} accessibilityRole="alert">{error}</Text>
      )}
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

interface GoogleButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

function GoogleButton({ onPress, loading = false, disabled = false }: GoogleButtonProps) {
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

// ── Sign-in screen ────────────────────────────────────────────────────────────

export default function SignInPage() {
  useWarmUpBrowser();

  const router = useRouter();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { startSSOFlow } = useSSO();

  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifyCode, setVerifyCode]     = useState("");
  const [ssoLoading, setSsoLoading]     = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | "code" | null>(null);

  const isLoading = fetchStatus === "fetching";
  const canSubmit = !!email && !!password && !isLoading;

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

  // ── Verify step ─────────────────────────────────────────────────────────────
  if (signIn.status === "needs_client_trust") {
    return (
      <SafeAreaView style={s.safe}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={s.verifyContainer}>
            <AuthHeader />
            <Text style={s.headline}>Verify your identity</Text>
            <Text style={s.support}>Enter the 6-digit code sent to your email.</Text>

            <InputField
              label="Verification code"
              value={verifyCode}
              onChangeText={setVerifyCode}
              placeholder="000000"
              keyboardType="default"
              focused={focusedField === "code"}
              onFocus={() => setFocusedField("code")}
              onBlur={() => setFocusedField(null)}
              error={errors?.fields?.code ? humanError(errors.fields.code.message) : undefined}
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
            <AuthHeader />

            <Text style={s.headline}>Welcome to Vital Sync</Text>
            <Text style={s.support}>
              Sign in to keep your training, recovery, and progress in sync.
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
              error={errors?.fields?.identifier ? humanError(errors.fields.identifier.message) : undefined}
              accessibilityLabel="Email address"
            />

            <InputField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              autoComplete="password"
              secureTextEntry={!showPassword}
              focused={focusedField === "password"}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              error={errors?.fields?.password ? humanError(errors.fields.password.message) : undefined}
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

            <View style={s.forgotRow}>
              <Link href="/(auth)/forgot-password" asChild>
                <Pressable accessibilityRole="link">
                  <Text style={s.forgotText}>Forgot password?</Text>
                </Pressable>
              </Link>
            </View>

            <PrimaryButton
              label="Sign In"
              onPress={handleEmailSignIn}
              disabled={!canSubmit}
              loading={isLoading}
            />

            <View style={s.footer}>
              <Text style={s.footerText}>New to Vital Sync? </Text>
              <Link href="/(auth)/sign-up" asChild>
                <Pressable accessibilityRole="link">
                  <Text style={s.footerLink}>Create an account</Text>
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
    marginBottom: 36,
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

  // Forgot
  forgotRow: {
    alignItems: "flex-end",
    marginBottom: 20,
    marginTop: -4,
  },
  forgotText: {
    color: GREEN,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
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
