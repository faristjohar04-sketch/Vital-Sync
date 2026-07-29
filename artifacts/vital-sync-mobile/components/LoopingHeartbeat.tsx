/**
 * LoopingHeartbeat — continuously animating ECG line for the home screen.
 * Same authentic PQRST path and 3-layer neon glow as AnimatedSplash.
 * Cycle: draw-on → hold → fade-out → invisible reset.
 *
 * When the user has Reduce Motion enabled the component renders the full
 * completed path statically (no loop, no animation).
 */

import React, { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Authentic ECG: flat baseline → P wave → QRS complex → T wave → flat baseline
const ECG_PATH =
  "M0,50 L90,50 L105,38 L120,50 L130,58 L145,3 L160,82 L175,50 L185,50 L200,28 L225,50 L320,50";

const PATH_LENGTH = 550;
const DRAW_MS  = 1000;
const HOLD_MS  = 500;
const FADE_MS  = 500;
const CYCLE_MS = DRAW_MS + HOLD_MS + FADE_MS + 200; // ~2200 ms

interface Props {
  width?: number;
  opacity?: number;
}

export function LoopingHeartbeat({ width = 320, opacity = 0.30 }: Props) {
  const reducedMotion = useReducedMotion();
  const svgHeight = Math.round(width * (100 / 320));

  const dashOffset       = useSharedValue(PATH_LENGTH);
  const containerOpacity = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      // Static display: full path visible at the requested opacity, no loop.
      dashOffset.value       = 0;
      containerOpacity.value = opacity;
      return;
    }

    function runCycle() {
      dashOffset.value       = PATH_LENGTH;
      containerOpacity.value = 0;

      // Fade container in
      containerOpacity.value = withTiming(opacity, {
        duration: 120,
        easing: Easing.out(Easing.ease),
      });

      // Draw the line
      dashOffset.value = withDelay(
        80,
        withTiming(0, { duration: DRAW_MS, easing: Easing.out(Easing.quad) })
      );

      // Fade out after hold
      containerOpacity.value = withDelay(
        80 + DRAW_MS + HOLD_MS,
        withTiming(0, { duration: FADE_MS, easing: Easing.in(Easing.ease) })
      );
    }

    runCycle();
    const id = setInterval(runCycle, CYCLE_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  return (
    <Animated.View style={[{ alignItems: "center" }, containerStyle]}>
      <Svg width={width} height={svgHeight} viewBox="0 0 320 100">
        {/* Wide ambient glow */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={18}
          strokeOpacity={0.07}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={pathProps}
        />
        {/* Soft inner glow */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={7}
          strokeOpacity={0.28}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={pathProps}
        />
        {/* Sharp center line */}
        <AnimatedPath
          d={ECG_PATH}
          stroke="#57F542"
          strokeWidth={2}
          strokeOpacity={1}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={pathProps}
        />
      </Svg>
    </Animated.View>
  );
}
