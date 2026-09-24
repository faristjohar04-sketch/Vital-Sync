/**
 * Canvas-based pulse animation renderer + MediaRecorder export.
 *
 * Redraws the HeartbeatLine animation frame-by-frame into a 2D canvas,
 * captures the stream via MediaRecorder, and returns a downloadable Blob.
 * Produces a true video file without any screen-capture permission dialogs.
 */

import { DEFAULT_TAGLINE, DEFAULT_TITLE_WORDS } from '../../components/video/videoConstants';

/**
 * Canonical renderer defaults — a single object all three entry-points
 * (renderFrame, renderThumbnail, exportPulseVideo) resolve their parameter
 * defaults from.  Tests can import this object and assert reference equality
 * against DEFAULT_TITLE_WORDS / DEFAULT_TAGLINE, which proves the renderer
 * cannot grow a separate inline fallback without breaking the test.
 */
export const RENDERER_DEFAULTS: { titleWords: [string, string]; tagline: string } = {
  titleWords: DEFAULT_TITLE_WORDS,
  tagline:    DEFAULT_TAGLINE,
};

export interface ExportOptions {
  width?: number;
  height?: number;
  fps?: number;
  onProgress?: (progress: number) => void;
  /** Two-word app name rendered in the title card, e.g. ['Vital', 'Sync'] */
  titleWords?: [string, string];
  /** Tagline rendered below the title, e.g. 'STAY IN SYNC.' */
  tagline?: string;
}

export interface ExportResult {
  blob: Blob;
  /** Actual container reported by MediaRecorder — 'mp4' or 'webm'. */
  container: 'mp4' | 'webm';
  /** Suggested download filename including the correct extension. */
  filename: string;
}

// ── helpers ───────────────────────────────────────────────────────────────────

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export function pickMimeType(): string {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',   // H.264 MP4 — Safari
    'video/webm;codecs=vp9',           // VP9 WebM — Chrome/Firefox
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const t of candidates) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

// ── font-size scaling helpers (mirrors Scene1.tsx logic) ─────────────────────

/**
 * Mirrors TITLE_MIN_VW / TITLE_BASE_VW from Scene1.tsx so both renderers stay
 * in lockstep.  Floor is 4.5 vw (the value at 24 combined chars), which prevents
 * any further shrinkage in the 24–32 char range.
 *
 * Both constants are exported so unit tests can assert the floor without
 * hard-coding magic numbers.
 */
export const TITLE_MIN_VW  = 4.5;
export const TITLE_BASE_VW = 7;

/**
 * Returns a multiplier (≤1) applied to the base title pixel size so that
 * longer combined names scale down the same way Scene1.tsx does via vw units.
 * Never returns a value below TITLE_MIN_VW / TITLE_BASE_VW (≈ 0.643).
 *
 * Exported so unit tests can verify the floor for every possible word-length pair.
 */
export function titleSizeMultiplier(w1: string, w2: string): number {
  const len = w1.length + w2.length;
  if (len <= 10) return 1;
  if (len <= 16) return Math.max(TITLE_MIN_VW, 7 - (len - 10) * (1.5 / 6)) / TITLE_BASE_VW;   // 7 → 5.5 vw
  if (len <= 24) return Math.max(TITLE_MIN_VW, 5.5 - (len - 16) * (1.0 / 8)) / TITLE_BASE_VW; // 5.5 → 4.5 vw
  return TITLE_MIN_VW / TITLE_BASE_VW; // floor: no further shrinkage past 24 chars
}

/**
 * Minimum tagline font size in vw — mirrors TAGLINE_MIN_VW from Scene1.tsx.
 * Set to 1.5: the value at 28 chars where the second scaling segment would
 * otherwise shrink the tagline to ~1.2 vw (~13 px on a 1080 px canvas).
 * Both constants are exported so unit tests can assert the floor without
 * hard-coding magic numbers.
 */
export const TAGLINE_MIN_VW  = 1.5;
export const TAGLINE_BASE_VW = 2.0;

/**
 * Returns a multiplier (≤1) applied to the base tagline pixel size for longer
 * tagline strings (mirrors Scene1.tsx taglineFontSize).
 * Never returns a value below TAGLINE_MIN_VW / TAGLINE_BASE_VW (0.75).
 *
 * Exported so unit tests can verify the floor for every possible tagline length.
 */
export function taglineSizeMultiplier(text: string): number {
  const len   = text.length;
  const floor = TAGLINE_MIN_VW / TAGLINE_BASE_VW; // 0.75
  if (len <= 15) return 1;
  if (len <= 28) return Math.max(floor, (2 - (len - 15) * (0.5 / 13)) / 2);  // 2 → 1.5 vw
  return floor; // floor: no further shrinkage past 28 chars (1.5 vw)
}

/**
 * Returns the exact dimensions used by the manually letter-spaced tagline
 * renderer. Exported so the supported maximum length can be checked against
 * every export canvas without duplicating the charX calculation in tests.
 */
export function getTaglineLayout(text: string, W: number, H: number) {
  const portrait = H > W;
  const fontSize = portrait
    ? Math.round(W * 0.028 * taglineSizeMultiplier(text))
    : Math.round(W * 0.02 * taglineSizeMultiplier(text));
  const spacing = fontSize * 0.55;
  const advance = fontSize * 0.6 + spacing;

  return {
    fontSize,
    spacing,
    advance,
    totalWidth: text.length * advance,
  };
}

// ── per-frame renderer ────────────────────────────────────────────────────────

/**
 * Compute where to draw the heartbeat image so it fills the canvas width and
 * is centered vertically. In landscape this covers the full canvas; in portrait
 * the image occupies a centred band (preserving its natural aspect ratio).
 */
function getImageRect(img: HTMLImageElement, W: number, H: number) {
  const scale = W / img.naturalWidth;
  const drawH = img.naturalHeight * scale;
  const drawY = (H - drawH) / 2;
  return { x: 0, y: drawY, w: W, h: drawH };
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  t: number,   // current time in seconds (0 … DURATION)
  W: number,
  H: number,
  titleWords: [string, string] = RENDERER_DEFAULTS.titleWords,
  tagline = RENDERER_DEFAULTS.tagline,
) {
  // Apply fallback before any size calculation so an empty string doesn't
  // produce the maximum font size (same behaviour as Scene1.tsx).
  const resolvedTagline = tagline || DEFAULT_TAGLINE;
  const SWEEP    = 2; // seconds per sweep cycle
  const portrait = H > W;

  // Image rect — fills width, vertically centred (handles portrait canvas)
  const ir = getImageRect(img, W, H);
  // Vertical mid-point of the image band (used for bloom, glow gradients)
  const imgCY = ir.y + ir.h / 2;

  // ── Background ──────────────────────────────────────────────────────────────
  ctx.fillStyle = '#080A0D';
  ctx.fillRect(0, 0, W, H);

  // ── Ambient radial glow (slow pulse ~5 s cycle) ──────────────────────────
  const glowAlpha = 0.03 + 0.025 * (0.5 + 0.5 * Math.sin((t / 5) * Math.PI * 2));
  const bg = ctx.createRadialGradient(W / 2, imgCY, 0, W / 2, imgCY, Math.max(W, H) * 0.6);
  bg.addColorStop(0, `rgba(87,245,66,${glowAlpha})`);
  bg.addColorStop(1, 'rgba(87,245,66,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // ── Dim background heartbeat (grayscale, screen blend) ──────────────────
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.05;
  ctx.drawImage(img, ir.x, ir.y, ir.w, ir.h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // ── Sweep position ────────────────────────────────────────────────────────
  const sweepT = (t % SWEEP) / SWEEP;   // 0 → 1 each cycle
  const headX = W * sweepT;

  // ── Revealed heartbeat (clip to left of scan head) ───────────────────────
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, headX, H);
  ctx.clip();

  // Main image — screen blend for neon look
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(img, ir.x, ir.y, ir.w, ir.h);

  // Glow duplicate: shadow acts as blur glow
  ctx.shadowColor = '#57F542';
  ctx.shadowBlur = 28;
  ctx.globalAlpha = 0.65;
  ctx.drawImage(img, ir.x, ir.y, ir.w, ir.h);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();

  // ── Trailing gradient behind scan head ───────────────────────────────────
  const tailW = W * 0.3;
  const tail = ctx.createLinearGradient(headX - tailW, 0, headX, 0);
  tail.addColorStop(0,   'rgba(87,245,66,0)');
  tail.addColorStop(0.6, 'rgba(87,245,66,0.025)');
  tail.addColorStop(1,   'rgba(87,245,66,0.35)');
  ctx.fillStyle = tail;
  ctx.fillRect(headX - tailW, 0, tailW, H);

  // ── Scan-head line ────────────────────────────────────────────────────────
  ctx.fillStyle = '#57F542';
  ctx.shadowColor = '#57F542';
  ctx.shadowBlur = 6;
  ctx.fillRect(headX - 2, 0, 4, H);
  ctx.shadowBlur = 0;

  // ── Head bloom (centred on the image band) ────────────────────────────────
  const bloomR = ir.h * 0.28;
  const bloom  = ctx.createRadialGradient(headX, imgCY, 0, headX, imgCY, bloomR);
  bloom.addColorStop(0,   'rgba(87,245,66,0.55)');
  bloom.addColorStop(0.4, 'rgba(87,245,66,0.12)');
  bloom.addColorStop(1,   'rgba(87,245,66,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(headX - bloomR, imgCY - bloomR, bloomR * 2, bloomR * 2);

  // ── Vignette ──────────────────────────────────────────────────────────────
  const radius = Math.hypot(W / 2, H / 2);
  const vigR0  = portrait ? H * 0.2 : H * 0.35;
  const vig = ctx.createRadialGradient(W / 2, H / 2, vigR0, W / 2, H / 2, radius);
  vig.addColorStop(0, 'rgba(8,10,13,0)');
  vig.addColorStop(1, 'rgba(8,10,13,0.85)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // ── Typography ────────────────────────────────────────────────────────────
  // Matches Scene1.tsx keyframes: opacity [0,0,1,1,0] at times [0,2,3,9,10]
  if (t >= 2) {
    const fadeIn  = Math.min(1, (t - 2) / 0.8);
    const fadeOut = t >= 9 ? Math.max(0, 1 - (t - 9)) : 1;
    const alpha   = fadeIn * fadeOut;

    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha  = alpha;

    // Portrait: title sits below the image band; landscape: H * 0.72 as before
    // Scale down for longer combined names to match Scene1.tsx adaptive sizing.
    const titleMult = titleSizeMultiplier(titleWords[0], titleWords[1]);
    const titleSize = portrait
      ? Math.round(W * 0.12 * titleMult)
      : Math.round(W * 0.07 * titleMult);
    const titleY    = portrait ? ir.y + ir.h + (H - ir.y - ir.h) * 0.28 : H * 0.72;

    // Word 1 — white
    ctx.font      = `900 ${titleSize}px Outfit, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(titleWords[0], W * 0.43, titleY);

    // Word 2 — green with glow
    ctx.shadowColor = 'rgba(87,245,66,0.45)';
    ctx.shadowBlur  = 22;
    ctx.fillStyle   = '#57F542';
    ctx.fillText(titleWords[1], W * 0.57, titleY);
    ctx.shadowBlur = 0;

    // Tagline — fades in one second after title
    if (t >= 3) {
      const tagAlpha    = Math.min(1, (t - 3) / 0.8) * fadeOut;
      ctx.globalAlpha   = tagAlpha;
      const tagText     = resolvedTagline.toUpperCase();
      const tagLayout   = getTaglineLayout(tagText, W, H);
      const tagFontSize = tagLayout.fontSize; // landscape base = 2vw, matching Scene1.tsx
      ctx.font          = `500 ${tagFontSize}px Outfit, sans-serif`;
      ctx.fillStyle     = 'rgba(87,245,66,0.7)';

      const tagY = portrait ? titleY + titleSize * 1.6 : H * 0.8;

      // Manually space tagline text since letterSpacing support varies
      let charX = W / 2 - tagLayout.totalWidth / 2;
      for (const ch of tagText) {
        ctx.fillText(ch, charX, tagY);
        charX += tagLayout.advance;
      }
    }

    ctx.globalAlpha = 1;
  }
}

// ── thumbnail helper ──────────────────────────────────────────────────────────

/**
 * Renders a single static keyframe (t = 5 s, so title + tagline are visible)
 * onto the provided canvas element.  The canvas is resized to `width × height`.
 * Call this whenever you want to refresh the portrait preview thumbnail.
 */
export async function renderThumbnail(
  canvas: HTMLCanvasElement,
  width      = 1080,
  height     = 1920,
  t          = 5,   // keyframe time (seconds)
  titleWords: [string, string] = RENDERER_DEFAULTS.titleWords,
  tagline    = RENDERER_DEFAULTS.tagline,
): Promise<void> {
  canvas.width  = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const img = await loadImage(`${import.meta.env.BASE_URL}heartbeat.png`);
  renderFrame(ctx, img, t, width, height, titleWords, tagline);
}

// ── main export function ──────────────────────────────────────────────────────

export async function exportPulseVideo(
  options: ExportOptions = {},
  /** Base filename WITHOUT extension, e.g. "vital-sync-pulse-portrait" */
  baseName = 'vital-sync-pulse',
): Promise<ExportResult> {
  const {
    width      = 1920,
    height     = 1080,
    fps        = 30,
    onProgress,
    titleWords = RENDERER_DEFAULTS.titleWords as [string, string],
    tagline    = RENDERER_DEFAULTS.tagline,
  } = options;

  // Load heartbeat asset
  const img = await loadImage(`${import.meta.env.BASE_URL}heartbeat.png`);

  const canvas = document.createElement('canvas');
  canvas.width  = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const mimeType = pickMimeType();
  if (!mimeType) throw new Error('MediaRecorder: no supported video mime type found');

  // Determine actual container from the selected MIME type
  const isMp4     = mimeType.startsWith('video/mp4');
  const container = isMp4 ? ('mp4' as const) : ('webm' as const);
  const fileType  = isMp4 ? 'video/mp4' : 'video/webm';
  const filename  = `${baseName}.${container}`;

  const stream   = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 10_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

  const DURATION_S    = 10;
  const TOTAL_FRAMES  = Math.ceil(DURATION_S * fps);
  const FRAME_MS      = 1000 / fps;

  return new Promise((resolve, reject) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: fileType });
      resolve({ blob, container, filename });
    };
    recorder.onerror = (e) => reject((e as any).error ?? new Error('MediaRecorder error'));

    recorder.start(200); // collect data every 200 ms

    let frame = 0;

    function tick() {
      if (frame >= TOTAL_FRAMES) {
        recorder.stop();
        return;
      }

      const t = (frame * FRAME_MS) / 1000;
      renderFrame(ctx, img, t, width, height, titleWords, tagline);
      onProgress?.(frame / TOTAL_FRAMES);
      frame++;

      setTimeout(tick, FRAME_MS);
    }

    tick();
  });
}
