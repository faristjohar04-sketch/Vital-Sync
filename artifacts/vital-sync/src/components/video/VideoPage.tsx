/**
 * VideoPage — wraps VideoTemplate with a floating export button.
 * Owns the single animTime MotionValue that drives all scene animations,
 * so scrubbing and resuming are seamless with no restarts.
 */

import { useState, useCallback, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import { useMotionValue } from 'framer-motion';
import { Download, Loader2, CheckCircle2, AlertCircle, ChevronUp, ChevronDown } from 'lucide-react';
import VideoTemplate from './VideoTemplate';
import { exportPulseVideo, loadImage, renderFrame, pickMimeType } from '@/lib/video/canvasExporter';
import { DEFAULT_TAGLINE, DEFAULT_TITLE_WORDS } from './videoConstants';

/** Derive the container extension from the same MIME-selection logic the exporter uses. */
function detectContainer(): 'mp4' | 'webm' | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const mime = pickMimeType();
  if (!mime) return null;
  return mime.startsWith('video/mp4') ? 'mp4' : 'webm';
}

type ExportState = 'idle' | 'exporting' | 'done' | 'error';
type Format = 'landscape' | 'portrait';

const FORMAT_CONFIG: Record<Format, { width: number; height: number; label: string; dims: string; baseName: string }> = {
  landscape: { width: 1920, height: 1080, label: 'Landscape 16:9', dims: '1920 × 1080', baseName: 'vital-sync-pulse-landscape' },
  portrait:  { width: 1080, height: 1920, label: 'Portrait 9:16',  dims: '1080 × 1920', baseName: 'vital-sync-pulse-portrait'  },
};

const TOTAL_DURATION_S = 10;

// DEFAULT_TAGLINE is imported from videoConstants — single source of truth.

export default function VideoPage() {
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress]       = useState(0);
  const [errorMsg, setErrorMsg]       = useState('');
  const [format, setFormat]           = useState<Format>('landscape');
  const [container, setContainer]     = useState<'mp4' | 'webm'>('mp4');

  /** Custom branding fields — initialised from localStorage */
  const [word1, setWord1]     = useState(() => localStorage.getItem('vsBrandWord1')   ?? DEFAULT_TITLE_WORDS[0]);
  const [word2, setWord2]     = useState(() => localStorage.getItem('vsBrandWord2')   ?? DEFAULT_TITLE_WORDS[1]);
  const [tagline, setTagline] = useState(() => localStorage.getItem('vsBrandTagline') ?? DEFAULT_TAGLINE);

  /** Persist branding fields to localStorage whenever they change. */
  useEffect(() => { localStorage.setItem('vsBrandWord1',   word1);   }, [word1]);
  useEffect(() => { localStorage.setItem('vsBrandWord2',   word2);   }, [word2]);
  useEffect(() => { localStorage.setItem('vsBrandTagline', tagline); }, [tagline]);

  const handleResetBranding = useCallback(() => {
    localStorage.removeItem('vsBrandWord1');
    localStorage.removeItem('vsBrandWord2');
    localStorage.removeItem('vsBrandTagline');
    setWord1(DEFAULT_TITLE_WORDS[0]);
    setWord2(DEFAULT_TITLE_WORDS[1]);
    setTagline(DEFAULT_TAGLINE);
  }, []);

  // ── Single timeline source of truth ─────────────────────────────────────────
  /**
   * animTime drives ALL scene animations.
   * • Not scrubbing: advances at wall-clock speed, loops at 10 s.
   * • Scrubbing: locked to the scrubber position.
   * Using a MotionValue means scene components update without React re-renders.
   */
  const animTime = useMotionValue(0);

  /** scrubTime as a ref so the rAF loop always sees the latest value. */
  const scrubTimeRef = useRef<number | null>(null);
  const [scrubTime, _setScrubTime] = useState<number | null>(null);

  const setScrubTime = useCallback((t: number | null) => {
    scrubTimeRef.current = t;
    _setScrubTime(t);
  }, []);

  /** Drive animTime from a single rAF loop (mounted once). */
  useEffect(() => {
    let rafId: number;
    let lastNow: number | null = null;

    function tick(now: number) {
      const scrub = scrubTimeRef.current;
      if (scrub !== null) {
        // Scrub mode: lock to scrubber position
        animTime.set(scrub);
        lastNow = null; // re-anchor when scrub ends so there's no time jump
      } else {
        // Play mode: advance clock continuously, loop at 10 s
        if (lastNow === null) lastNow = now;
        const delta = (now - lastNow) / 1000;
        lastNow = now;
        animTime.set((animTime.get() + delta) % TOTAL_DURATION_S);
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animTime]); // runs once on mount

  const handleScrub = useCallback((t: number | null) => {
    setScrubTime(t);
    // Immediately paint the scrubbed frame into the portrait thumbnail so
    // there is zero perceptible lag between dragging and the canvas updating.
    if (t !== null && format === 'portrait') {
      const canvas = thumbRef.current;
      const img    = thumbImgRef.current;
      if (canvas && img) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const words: [string, string] = [word1 || DEFAULT_TITLE_WORDS[0], word2 || DEFAULT_TITLE_WORDS[1]];
          const tag = tagline || DEFAULT_TAGLINE;
          renderFrame(ctx, img, t, 1080, 1920, words, tag);
        }
      }
    }
  }, [setScrubTime, format, word1, word2, tagline]);

  // ── Export panel height measurement ─────────────────────────────────────────
  /** Ref attached to the export overlay div so we can measure its height. */
  const exportPanelRef = useRef<HTMLDivElement>(null);
  const [exportPanelHeight, setExportPanelHeight] = useState(0);

  useLayoutEffect(() => {
    const el = exportPanelRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      // bottom-10 = 40px gap between panel bottom and viewport bottom, plus 8px breathing room
      setExportPanelHeight(Math.ceil(entry.contentRect.height) + 40 + 8);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Viewport height (for scrubber guard on short windows) ────────────────────
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ── Compact panel mode (auto-collapse on short viewports) ────────────────────
  /**
   * Below 500 px the branding inputs and format selector auto-hide so the
   * animation and scrubber remain fully visible.  The user can still reveal
   * the full panel via the expand toggle.
   *
   * The user's explicit preference is stored in localStorage under
   * `vsExportPanelCollapsed`.  When a preference exists it wins over the
   * auto-detect default, and viewport-resize auto-collapse is suppressed.
   */
  const SHORT_VIEWPORT_PX = 500;
  const LS_KEY = 'vsExportPanelCollapsed';

  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(() => {
    const stored = localStorage.getItem(LS_KEY);
    if (stored !== null) return stored === 'true';
    return window.innerHeight < SHORT_VIEWPORT_PX;
  });

  /** Track whether the user has explicitly set a preference. */
  const [hasManualPref, setHasManualPref] = useState<boolean>(
    () => localStorage.getItem(LS_KEY) !== null,
  );

  /** Persist explicit user toggle to localStorage. */
  const handleTogglePanel = useCallback(() => {
    setPanelCollapsed((c) => {
      const next = !c;
      localStorage.setItem(LS_KEY, String(next));
      setHasManualPref(true);
      return next;
    });
  }, []);

  /**
   * Auto-collapse only fires when the user has not set a manual preference,
   * so a deliberate choice is never silently overridden on resize.
   */
  useEffect(() => {
    if (hasManualPref) return;
    setPanelCollapsed(viewportHeight < SHORT_VIEWPORT_PX);
  }, [viewportHeight, hasManualPref]);

  /**
   * Cap the offset so the scrubber never rises above 60% of the viewport height.
   * On very short windows this prevents the scrubber from being pushed into or
   * above the animation area while the export panel compresses gracefully below.
   */
  const scrubberBottomOffset = Math.min(exportPanelHeight, viewportHeight * 0.6);

  // ── Portrait thumbnail ───────────────────────────────────────────────────────
  const thumbRef    = useRef<HTMLCanvasElement>(null);
  const thumbImgRef = useRef<HTMLImageElement | null>(null);
  const thumbRafRef = useRef<number>(0);

  useEffect(() => {
    if (format !== 'portrait') {
      cancelAnimationFrame(thumbRafRef.current);
      thumbRafRef.current = 0;
      return;
    }

    const canvas = thumbRef.current;
    if (!canvas) return;
    canvas.width  = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const TARGET_MS = 1000 / 12; // ~12 fps
    let lastDraw = 0;

    function loop(now: number) {
      if (now - lastDraw >= TARGET_MS) {
        lastDraw = now;
        // Read animTime directly — always current, no closure staleness
        const t    = animTime.get();
        const img  = thumbImgRef.current;
        const words: [string, string] = [word1 || DEFAULT_TITLE_WORDS[0], word2 || DEFAULT_TITLE_WORDS[1]];
        const tag  = tagline || DEFAULT_TAGLINE;
        if (img) renderFrame(ctx!, img, t, 1080, 1920, words, tag);
      }
      thumbRafRef.current = requestAnimationFrame(loop);
    }

    function startLoop() {
      cancelAnimationFrame(thumbRafRef.current);
      thumbRafRef.current = requestAnimationFrame(loop);
    }

    let cancelled = false;

    if (thumbImgRef.current) {
      startLoop();
    } else {
      loadImage(`${import.meta.env.BASE_URL}heartbeat.png`)
        .then((img) => {
          thumbImgRef.current = img;
          if (!cancelled) startLoop();
        })
        .catch(() => {/* non-critical */});
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(thumbRafRef.current);
      thumbRafRef.current = 0;
    };
  // Re-run when format or branding changes.
  // animTime is a stable MotionValue ref; word1/word2/tagline are read fresh
  // each frame inside the loop, so we restart the loop when they change.
  }, [format, word1, word2, tagline, animTime]);

  // ── Export ───────────────────────────────────────────────────────────────────
  const detectedContainer = useMemo(() => detectContainer(), []);
  const exportLabel = detectedContainer ? detectedContainer.toUpperCase() : 'Video';

  const handleExport = useCallback(async () => {
    if (exportState === 'exporting') return;
    setExportState('exporting');
    setProgress(0);
    setErrorMsg('');

    const { width, height } = FORMAT_CONFIG[format];

    /** Slugify: lowercase, spaces → hyphens, strip non-alphanumeric (except hyphens). */
    const slugify = (s: string) =>
      s.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');

    const slug1 = slugify(word1.trim()) || 'vital';
    const slug2 = slugify(word2.trim()) || 'sync';
    const baseName = `${slug1}-${slug2}-pulse-${format}`;

    try {
      const result = await exportPulseVideo(
        {
          width,
          height,
          fps: 30,
          onProgress: setProgress,
          titleWords: [word1.trim() || DEFAULT_TITLE_WORDS[0], word2.trim() || DEFAULT_TITLE_WORDS[1]],
          tagline: tagline.trim() || DEFAULT_TAGLINE,
        },
        baseName,
      );

      setContainer(result.container);

      const url = URL.createObjectURL(result.blob);
      const a   = document.createElement('a');
      a.href     = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10_000);

      setExportState('done');
      setTimeout(() => setExportState('idle'), 4000);
    } catch (err: any) {
      console.error('Export failed:', err);
      setErrorMsg(err?.message ?? 'Export failed');
      setExportState('error');
      setTimeout(() => setExportState('idle'), 4000);
    }
  }, [exportState, format, word1, word2, tagline]);

  const pct = Math.round(progress * 100);
  const cfg = FORMAT_CONFIG[format];

  /** Slugify helper — same logic used in handleExport. */
  const slugify = useCallback(
    (s: string) =>
      s.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''),
    [],
  );

  /** Live filename preview — updates as word1/word2/format/container change. */
  const previewFilename = useMemo(() => {
    const slug1 = slugify(word1.trim()) || 'vital';
    const slug2 = slugify(word2.trim()) || 'sync';
    const ext   = detectedContainer ?? 'mp4';
    return `${slug1}-${slug2}-pulse-${format}.${ext}`;
  }, [word1, word2, format, detectedContainer, slugify]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080A0D]">
      {/* Live animation + scrubber */}
      <VideoTemplate
        animTime={animTime}
        scrubTime={scrubTime}
        onScrub={handleScrub}
        titleWords={[word1 || DEFAULT_TITLE_WORDS[0], word2 || DEFAULT_TITLE_WORDS[1]]}
        tagline={tagline || DEFAULT_TAGLINE}
        scrubberBottomOffset={scrubberBottomOffset}
      />

      {/* Portrait preview thumbnail */}
      <div
        className={[
          'absolute bottom-10 right-6 z-40 flex flex-col items-center gap-1.5 transition-all duration-300',
          format === 'portrait' ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none',
        ].join(' ')}
        aria-hidden={format !== 'portrait'}
      >
        <p className="text-[9px] font-semibold tracking-widest uppercase text-white/30">9:16 Preview</p>
        <div
          className="rounded-xl overflow-hidden border border-white/10 shadow-[0_0_20px_rgba(87,245,66,0.12)]"
          style={{ width: 77, height: 137 }}
        >
          <canvas ref={thumbRef} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
      </div>

      {/* Export overlay — bottom-center */}
      <div
        ref={exportPanelRef}
        data-testid="export-panel"
        className="absolute bottom-10 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-3"
      >

        {/* Branding inputs */}
        {(exportState === 'idle' || exportState === 'done') && !panelCollapsed && (
          <div className="flex flex-col gap-2 w-72 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <p className="text-[9px] font-semibold tracking-widest uppercase text-white/30">
                App Branding
              </p>
              <button
                onClick={handleResetBranding}
                className="text-[9px] font-semibold tracking-widest uppercase text-white/25 hover:text-white/50 transition-colors"
              >
                Reset
              </button>
            </div>
            <div className="flex gap-2">
              <div className="flex-1 flex flex-col gap-1">
                <label className="text-[9px] font-semibold tracking-widest uppercase text-white/30">Word 1</label>
                <input
                  type="text"
                  value={word1}
                  onChange={(e) => setWord1(e.target.value)}
                  placeholder="Vital"
                  maxLength={16}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm font-bold placeholder-white/20 focus:outline-none focus:border-[#57F542]/50 focus:bg-white/8 transition-colors"
                />
              </div>
              <div className="flex-1 flex flex-col gap-1">
                <label className="text-[9px] font-semibold tracking-widest uppercase text-[#57F542]/60">
                  Word 2 <span className="text-[#57F542]">·</span>
                </label>
                <input
                  type="text"
                  value={word2}
                  onChange={(e) => setWord2(e.target.value)}
                  placeholder="Sync"
                  maxLength={16}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#57F542]/5 border border-[#57F542]/20 text-[#57F542] text-sm font-bold placeholder-[#57F542]/25 focus:outline-none focus:border-[#57F542]/50 focus:bg-[#57F542]/10 transition-colors"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-semibold tracking-widest uppercase text-white/30">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="STAY IN SYNC."
                maxLength={40}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/80 text-xs font-medium placeholder-white/20 focus:outline-none focus:border-[#57F542]/50 focus:bg-white/8 transition-colors tracking-widest"
              />
            </div>
          </div>
        )}

        {/* Format selector */}
        {(exportState === 'idle' || exportState === 'done') && !panelCollapsed && (
          <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
            {(Object.keys(FORMAT_CONFIG) as Format[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormat(f)}
                className={[
                  'px-4 py-1.5 rounded-lg text-xs font-semibold tracking-wide uppercase transition-all duration-200',
                  format === f
                    ? 'bg-[#57F542]/20 text-[#57F542] border border-[#57F542]/40'
                    : 'text-white/40 hover:text-white/70',
                ].join(' ')}
              >
                {FORMAT_CONFIG[f].label}
              </button>
            ))}
          </div>
        )}

        {/* Export button + inline expand toggle (compact mode) */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exportState === 'exporting'}
            aria-label={`Export pulse animation as ${exportLabel}`}
            className={[
              'flex items-center gap-2.5 px-6 py-3 rounded-2xl font-bold text-sm tracking-wide uppercase transition-all duration-200 border backdrop-blur-md',
              exportState === 'idle'
                ? 'bg-[#57F542]/10 border-[#57F542]/30 text-[#57F542] hover:bg-[#57F542]/20 hover:border-[#57F542]/60 hover:shadow-[0_0_24px_rgba(87,245,66,0.25)]'
                : exportState === 'exporting'
                ? 'bg-[#57F542]/8 border-[#57F542]/20 text-[#57F542]/60 cursor-not-allowed'
                : exportState === 'done'
                ? 'bg-[#57F542]/15 border-[#57F542]/40 text-[#57F542]'
                : 'bg-red-500/10 border-red-500/30 text-red-400',
            ].join(' ')}
          >
            {exportState === 'idle'      && <><Download    className="w-4 h-4" /> Export {exportLabel}</>}
            {exportState === 'exporting' && <><Loader2      className="w-4 h-4 animate-spin" /> Rendering… {pct}%</>}
            {exportState === 'done'      && <><CheckCircle2 className="w-4 h-4" /> Downloaded</>}
            {exportState === 'error'     && <><AlertCircle  className="w-4 h-4" /> Failed — try again</>}
          </button>

          {/* Expand / collapse toggle — always visible so users can reveal the full panel */}
          {(exportState === 'idle' || exportState === 'done') && (
            <button
              onClick={handleTogglePanel}
              aria-label={panelCollapsed ? 'Expand export options' : 'Collapse export options'}
              title={panelCollapsed ? 'Show branding & format options' : 'Hide branding & format options'}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-white/40 hover:text-white/70 hover:bg-white/10 transition-all duration-200 backdrop-blur-md"
            >
              {panelCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Progress bar */}
        {exportState === 'exporting' && (
          <div className="w-56 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#57F542] rounded-full transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        {/* Error detail — line-clamp-2 bounds height so the panel never grows
            tall enough to push the Export button above the bottom anchor. */}
        {exportState === 'error' && errorMsg && (
          <p className="text-xs text-red-400/70 max-w-xs text-center line-clamp-2">{errorMsg}</p>
        )}

        {/* Filename preview — always shown during export so the user can see
            what file is being written even when the panel is auto-collapsed. */}
        {(exportState === 'exporting' ||
          ((exportState === 'idle' || exportState === 'done') && !panelCollapsed)) && (
          <p className="text-[10px] font-mono text-white/35 tracking-wide">
            {previewFilename}
          </p>
        )}

        {/* Helper text */}
        {exportState === 'idle' && !panelCollapsed && (
          <p className="text-[10px] font-medium text-white/25 tracking-widest uppercase">
            {cfg.dims} · 10 seconds · 30 fps
          </p>
        )}
        {exportState === 'exporting' && (
          <p
            data-testid="export-countdown"
            className="text-[10px] font-medium text-white/25 tracking-widest uppercase"
          >
            Rendering {pct < 100 ? `${10 - Math.round(pct / 10)}s remaining…` : 'finishing…'}
          </p>
        )}
      </div>
    </div>
  );
}
