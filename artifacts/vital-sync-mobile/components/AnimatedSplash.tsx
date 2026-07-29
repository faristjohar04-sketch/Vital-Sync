import React, { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path, Text as SvgText } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedSvgText = Animated.createAnimatedComponent(SvgText);

const { width, height } = Dimensions.get("window");

// ECG-style heartbeat path centred in a 320×100 viewBox
const HEARTBEAT_PATH =
  "M0,50 L60,50 L72,50 L80,20 L88,80 L96,10 L104,90 L112,50 L124,50 L136,38 L148,62 L160,50 L320,50";

const PATH_LENGTH = 520; // slightly over-estimated; dashoffset starts here

interface Props {
  onComplete: () => void;
}

export function AnimatedSplash({ onComplete }: Props) {
  // 0 → hidden overlay, 1 → fully visible
  const overlayOpacity = useSharedValue(1);

  // Stroke draw-on: dashoffset goes PATH_LENGTH → 0
  const dashOffset = useSharedValue(PATH_LENGTH);

  // Wordmark fade-in
  const wordmarkOpacity = useSharedValue(0);

  useEffect(() => {
    // 1. Draw the heartbeat line over 900 ms
    dashOffset.value = withTiming(
      0,
      { duration: 900, easing: Easing.out(Easing.quad) },
      () => {
        // 2. Fade in the wordmark over 400 ms
        wordmarkOpacity.value = withTiming(
          1,
          { duration: 400, easing: Easing.out(Easing.ease) },
          () => {
            // 3. Hold for 400 ms, then fade the whole overlay out
            overlayOpacity.value = withDelay(
              400,
              withTiming(
                0,
                { duration: 500, easing: Easing.in(Easing.ease) },
                (finished) => {
                  if (finished) runOnJS(onComplete)();
                }
              )
            );
          }
        );
      }
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const heartbeatProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  const wordmarkProps = useAnimatedProps(() => ({
    opacity: wordmarkOpacity.value,
  }));

  return (
    <Animated.View style={[styles.container, overlayStyle]} pointerEvents="none">
      {/* Heartbeat line */}
      <Svg
        width={320}
        height={100}
        viewBox="0 0 320 100"
        style={styles.svg}
      >
        {/* Glow layer – slightly wider, lower opacity */}
        <AnimatedPath
          d={HEARTBEAT_PATH}
          stroke="#22c55e"
          strokeWidth={6}
          strokeOpacity={0.25}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={heartbeatProps}
        />
        {/* Main line */}
        <AnimatedPath
          d={HEARTBEAT_PATH}
          stroke="#22c55e"
          strokeWidth={2.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={heartbeatProps}
        />
      </Svg>

      {/* Wordmark */}
      <Svg width={260} height={48} viewBox="0 0 260 48" style={styles.wordmark}>
        <AnimatedSvgText
          x="130"
          y="36"
          textAnchor="middle"
          fontSize="28"
          fontWeight="700"
          letterSpacing="8"
          fill="#f0fdf4"
          animatedProps={wordmarkProps}
        >
          VITAL SYNC
        </AnimatedSvgText>
      </Svg>

      {/* Tagline */}
      <Svg width={260} height={24} viewBox="0 0 260 24" style={styles.tagline}>
        <AnimatedSvgText
          x="130"
          y="16"
          textAnchor="middle"
          fontSize="11"
          fontWeight="400"
          letterSpacing="3"
          fill="#86efac"
          animatedProps={wordmarkProps}
        >
          LIVE YOUR BEST
        </AnimatedSvgText>
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#090910",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  svg: {
    marginBottom: 16,
  },
  wordmark: {
    marginBottom: 4,
  },
  tagline: {},
});
