/**
 * LoopingHeartbeat — premium ECG background for auth screens & home.
 *
 * Matches the web HeartbeatLine pattern exactly:
 *   • Permanent dim ghost track (always visible — like web's background heartbeat.png)
 *   • Smooth left-to-right scan via withRepeat + linear Easing (no container opacity cycling)
 *   • 3-layer neon glow on the sweep line
 *   • Instant reset between sweeps — no visible gap
 */

import React, { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Authentic PQRST ECG with baselines — matches AnimatedSplash exactly
const ECG_PATH =
  "M0,50 L90,50 L105,38 L120,50 L130,58 L145,3 L160,82 L175,50 L185,50 L200,28 L225,50 L320,50";
const PATH_LENGTH = 550;
const SWEEP_MS = 2200; // one full left-to-right pass

interface Props {
  /** Rendered pixel width; SVG height scales from 320×100 viewBox ratio */
  width?: number;
  /**
   * Opacity of the bright sweep layers (0–1).
   * Home screen default: 0.30  |  Auth background: 0.20
   */
  opacity?: number;
  /**
   * Opacity of the always-on ghost track (0–1).
   * Keeps the line subtly present between sweeps, like the web's dim background.
   */
  trackOpacity?: number;
}

export function LoopingHeartbeat({
  width = 320,
  opacity = 0.30,
  trackOpacity = 0.05,
}: Props) {
  const svgHeight = Math.round(width * (100 / 320));
  const reducedMotion = useReducedMotion();
  // Start fully drawn (offset=0) when motion is reduced; otherwise hidden ready to sweep.
  const dashOffset = useSharedValue(reducedMotion ? 0 : PATH_LENGTH);

  useEffect(() => {
    if (reducedMotion) {
      // Static render — show the complete line, no sweep animation.
      dashOffset.value = 0;
      return;
    }
    // Linear infinite sweep — instant reset between passes (1 frame, invisible)
    dashOffset.value = withRepeat(
      withTiming(0, { duration: SWEEP_MS, easing: Easing.linear }),
      -1,
      false
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  return (
    <Svg width={width} height={svgHeight} viewBox="0 0 320 100">
      {/* Ghost track — always on, very dim (web's background heartbeat.png equivalent) */}
      <Path
        d={ECG_PATH}
        stroke="#57F542"
        strokeWidth={1.5}
        strokeOpacity={trackOpacity}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Wide ambient glow — sweeps with the line */}
      <AnimatedPath
        d={ECG_PATH}
        stroke="#57F542"
        strokeWidth={18}
        strokeOpacity={opacity * 0.22}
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
        strokeOpacity={opacity * 0.55}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
        animatedProps={pathProps}
      />

      {/* Sharp bright center line */}
      <AnimatedPath
        d={ECG_PATH}
        stroke="#57F542"
        strokeWidth={2}
        strokeOpacity={opacity}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[PATH_LENGTH, PATH_LENGTH]}
        animatedProps={pathProps}
      />
    </Svg>
  );
}
