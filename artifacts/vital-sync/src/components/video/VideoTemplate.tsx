// Video Template — driven by a shared animTime MotionValue from VideoPage.

import { useRef, useEffect, useCallback, useState } from 'react';
import { motion, MotionValue, useTransform, useMotionValueEvent, animate } from 'framer-motion';
import { useVideoPlayer } from '@/lib/video';
import { AnimatePresence } from 'framer-motion';

import { Scene1 } from './video_scenes/Scene1';

const SCENE_DURATIONS = {
  main: 10000,
};

const TOTAL_DURATION_S = 10;

/** Keyframe snap points (seconds): title-in, tagline-in, fade-out */
const SNAP_POINTS: { t: number; label: string }[] = [
  { t: 2, label: 'Title in' },
  { t: 4, label: 'Tagline in' },
  { t: 9, label: 'Fade out' },
];
const SNAP_RADIUS_S = 0.25;

function snapTime(raw: number): number {
  for (const { t } of SNAP_POINTS) {
    if (Math.abs(raw - t) <= SNAP_RADIUS_S) return t;
  }
  return raw;
}

interface VideoTemplateProps {
  /** Shared timeline (0–10 s). Advances automatically; locked to scrubTime when scrubbing. */
  animTime: MotionValue<number>;
  /** null = auto-play; 0–10 = user is holding scrubber at this position */
  scrubTime: number | null;
  /** Called with new scrub position while dragging, or null on pointer-up/release. */
  onScrub: (t: number | null) => void;
  /** Two-word title for the live animation overlay. Falls back to ['Vital','Sync']. */
  titleWords?: [string, string];
  /** Tagline text for the live animation overlay. Falls back to 'Stay in Sync.' */
  tagline?: string;
  /**
   * Pixels to offset the scrubber from the bottom of the container.
   * Use this to push the scrubber above a floating overlay panel.
   * Defaults to 0.
   */
  scrubberBottomOffset?: number;
}

export default function VideoTemplate({ animTime, scrubTime, onScrub, titleWords, tagline, scrubberBottomOffset = 0 }: VideoTemplateProps) {
  const { currentScene } = useVideoPlayer({ durations: SCENE_DURATIONS });

  const barRef   = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  /** Half the rendered tooltip width — updated after each scrub position change. */
  const [tooltipHalfW, setTooltipHalfW] = useState(60); // 60px: safe initial default
  const dragging = useRef(false);

  /* ── Crossing tooltip: shown briefly when playhead crosses a keyframe during auto-play ── */
  const [crossingTooltip, setCrossingTooltip] = useState<{ label: string; t: number } | null>(null);
  const crossingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── Tick-mark flash on playhead crossing ── */
  const tickRefs  = useRef<Map<number, HTMLDivElement>>(new Map());
  const prevTimeRef = useRef(0);

  useMotionValueEvent(animTime, 'change', (t) => {
    const prev = prevTimeRef.current;
    prevTimeRef.current = t;

    // Only flash during auto-play (not while scrubbing)
    if (scrubTime !== null) return;

    for (const { t: snapT, label } of SNAP_POINTS) {
      // Forward crossing: prev was before snapT, now at or past it (within 0.4 s window)
      if (prev < snapT && t >= snapT && t - snapT < 0.4) {
        const el = tickRefs.current.get(snapT);
        if (el) {
          // Brief brighten + grow then settle back
          animate(
            el,
            {
              height: [10, 10, 7],
              backgroundColor: ['#57F542', '#57F542', 'rgba(255,255,255,0.45)'],
              boxShadow: [
                '0 0 6px rgba(87,245,66,0.9)',
                '0 0 6px rgba(87,245,66,0.9)',
                '0 0 0px rgba(87,245,66,0)',
              ],
            },
            { duration: 0.28, ease: 'easeOut' },
          );
        }

        // Show crossing tooltip for ~1 s then fade out
        if (crossingTimerRef.current) clearTimeout(crossingTimerRef.current);
        setCrossingTooltip({ label, t: snapT });
        crossingTimerRef.current = setTimeout(() => setCrossingTooltip(null), 1000);
      }
    }
  });

  /* ── Clear crossing tooltip when scrubbing starts, and on unmount ── */
  useEffect(() => {
    if (scrubTime !== null) {
      setCrossingTooltip(null);
      if (crossingTimerRef.current) {
        clearTimeout(crossingTimerRef.current);
        crossingTimerRef.current = null;
      }
    }
  }, [scrubTime]);

  useEffect(() => {
    return () => {
      if (crossingTimerRef.current) clearTimeout(crossingTimerRef.current);
    };
  }, []);

  /* ── Resolve pointer X → 0–10 s (with snap) ── */
  const timeFromClientX = useCallback((clientX: number): number => {
    const bar = barRef.current;
    if (!bar) return 0;
    const { left, width } = bar.getBoundingClientRect();
    const raw = Math.max(0, Math.min(TOTAL_DURATION_S, ((clientX - left) / width) * TOTAL_DURATION_S));
    return snapTime(raw);
  }, []);

  /* ── Pointer/mouse handlers ── */
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true;
    onScrub(timeFromClientX(e.clientX));
  }, [onScrub, timeFromClientX]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging.current) return;
    onScrub(timeFromClientX(e.clientX));
  }, [onScrub, timeFromClientX]);

  const handleMouseUp = useCallback(() => {
    if (!dragging.current) return;
    dragging.current = false;
    onScrub(null);
  }, [onScrub]);

  /* ── Measure tooltip half-width after each scrub position change ── */
  useEffect(() => {
    if (tooltipRef.current) {
      const measured = Math.ceil(tooltipRef.current.offsetWidth / 2);
      if (measured > 0) setTooltipHalfW(measured);
    }
  }, [scrubTime]);

  /* ── Global mouseup so release outside the bar still fires ── */
  useEffect(() => {
    const up = () => {
      if (!dragging.current) return;
      dragging.current = false;
      onScrub(null);
    };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, [onScrub]);

  /* ── Touch handlers ── */
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    dragging.current = true;
    onScrub(timeFromClientX(e.touches[0].clientX));
  }, [onScrub, timeFromClientX]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    onScrub(timeFromClientX(e.touches[0].clientX));
  }, [onScrub, timeFromClientX]);

  const handleTouchEnd = useCallback(() => {
    dragging.current = false;
    onScrub(null);
  }, [onScrub]);

  /* ── Playhead MotionValues (never triggers React re-render) ── */
  const fillWidth  = useTransform(animTime, (t) => `${(t / TOTAL_DURATION_S) * 100}%`);
  const thumbLeft  = useTransform(animTime, (t) => `${(t / TOTAL_DURATION_S) * 100}%`);

  const isScrubbing = scrubTime !== null;

  return (
    <div
      className="w-full h-screen overflow-hidden relative"
      style={{ backgroundColor: '#080A0D' }}
    >
      <AnimatePresence mode="popLayout">
        {currentScene === 0 && <Scene1 key="main" animTime={animTime} titleWords={titleWords} tagline={tagline} />}
      </AnimatePresence>

      {/* ── Scrubber bar ── */}
      <div
        className="absolute left-0 right-0 z-50 flex flex-col justify-end transition-[bottom] duration-200"
        style={{ height: 28, bottom: scrubberBottomOffset }}
      >
        {/* Full-height drag target */}
        <div
          ref={barRef}
          className="relative w-full flex items-center cursor-pointer select-none"
          style={{ height: 28, padding: '0 12px' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Track background */}
          <div className="relative w-full h-[3px] rounded-full bg-white/10 overflow-visible">
            {/* Filled portion — width updated via MotionValue, no re-renders */}
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                width: fillWidth,
                backgroundColor: isScrubbing ? '#57F542' : 'rgba(87,245,66,0.45)',
              }}
            />

            {/* Snap-point tick marks — clickable hit targets */}
            {SNAP_POINTS.map(({ t, label }) => {
              const pct = `${(t / TOTAL_DURATION_S) * 100}%`;
              const isActive = scrubTime !== null && Math.abs(scrubTime - t) < 0.01;
              const isCrossing = crossingTooltip?.t === t;
              return (
                <div
                  key={t}
                  title={label}
                  className="absolute flex items-center justify-center cursor-pointer"
                  style={{
                    left: pct,
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: 16,
                    height: 24,
                    zIndex: 10,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    dragging.current = true;
                    onScrub(t);
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    dragging.current = true;
                    onScrub(t);
                  }}
                >
                  {/* Visual tick mark — non-interactive, centered inside hit target */}
                  <div
                    ref={(el) => {
                      if (el) tickRefs.current.set(t, el);
                      else tickRefs.current.delete(t);
                    }}
                    style={{
                      width: 2,
                      height: isActive ? 10 : 7,
                      borderRadius: 1,
                      backgroundColor: isActive ? '#57F542' : 'rgba(255,255,255,0.45)',
                      transition: 'height 0.1s, background-color 0.1s',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Crossing tooltip — appears for ~1 s when playhead crosses this keyframe during auto-play */}
                  <AnimatePresence>
                    {isCrossing && (
                      <motion.div
                        key="crossing-tip"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -2 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="absolute bottom-full mb-3 px-2 py-0.5 rounded text-[10px] font-semibold text-[#57F542] bg-[#080A0D]/80 border border-[#57F542]/30 backdrop-blur-sm pointer-events-none whitespace-nowrap"
                        style={{ transform: 'translateX(-50%)', left: '50%' }}
                      >
                        {label}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}

            {/* Playhead thumb */}
            <motion.div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full"
              style={{
                left: thumbLeft,
                width:  isScrubbing ? 12 : 7,
                height: isScrubbing ? 12 : 7,
                backgroundColor: '#57F542',
                boxShadow: isScrubbing
                  ? '0 0 10px rgba(87,245,66,0.7), 0 0 4px rgba(87,245,66,0.9)'
                  : '0 0 4px rgba(87,245,66,0.4)',
              }}
            />
          </div>

          {/* Time label while scrubbing */}
          {isScrubbing && (() => {
            const snapLabel = SNAP_POINTS.find(({ t }) => Math.abs(scrubTime - t) < 0.01)?.label;
            return (
              <div
                ref={tooltipRef}
                className="absolute bottom-full mb-2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px] font-semibold tabular-nums text-[#57F542] bg-[#080A0D]/80 border border-[#57F542]/30 backdrop-blur-sm pointer-events-none whitespace-nowrap"
                style={{
                  // clamp ensures the tooltip center never gets closer to either edge
                  // than its own half-width, so the tooltip always stays fully on-screen.
                  // tooltipHalfW is measured from the real rendered element after each
                  // scrub position change; the initial default (60px) is intentionally
                  // conservative so the very first render is also safe.
                  left: `clamp(${tooltipHalfW}px, calc(12px + ${(scrubTime / TOTAL_DURATION_S) * 100}% * (100% - 24px) / 100), calc(100% - ${tooltipHalfW}px))`,
                }}
              >
                {scrubTime.toFixed(1)}s{snapLabel ? ` · ${snapLabel}` : ''}
              </div>
            );
          })()}
        </div>

        {/* 0s / 10s end labels */}
        <div
          className="flex justify-between pointer-events-none"
          style={{ padding: '1px 12px 4px', opacity: 0.3 }}
        >
          <span className="text-[8px] font-medium text-white tracking-widest">0s</span>
          <span className="text-[8px] font-medium text-white tracking-widest">10s</span>
        </div>
      </div>
    </div>
  );
}
