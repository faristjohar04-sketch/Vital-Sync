import React from 'react';
import { motion, MotionValue, useTransform } from 'framer-motion';
import { HeartbeatLine } from './HeartbeatLine';
import { DEFAULT_TAGLINE, DEFAULT_TITLE_WORDS } from '../videoConstants';

interface Scene1Props {
  /** 0–10 s timeline driven externally. When scrubbing, locked to scrub position. */
  animTime: MotionValue<number>;
  /** Two-word title split; falls back to ['Vital', 'Sync'] when omitted. */
  titleWords?: [string, string];
  /** Tagline text; falls back to 'Stay in Sync.' when omitted. */
  tagline?: string;
}

/**
 * Minimum title font size in vw.  Set to 4.5 — the value reached at 24 combined
 * characters — so the last scaling segment (24–32 chars) no longer shrinks the
 * title further.  At the supported maximum (32 chars / 16+16) the title was
 * reaching 4.0 vw (~43 px on a 1080 px-wide viewport), which is visibly small.
 *
 * Exported so unit tests can assert against the exact floor without hard-coding it.
 */
export const TITLE_MIN_VW = 4.5;

/**
 * Returns a vw font-size string that scales down when the combined character
 * count of both title words grows beyond a comfortable threshold.
 * word1 + word2 max combined = 32 chars (maxLength 16 each).
 * Never returns a value below TITLE_MIN_VW (4.5 vw).
 *
 * Exported so unit tests can verify the floor for every possible word-length pair.
 */
export function titleFontSize(w1: string, w2: string): string {
  const len = w1.length + w2.length;
  // Smooth linear interpolation between breakpoints, floored at TITLE_MIN_VW
  if (len <= 10) return '7vw';
  if (len <= 16) return `${Math.max(TITLE_MIN_VW, 7 - (len - 10) * (1.5 / 6)).toFixed(2)}vw`; // 7 → 5.5
  if (len <= 24) return `${Math.max(TITLE_MIN_VW, 5.5 - (len - 16) * (1.0 / 8)).toFixed(2)}vw`; // 5.5 → 4.5
  return `${TITLE_MIN_VW.toFixed(2)}vw`; // floor: no further shrinkage past 24 chars
}

/**
 * Minimum tagline font size in vw.  Set to 1.5 — the value reached at 28 chars,
 * which is the midpoint of the scaling range.  Without this floor the second
 * scaling segment (28–40 chars) shrinks the tagline to ~1.2 vw (~13 px on a
 * 1080 px-wide canvas), which is illegible on export.  The floor ensures that
 * taglines longer than 28 characters stop shrinking and hold at 1.5 vw.
 *
 * Exported so unit tests can assert against the exact floor without
 * hard-coding it.
 */
export const TAGLINE_MIN_VW = 1.5;

/**
 * Returns a vw font-size string for the tagline that scales down for longer strings.
 * Tagline maxLength = 40 chars.
 * Never returns a value below TAGLINE_MIN_VW (1.5 vw).
 *
 * Exported so unit tests can verify the floor for every possible tagline length.
 */
export function taglineFontSize(text: string): string {
  const len = text.length;
  if (len <= 15) return '2vw';
  if (len <= 28) return `${Math.max(TAGLINE_MIN_VW, 2 - (len - 15) * (0.5 / 13)).toFixed(2)}vw`; // 2 → 1.5
  return `${TAGLINE_MIN_VW.toFixed(2)}vw`; // floor: no further shrinkage past 28 chars
}

/**
 * Scene1 — all animated values derived from animTime via useTransform.
 * No internal framer-motion animate loops; the component never re-renders
 * on timeline ticks, and scrubbing / resuming are seamless.
 */
export function Scene1({ animTime, titleWords, tagline }: Scene1Props) {
  const word1 = titleWords?.[0] || DEFAULT_TITLE_WORDS[0];
  const word2 = titleWords?.[1] || DEFAULT_TITLE_WORDS[1];
  const taglineText = tagline || DEFAULT_TAGLINE;
  // Normalised progress 0 → 1
  const p = useTransform(animTime, (t) => t / 10);

  // ── Title wrapper: opacity, translateY, scale ──
  // Keyframes over the 10 s clip (times as fraction of total)
  // [0s, 2s, 3s, 9s, 10s] → [0, 0.2, 0.3, 0.9, 1]
  const titleOpacity = useTransform(p, [0, 0.2, 0.3, 0.9, 1], [0, 0, 1, 1, 0]);
  const titleY       = useTransform(p, [0, 0.2, 0.3, 0.9, 1], [20, 20, 0, 0, -20]);
  const titleScale   = useTransform(p, [0, 0.2, 0.3, 0.9, 1], [0.95, 0.95, 1, 1, 1.05]);

  // ── Tagline: opacity, translateY ──
  // [0s, 3s, 4s, 9s, 10s] → [0, 0.3, 0.4, 0.9, 1]
  const tagOpacity = useTransform(p, [0, 0.3, 0.4, 0.9, 1], [0, 0, 1, 1, 0]);
  const tagY       = useTransform(p, [0, 0.3, 0.4, 0.9, 1], [10, 10, 0, 0, -10]);

  // Ambient glow pulse still uses a framer-motion loop; it's decorative and
  // doesn't need to be seekable.
  return (
    <div
      data-testid="scene1-frame"
      className="absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-[#080A0D] overflow-hidden"
    >

      {/* Background ambient glow */}
      <motion.div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(87,245,66,0.05)_0%,transparent_60%)]"
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Dark Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(8,10,13,0.8)_100%)] z-10 pointer-events-none" />

      <HeartbeatLine animTime={animTime} />

      {/* Foreground content — driven by animTime MotionValues */}
      <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none pt-[25vh]">
        <motion.div
          className="flex flex-col items-center"
          style={{
            opacity: titleOpacity,
            y: titleY,
            scale: titleScale,
          }}
        >
          <h1
            className="text-white font-black tracking-[0.2em] leading-none mb-2 uppercase drop-shadow-lg whitespace-nowrap"
            style={{ fontFamily: 'Outfit, sans-serif', fontSize: titleFontSize(word1, word2) }}
          >
            {word1}
            <span
              className="text-[#57F542] ml-[2vw]"
              style={{ textShadow: '0 0 20px rgba(87,245,66,0.4)' }}
            >
              {word2}
            </span>
          </h1>

          <motion.p
            data-testid="scene1-tagline"
            className="max-w-full overflow-hidden whitespace-nowrap text-[#57F542]/70 font-medium tracking-[0.3em] uppercase mt-4"
            style={{ opacity: tagOpacity, y: tagY, fontSize: taglineFontSize(taglineText) }}
          >
            {taglineText}
          </motion.p>
        </motion.div>
      </div>

      {/* Noise Texture Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
