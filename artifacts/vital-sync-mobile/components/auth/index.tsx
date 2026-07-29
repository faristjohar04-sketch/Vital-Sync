/**
 * Vital Sync — shared auth UI components
 *
 * Exports:
 *  AuthHeader       – animated logo + wordmark + brand statement + tagline
 *  AuthInput        – labelled input with leading icon, focus glow, error
 *  PasswordInput    – AuthInput with eye-toggle
 *  PrimaryButton    – green gradient button with press animation + shadow
 *  GoogleButton     – white social button
 *  AuthDivider      – "or" rule
 *  AuthFooter       – footnote link pair
 *  ValidationMessage – error / hint text below a field
 *  useFormAnimation – hook: fade+rise animated style for form entry
 */

import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { T } from "./theme";

// ── Reduced-motion helper ─────────────────────────────────────────────────────

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

// ── AuthHeader ────────────────────────────────────────────────────────────────

export function AuthHeader() {
  const reducedMotion = usePrefersReducedMotion();

  const logoOpacity   = useSharedValue(reducedMotion ? 1 : 0);
  const logoScale     = useSharedValue(reducedMotion ? 1 : 0.82);
  const glowOpacity   = useSharedValue(reducedMotion ? 0.12 : 0);
  const pulseScale    = useSharedValue(1);
  const textOpacity   = useSharedValue(reducedMotion ? 1 : 0);
  const taglineOpacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;

    // ── Entry sequence ────────────────────────────────────────────────────────
    logoOpacity.value  = withTiming(1, { duration: 350, easing: Easing.out(Easing.quad) });
    logoScale.value    = withTiming(1, { duration: 450, easing: Easing.out(Easing.back(1.1)) });
    glowOpacity.value  = withDelay(100, withTiming(0.12, { duration: 400 }));
    textOpacity.value  = withDelay(250, withTiming(1, { duration: 300 }));
    taglineOpacity.value = withDelay(380, withTiming(1, { duration: 300 }));

    // ── Pulse loop (after entry, every ~4 s) ──────────────────────────────────
    const startPulse = () => {
      pulseScale.value = withRepeat(
        withSequence(
          withDelay(3600, withTiming(1.055, { duration: 220, easing: Easing.out(Easing.quad) })),
          withTiming(1,     { duration: 340, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        false
      );
      glowOpacity.value = withRepeat(
        withSequence(
          withDelay(3600, withTiming(0.22, { duration: 220 })),
          withTiming(0.12, { duration: 340 })
        ),
        -1,
        false
      );
    };
    const t = setTimeout(startPulse, 700);
    return () => clearTimeout(t);
  }, [reducedMotion]);

  const logoAnimStyle  = useAnimatedStyle(() => ({
    opacity:   logoOpacity.value,
    transform: [{ scale: logoScale.value * pulseScale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  return (
    <View style={hs.wrap}>
      {/* Ambient glow behind logo */}
      <Animated.View style={[hs.glow, glowStyle]} />

      {/* Logo image */}
      <Animated.View style={[hs.logoWrap, logoAnimStyle]}>
        <Image
          source={require("../../assets/images/icon.png")}
          style={hs.logo}
          accessibilityLabel="Vital Sync pulse logo"
        />
      </Animated.View>

      {/* Wordmark */}
      <Animated.View style={textStyle}>
        <Text style={hs.wordmark}>VITAL SYNC</Text>
      </Animated.View>

      {/* Brand statement */}
      <Animated.View style={taglineStyle}>
        <Text style={hs.statement}>Train.  Recover.  Perform.</Text>
        <Text style={hs.tagline}>Stay in Sync.</Text>
      </Animated.View>
    </View>
  );
}

const hs = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 32,
  },
  glow: {
    position: "absolute",
    top: -8,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: T.GLOW,
    // native shadow acts as soft diffuse glow
    shadowColor: T.GLOW,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 48,
    elevation: 0,
  },
  logoWrap: {
    marginBottom: 14,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 17,
  },
  wordmark: {
    color: T.WHITE,
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: 6,
    textAlign: "center",
    marginBottom: 8,
  },
  statement: {
    color: T.MUTED,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    letterSpacing: 0.4,
    textAlign: "center",
    marginBottom: 4,
  },
  tagline: {
    color: T.MUTED2,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    letterSpacing: 0.3,
    textAlign: "center",
  },
});

// ── useFormAnimation ──────────────────────────────────────────────────────────

export function useFormAnimation(delay = 380) {
  const reducedMotion = usePrefersReducedMotion();
  const opacity       = useSharedValue(reducedMotion ? 1 : 0);
  const translateY    = useSharedValue(reducedMotion ? 0 : 18);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value    = withDelay(delay, withTiming(1, { duration: 320 }));
    translateY.value = withDelay(delay, withTiming(0, { duration: 360, easing: Easing.out(Easing.quad) }));
  }, [reducedMotion]);

  return useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateY: translateY.value }],
  }));
}

// ── AuthInput ─────────────────────────────────────────────────────────────────

interface AuthInputProps extends Omit<TextInputProps, "style"> {
  label: string;
  iconName: keyof typeof Ionicons.glyphMap;
  error?: string;
  hint?: string;
}

export function AuthInput({ label, iconName, error, hint, ...props }: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  const borderOpacity = useSharedValue(0);

  const borderStyle = useAnimatedStyle(() => ({
    borderColor: error
      ? T.ERROR
      : focused
      ? T.BORDER_F
      : T.BORDER,
    shadowOpacity: borderOpacity.value,
  }));

  const handleFocus = () => {
    setFocused(true);
    borderOpacity.value = withTiming(0.18, { duration: 180 });
    props.onFocus?.({} as any);
  };
  const handleBlur = () => {
    setFocused(false);
    borderOpacity.value = withTiming(0, { duration: 180 });
    props.onBlur?.({} as any);
  };

  return (
    <View style={fs.wrap}>
      <Text style={fs.label}>{label}</Text>
      <Animated.View
        style={[
          fs.inputRow,
          { borderColor: error ? T.ERROR : focused ? T.BORDER_F : T.BORDER },
          focused && fs.inputFocusedShadow,
          borderStyle,
        ]}
      >
        <View style={fs.iconWrap}>
          <Ionicons
            name={iconName}
            size={17}
            color={focused ? T.GREEN : error ? T.ERROR : T.MUTED2}
          />
        </View>
        <TextInput
          {...props}
          style={fs.input}
          placeholderTextColor={T.MUTED2}
          onFocus={handleFocus}
          onBlur={handleBlur}
          accessibilityLabel={props.accessibilityLabel ?? label}
        />
      </Animated.View>
      {!!error && (
        <View style={fs.msgRow}>
          <Ionicons name="alert-circle-outline" size={13} color={T.ERROR} />
          <Text style={fs.errorText} accessibilityRole="alert">{error}</Text>
        </View>
      )}
      {!error && !!hint && (
        <Text style={fs.hintText}>{hint}</Text>
      )}
    </View>
  );
}

const fs = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  label: {
    color: T.MUTED,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.INPUT_BG,
    borderRadius: T.RADIUS,
    borderWidth: 1.5,
    height: T.INPUT_H,
    shadowColor: T.GREEN,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
  },
  inputFocusedShadow: {
    elevation: 2,
  },
  iconWrap: {
    paddingLeft: 15,
    paddingRight: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    color: T.WHITE,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    paddingRight: 14,
    height: "100%",
  },
  msgRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
    marginLeft: 2,
  },
  errorText: {
    color: T.ERROR,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    flexShrink: 1,
  },
  hintText: {
    color: T.MUTED2,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: 6,
    marginLeft: 2,
  },
});

// ── PasswordInput ─────────────────────────────────────────────────────────────

interface PasswordInputProps extends Omit<AuthInputProps, "iconName" | "secureTextEntry"> {}

export function PasswordInput(props: PasswordInputProps) {
  const [show, setShow] = useState(false);
  return (
    <View>
      <AuthInput
        {...props}
        iconName="lock-closed-outline"
        secureTextEntry={!show}
        autoComplete="password"
      />
      {/* Eye toggle overlaid at the right of the field */}
      <Pressable
        onPress={() => setShow(v => !v)}
        hitSlop={8}
        style={pw.eyeBtn}
        accessibilityRole="button"
        accessibilityLabel={show ? "Hide password" : "Show password"}
      >
        <Ionicons
          name={show ? "eye-off-outline" : "eye-outline"}
          size={19}
          color={T.MUTED}
        />
      </Pressable>
    </View>
  );
}

const pw = StyleSheet.create({
  eyeBtn: {
    position: "absolute",
    right: 14,
    top: 36,      // label height(~19) + gap(8) + (INPUT_H - 19) / 2
    bottom: 0,
    justifyContent: "center",
    height: T.INPUT_H,
    alignItems: "center",
    width: 32,
  },
});

// ── PrimaryButton ─────────────────────────────────────────────────────────────

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function PrimaryButton({ label, onPress, disabled = false, loading = false }: PrimaryButtonProps) {
  const scale   = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      style={[pb.outer, (disabled || loading) && pb.disabled, btnStyle]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withTiming(0.97, { duration: 80 }); }}
        onPressOut={() => { scale.value = withTiming(1, { duration: 120 }); }}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: disabled || loading }}
        style={{ borderRadius: T.RADIUS }}
      >
        <LinearGradient
          colors={[T.GREEN, T.GREEN2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={pb.btn}
        >
          {loading ? (
            <ActivityIndicator color={T.BLACK} size="small" />
          ) : (
            <Text style={pb.label}>{label}</Text>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const pb = StyleSheet.create({
  outer: {
    borderRadius: T.RADIUS,
    marginBottom: 28,
    shadowColor: T.GREEN,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 6,
  },
  btn: {
    height: T.BTN_H,
    borderRadius: T.RADIUS,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: T.BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    letterSpacing: 0.2,
  },
  disabled: {
    opacity: 0.42,
    shadowOpacity: 0,
  },
});

// ── GoogleButton ──────────────────────────────────────────────────────────────

interface GoogleButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export function GoogleButton({ onPress, loading = false, disabled = false }: GoogleButtonProps) {
  const scale = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[gb.outer, (disabled || loading) && gb.disabled, btnStyle]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withTiming(0.97, { duration: 80 }); }}
        onPressOut={() => { scale.value = withTiming(1, { duration: 120 }); }}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        style={gb.btn}
      >
        {loading ? (
          <ActivityIndicator color="#1A1A2E" size="small" />
        ) : (
          <>
            <View style={gb.iconBox}>
              {/* Multi-color Google G */}
              <Text style={gb.gBlue}>G</Text>
            </View>
            <Text style={gb.text}>Continue with Google</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const gb = StyleSheet.create({
  outer: {
    borderRadius: T.RADIUS,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: T.GOOGLE_BG,
    borderRadius: T.RADIUS,
    height: T.BTN_H,
    gap: 10,
  },
  iconBox: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  gBlue: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
    color: "#4285F4",
    lineHeight: 20,
  },
  text: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: "#1A1A2E",
    letterSpacing: 0.1,
  },
  disabled: {
    opacity: 0.45,
  },
});

// ── AuthDivider ───────────────────────────────────────────────────────────────

export function AuthDivider() {
  return (
    <View style={dv.row}>
      <View style={dv.line} />
      <Text style={dv.text}>or</Text>
      <View style={dv.line} />
    </View>
  );
}

const dv = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 12,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: T.BORDER,
  },
  text: {
    color: T.MUTED2,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
});

// ── AuthFooter ────────────────────────────────────────────────────────────────

interface AuthFooterProps {
  prompt: string;
  linkLabel: string;
  onPress: () => void;
}

export function AuthFooter({ prompt, linkLabel, onPress }: AuthFooterProps) {
  return (
    <View style={ft.row}>
      <Text style={ft.prompt}>{prompt}</Text>
      <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8}>
        <Text style={ft.link}>{linkLabel}</Text>
      </Pressable>
    </View>
  );
}

const ft = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  prompt: {
    color: T.MUTED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
  link: {
    color: T.GREEN,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
});
