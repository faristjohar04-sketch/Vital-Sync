/**
 * VideoPage — wraps VideoTemplate with a floating export button.
 * The export button triggers a canvas-based re-render of the animation
 * and downloads the result as a video file named vital-sync-pulse.mp4.
 */

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Download, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import VideoTemplate from './VideoTemplate';
import { exportPulseVideo, loadImage, renderFrame } from '@/lib/video/canvasExporter';

/** Detect the container this browser will actually produce. */
function detectContainer(): 'mp4' | 'webm' | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const mp4Candidates = ['video/mp4;codecs=avc1.42E01E', 'video/mp4'];
  for (const t of mp4Candidates) if (MediaRecorder.isTypeSupported(t)) return 'mp4';
  const webmCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (const t of webmCandidates) if (MediaRecorder.isTypeSupported(t)) return 'webm';
  return null;
}

type ExportState = 'idle' | 'exporting' | 'done' | 'error';
type Format = 'landscape' | 'portrait';

const FORMAT_CONFIG: Record<Format, { width: number; height: number; label: string; dims: string; baseName: string }> = {
  landscape: { width: 1920, height: 1080, label: 'Landscape 16:9', dims: '1920 × 1080', baseName: 'vital-sync-pulse-landscape' },
  portrait:  { width: 1080, height: 1920, label: 'Portrait 9:16',  dims: '1080 × 1920', baseName: 'vital-sync-pulse-portrait'  },
};

export default function VideoPage() {
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress]       = useState(0);
  const [errorMsg, setErrorMsg]       = useState('');
  const [format, setFormat]           = useState<Format>('landscape');
  /** Actual container resolved after export — 'mp4' | 'webm' */
  const [container, setContainer]     = useState<'mp4' | 'webm'>('mp4');

  /** Custom branding fields */
  const [word1, setWord1]     = useState('Vital');
  const [word2, setWord2]     = useState('Sync');
  const [tagline, setTagline] = useState('STAY IN SYNC.');

  /** Portrait thumbnail canvas ref */
  const thumbRef    = useRef<HTMLCanvasElement>(null);
  /** Cached heartbeat image so we only fetch it once */
  const thumbImgRef = useRef<HTMLImageElement | null>(null);
  /** Active rAF handle — 0 means no loop running */
  const thumbRafRef = useRef<number>(0);

  useEffect(() => {
    // Stop any running loop immediately when leaving portrait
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

    // Capture branding at loop-start time (effect re-runs on changes)
    const words: [string, string] = [word1 || 'Vital', word2 || 'Sync'];
    const tag = tagline || 'STAY IN SYNC.';

    const TARGET_MS = 1000 / 12; // ~12 fps
    let animStart: number | null = null;
    let lastDraw = 0;

    function loop(now: number) {
      if (animStart === null) animStart = now;
      if (now - lastDraw >= TARGET_MS) {
        lastDraw = now;
        const t = ((now - animStart) / 1000) % 10; // 10 s loop
        const img = thumbImgRef.current;
        if (img) renderFrame(ctx!, img, t, 1080, 1920, words, tag);
      }
      thumbRafRef.current = requestAnimationFrame(loop);
    }

    function startLoop() {
      cancelAnimationFrame(thumbRafRef.current);
      thumbRafRef.current = requestAnimationFrame(loop);
    }

    // cancelled is set true by the cleanup; guards the async image-load path
    let cancelled = false;

    if (thumbImgRef.current) {
      startLoop();
    } else {
      loadImage(`${import.meta.env.BASE_URL}heartbeat.png`)
        .then((img) => {
          thumbImgRef.current = img;
          // Guard: user may have switched to Landscape before the image loaded
          if (!cancelled) startLoop();
        })
        .catch(() => {/* silent — preview is non-critical */});
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(thumbRafRef.current);
      thumbRafRef.current = 0;
    };
  }, [format, word1, word2, tagline]);

  /** Container this browser will produce — used to label the idle button accurately. */
  const detectedContainer = useMemo(() => detectContainer(), []);
  const exportLabel = detectedContainer ? detectedContainer.toUpperCase() : 'Video';

  const handleExport = useCallback(async () => {
    if (exportState === 'exporting') return;

    setExportState('exporting');
    setProgress(0);
    setErrorMsg('');

    const { width, height, baseName } = FORMAT_CONFIG[format];

    try {
      const result = await exportPulseVideo(
        {
          width,
          height,
          fps: 30,
          onProgress: setProgress,
          titleWords: [word1.trim() || 'Vital', word2.trim() || 'Sync'],
          tagline: tagline.trim() || 'STAY IN SYNC.',
        },
        baseName,
      );

      setContainer(result.container);

      // Trigger browser download — filename includes the correct extension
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

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080A0D]">
      {/* Live animation */}
      <VideoTemplate />

      {/* Portrait preview thumbnail — bottom-right inset, visible only when Portrait selected */}
      <div
        className={[
          'absolute bottom-10 right-6 z-40 flex flex-col items-center gap-1.5 transition-all duration-300',
          format === 'portrait' ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none',
        ].join(' ')}
        aria-hidden={format !== 'portrait'}
      >
        {/* Label */}
        <p className="text-[9px] font-semibold tracking-widest uppercase text-white/30">9:16 Preview</p>

        {/* Canvas thumbnail — 1080×1920 rendered at 1/14 scale ≈ 77×137 */}
        <div className="rounded-xl overflow-hidden border border-white/10 shadow-[0_0_20px_rgba(87,245,66,0.12)]"
             style={{ width: 77, height: 137 }}>
          <canvas
            ref={thumbRef}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </div>
      </div>

      {/* Export overlay — bottom-center */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-3">

        {/* Branding inputs — only visible when idle or done */}
        {(exportState === 'idle' || exportState === 'done') && (
          <div className="flex flex-col gap-2 w-72 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
            {/* Label row */}
            <p className="text-[9px] font-semibold tracking-widest uppercase text-white/30 text-center">
              App Branding
            </p>

            {/* App name — two words side by side */}
            <div className="flex gap-2">
              <div className="flex-1 flex flex-col gap-1">
                <label className="text-[9px] font-semibold tracking-widest uppercase text-white/30">
                  Word 1
                </label>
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

            {/* Tagline */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-semibold tracking-widest uppercase text-white/30">
                Tagline
              </label>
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

        {/* Format selector — only visible when idle or done */}
        {(exportState === 'idle' || exportState === 'done') && (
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

        {/* Export button */}
        <button
          onClick={handleExport}
          disabled={exportState === 'exporting'}
          aria-label={`Export pulse animation as ${exportLabel}`}
          className={[
            'flex items-center gap-2.5 px-6 py-3 rounded-2xl',
            'font-bold text-sm tracking-wide uppercase transition-all duration-200',
            'border backdrop-blur-md',
            exportState === 'idle'
              ? 'bg-[#57F542]/10 border-[#57F542]/30 text-[#57F542] hover:bg-[#57F542]/20 hover:border-[#57F542]/60 hover:shadow-[0_0_24px_rgba(87,245,66,0.25)]'
              : exportState === 'exporting'
              ? 'bg-[#57F542]/8 border-[#57F542]/20 text-[#57F542]/60 cursor-not-allowed'
              : exportState === 'done'
              ? 'bg-[#57F542]/15 border-[#57F542]/40 text-[#57F542]'
              : 'bg-red-500/10 border-red-500/30 text-red-400',
          ].join(' ')}
        >
          {exportState === 'idle' && (
            <><Download className="w-4 h-4" /> Export {exportLabel}</>
          )}
          {exportState === 'exporting' && (
            <><Loader2 className="w-4 h-4 animate-spin" /> Rendering… {pct}%</>
          )}
          {exportState === 'done' && (
            <><CheckCircle2 className="w-4 h-4" /> Downloaded</>
          )}
          {exportState === 'error' && (
            <><AlertCircle className="w-4 h-4" /> Failed — try again</>
          )}
        </button>

        {/* Progress bar */}
        {exportState === 'exporting' && (
          <div className="w-56 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#57F542] rounded-full transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        {/* Error detail */}
        {exportState === 'error' && errorMsg && (
          <p className="text-xs text-red-400/70 max-w-xs text-center">{errorMsg}</p>
        )}

        {/* Helper text */}
        {exportState === 'idle' && (
          <p className="text-[10px] font-medium text-white/25 tracking-widest uppercase">
            {cfg.dims} · 10 seconds · 30 fps
          </p>
        )}
        {exportState === 'exporting' && (
          <p className="text-[10px] font-medium text-white/25 tracking-widest uppercase">
            Rendering {pct < 100 ? `${10 - Math.round(pct / 10)}s remaining…` : 'finishing…'}
          </p>
        )}
      </div>
    </div>
  );
}
