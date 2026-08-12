import React, { useEffect, useRef } from "react";
import { Dimensions, Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Authentic ECG: flat baseline → P wave → QRS complex → T wave → flat baseline
// Matches the reference neon-green pulse image exactly.
const ECG_PATH =
  "M0,50 L90,50 L105,38 L120,50 L130,58 L145,3 L160,82 L175,50 L185,50 L200,28 L225,50 L320,50";

const PATH_LENGTH = 550;

// SVG fills screen width; height scales from 320×100 viewBox ratio
const SVG_W = SCREEN_WIDTH;
const SVG_H = Math.round(SCREEN_WIDTH * (100 / 320));

interface Props {
  onComplete: () => void;
  /** Minimum time (ms) the splash is visible before dismissing. Default: 1500 */
  minDisplayMs?: number;
}

async function triggerQRSHaptic(reducedMotion: boolean) {
  if (reducedMotion) return;
  if (Platform.OS === "ios" || Platform.OS === "android") {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Haptics unavailable on this device — silent fail
    }
  }
}

export function AnimatedSplash({ onComplete, minDisplayMs = 1500 }: Props) {
  const reducedMotion = useReducedMotion();
  const mountTimeRef = useRef(Date.now());
  // Tracks whether the full stroke-draw animation has already been kicked off.
  // Once true, toggling reducedMotion back to false is a no-op so the splash
  // doesn't restart from the beginning.
  const hasStartedRef = useRef(false);

  const overlayOpacity   = useSharedValue(1);
  const dashOffset       = useSharedValue(PATH_LENGTH);
  const wordmarkOpacity  = useSharedValue(0);
  const taglineOpacity   = useSharedValue(0);
  // Dummy shared value used solely to schedule the haptic callback
  const hapticTrigger    = useSharedValue(0);

  // Fires onComplete only after minDisplayMs has elapsed from mount.
  // Called from runOnJS so must be a plain JS function.
  const fireComplete = useRef(() => {
    const elapsed = Date.now() - mountTimeRef.current;
    const remaining = minDisplayMs - elapsed;
    if (remaining > 0) {
      setTimeout(onComplete, remaining);
    } else {
      onComplete();
    }
  });
  // Keep the ref's closure fresh if props change
  useEffect(() => {
    fireComplete.current = () => {
      const elapsed = Date.now() - mountTimeRef.current;
      const remaining = minDisplayMs - elapsed;
      if (remaining > 0) {
        setTimeout(onComplete, remaining);
      } else {
        onComplete();
      }
    };
  }, [onComplete, minDisplayMs]);

  useEffect(() => {
    if (reducedMotion) {
      // Mark as started so that if the user later toggles Reduce Motion off
      // while this reduced-motion sequence is still running, the full animation
      // path is skipped (hasStartedRef guard below). Without this, toggling off
      // would launch the full stroke-draw on top of the reduced sequence and
      // risk a duplicate onComplete call or a stuck splash.
      hasStartedRef.current = true;

      // Cancel any in-progress animations from the full animation path so the
      // transition to the static layout is immediate (handles mid-display toggle).
      cancelAnimation(hapticTrigger);
      cancelAnimation(dashOffset);
      cancelAnimation(wordmarkOpacity);
      cancelAnimation(taglineOpacity);
      cancelAnimation(overlayOpacity);

      // Reduced-motion path: skip stroke-draw, show completed ECG immediately,
      // fade in wordmark + tagline, hold 800 ms, then fade out and call onComplete.
      dashOffset.value = 0;

      wordmarkOpacity.value = withTiming(
        1,
        { duration: 350, easing: Easing.out(Easing.ease) },
        () => {
          taglineOpacity.value = withTiming(
            1,
            { duration: 300, easing: Easing.out(Easing.ease) },
            () => {
              overlayOpacity.value = withDelay(
                800,
                withTiming(
                  0,
                  { duration: 400, easing: Easing.in(Easing.ease) },
                  (finished) => {
                    if (finished) runOnJS(fireComplete.current)();
                  }
                )
              );
            }
          );
        }
      );
      return;
    }

    // If the full stroke-draw animation has already started, toggling
    // reducedMotion back off is a no-op — don't restart the splash.
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    // Full animation path
    // Fire a single light haptic tap when the QRS spike peaks (~540 ms into draw)
    hapticTrigger.value = withDelay(
      540,
      withTiming(1, { duration: 1 }, () => {
        runOnJS(triggerQRSHaptic)(reducedMotion);
      })
    );

    // 1. Draw the heartbeat line over 1 s
    dashOffset.value = withTiming(
      0,
      { duration: 1000, easing: Easing.out(Easing.quad) },
      () => {
        // 2. Fade in wordmark
        wordmarkOpacity.value = withTiming(
          1,
          { duration: 350, easing: Easing.out(Easing.ease) },
          () => {
            // 3. Fade in tagline
            taglineOpacity.value = withTiming(
              1,
              { duration: 300, easing: Easing.out(Easing.ease) },
              () => {
                // 4. Hold 450 ms then fade everything out
                overlayOpacity.value = withDelay(
                  450,
                  withTiming(
                    0,
                    { duration: 500, easing: Easing.in(Easing.ease) },
                    (finished) => {
                      if (finished) runOnJS(fireComplete.current)();
                    }
                  )
                );
              }
            );
          }
        );
      }
    );
  }, [reducedMotion]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const ecgProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.value,
    transform: [{ translateY: wordmarkOpacity.value * 0 + (1 - wordmarkOpacity.value) * 6 }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  return (
    <Animated.View style={[styles.container, overlayStyle]} pointerEvents="none">
      {/* ECG pulse — 3-layer neon glow matching reference image */}
      <Svg width={SVG_W} height={SVG_H} viewBox="0 0 320 100" style={styles.svg}>
        {/* Layer 1: wide ambient glow */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={18}
          strokeOpacity={0.08}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={ecgProps}
        />
        {/* Layer 2: soft inner glow */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={7}
          strokeOpacity={0.32}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={ecgProps}
        />
        {/* Layer 3: bright sharp center line */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={2}
          strokeOpacity={1}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={ecgProps}
        />
      </Svg>

      {/* Brand reveal */}
      <Animated.View style={[styles.brand, wordmarkStyle]}>
        <Text style={styles.wordmark}>VITAL SYNC</Text>
      </Animated.View>

      <Animated.View style={taglineStyle}>
        <Text style={styles.tagline}>Stay in Sync.</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#060608",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  svg: {
    marginBottom: 28,
  },
  brand: {
    alignItems: "center",
    marginBottom: 8,
  },
  wordmark: {
    color: "#f0fdf4",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 10,
    textAlign: "center",
  },
  tagline: {
    color: "#57F542",
    fontSize: 14,
    fontWeight: "400",
    letterSpacing: 3,
    textAlign: "center",
    opacity: 0.75,
  },
});
