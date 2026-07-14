import { useSignIn, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { Link, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

WebBrowser.maybeCompleteAuthSession();

const GREEN = "#00E549";
const BLACK = "#000000";
const DARK = "#0D0D0D";
const BORDER = "#1F1F1F";
const MUTED = "#555555";
const WHITE = "#FFFFFF";

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
}

export default function SignInPage() {
  useWarmUpBrowser();

  const router = useRouter();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { startSSOFlow } = useSSO();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [ssoLoading, setSsoLoading] = useState(false);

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

  if (signIn.status === "needs_client_trust") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <Text style={styles.title}>VERIFY IDENTITY</Text>
          <Text style={styles.subtitle}>Enter the code sent to your email</Text>
          <TextInput
            style={styles.input}
            value={verifyCode}
            onChangeText={setVerifyCode}
            placeholder="000000"
            placeholderTextColor={MUTED}
            keyboardType="numeric"
            autoFocus
          />
          {errors?.fields?.code && (
            <Text style={styles.error}>{errors.fields.code.message}</Text>
          )}
          <Pressable
            style={[styles.primaryBtn, fetchStatus === "fetching" && styles.disabled]}
            onPress={handleVerify}
            disabled={fetchStatus === "fetching"}
          >
            {fetchStatus === "fetching" ? (
              <ActivityIndicator color={BLACK} />
            ) : (
              <Text style={styles.primaryBtnText}>VERIFY</Text>
            )}
          </Pressable>
          <Pressable onPress={() => signIn.mfa.sendEmailCode()}>
            <Text style={styles.linkText}>Resend code</Text>
          </Pressable>
          <Pressable onPress={() => signIn.reset()}>
            <Text style={styles.linkText}>Start over</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoRow}>
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>VS</Text>
            </View>
            <Text style={styles.appName}>VITAL SYNC</Text>
          </View>

          <Text style={styles.title}>ACCESS TERMINAL</Text>
          <Text style={styles.subtitle}>
            Sign in to continue your mission
          </Text>

          <Pressable
            style={[styles.googleBtn, (ssoLoading || fetchStatus === "fetching") && styles.disabled]}
            onPress={handleGoogle}
            disabled={ssoLoading || fetchStatus === "fetching"}
          >
            {ssoLoading ? (
              <ActivityIndicator color={WHITE} />
            ) : (
              <Text style={styles.googleBtnText}>CONTINUE WITH GOOGLE</Text>
            )}
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="operative@example.com"
            placeholderTextColor={MUTED}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          {errors?.fields?.identifier && (
            <Text style={styles.error}>{errors.fields.identifier.message}</Text>
          )}

          <Text style={styles.label}>PASSWORD</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={MUTED}
              secureTextEntry={!showPassword}
              autoComplete="password"
            />
            <Pressable
              style={styles.eyeBtn}
              onPress={() => setShowPassword((v) => !v)}
            >
              <Text style={styles.eyeText}>{showPassword ? "HIDE" : "SHOW"}</Text>
            </Pressable>
          </View>
          {errors?.fields?.password && (
            <Text style={styles.error}>{errors.fields.password.message}</Text>
          )}

          <Pressable
            style={[
              styles.primaryBtn,
              (!email || !password || fetchStatus === "fetching") && styles.disabled,
            ]}
            onPress={handleEmailSignIn}
            disabled={!email || !password || fetchStatus === "fetching"}
          >
            {fetchStatus === "fetching" ? (
              <ActivityIndicator color={BLACK} />
            ) : (
              <Text style={styles.primaryBtnText}>ACCESS</Text>
            )}
          </Pressable>

          <View style={styles.footer}>
            <Text style={styles.footerText}>No account? </Text>
            <Link href="/(auth)/sign-up">
              <Text style={styles.footerLink}>REGISTER OPERATIVE</Text>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BLACK,
  },
  scroll: {
    flexGrow: 1,
    padding: 28,
    justifyContent: "center",
  },
  container: {
    flex: 1,
    padding: 28,
    justifyContent: "center",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 40,
    gap: 12,
  },
  logoBox: {
    width: 48,
    height: 48,
    backgroundColor: GREEN,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: 1,
  },
  appName: {
    color: WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    letterSpacing: 4,
  },
  title: {
    color: GREEN,
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: 3,
    marginBottom: 8,
  },
  subtitle: {
    color: MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    letterSpacing: 0.5,
    marginBottom: 32,
  },
  googleBtn: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 24,
    backgroundColor: DARK,
  },
  googleBtnText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    letterSpacing: 2,
  },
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
    color: MUTED,
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    letterSpacing: 2,
  },
  label: {
    color: MUTED,
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 2,
    marginBottom: 8,
  },
  input: {
    backgroundColor: DARK,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: WHITE,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    marginBottom: 20,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: DARK,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
  },
  eyeText: {
    color: MUTED,
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 1,
  },
  primaryBtn: {
    backgroundColor: GREEN,
    borderRadius: 6,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 28,
  },
  primaryBtnText: {
    color: BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    letterSpacing: 3,
  },
  disabled: {
    opacity: 0.4,
  },
  error: {
    color: "#FF4444",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: -12,
    marginBottom: 12,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    color: MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
  },
  footerLink: {
    color: GREEN,
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    letterSpacing: 1,
  },
  linkText: {
    color: GREEN,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    textAlign: "center",
    marginTop: 16,
    letterSpacing: 1,
  },
});
