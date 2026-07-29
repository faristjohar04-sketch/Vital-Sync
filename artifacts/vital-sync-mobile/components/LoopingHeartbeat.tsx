/**
 * LoopingHeartbeat — continuously animating ECG line for the home screen.
 * Matches the AnimatedSplash look: same path, same green, loops with a
 * draw-on → hold → fade-out → invisible reset cycle.
 */

import React, { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Same ECG path as AnimatedSplash
// Full-width PQRST ECG — no horizontal segments, spans the full 320-unit viewBox
const HEARTBEAT_PATH =
  "M0,50 L30,48 L50,36 L72,50 L88,58 L103,4 L118,72 L135,50 L160,33 L195,22 L228,50 L270,48 L320,50";

const PATH_LENGTH = 500;
const CYCLE_MS = 2400; // total loop period
const DRAW_MS  = 900;  // stroke draw duration
const HOLD_MS  = 400;  // hold at full before fading
const FADE_MS  = 500;  // fade-out duration

interface Props {
  width?: number;
  opacity?: number;
}

export function LoopingHeartbeat({ width = 280, opacity = 0.30 }: Props) {
  const scale     = width / 320;
  const svgHeight = Math.round(100 * scale);

  const dashOffset      = useSharedValue(PATH_LENGTH);
  const containerOpacity = useSharedValue(0);

  useEffect(() => {
    function runCycle() {
      // ① Reset while invisible
      dashOffset.value      = PATH_LENGTH;
      containerOpacity.value = 0;

      // ② Fade in immediately
      containerOpacity.value = withTiming(opacity, {
        duration: 120,
        easing: Easing.out(Easing.ease),
      });

      // ③ Draw the heartbeat line
      dashOffset.value = withDelay(
        80,
        withTiming(0, { duration: DRAW_MS, easing: Easing.out(Easing.quad) })
      );

      // ④ After draw + hold, fade out
      const fadeDelay = 80 + DRAW_MS + HOLD_MS;
      containerOpacity.value = withDelay(
        fadeDelay,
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
        {/* Glow layer */}
        <AnimatedPath
          d={HEARTBEAT_PATH}
          stroke="#22c55e"
          strokeWidth={7}
          strokeOpacity={0.28}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
          animatedProps={pathProps}
        />
        {/* Main crisp line */}
        <AnimatedPath
          d={HEARTBEAT_PATH}
          stroke="#22c55e"
          strokeWidth={2.5}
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
