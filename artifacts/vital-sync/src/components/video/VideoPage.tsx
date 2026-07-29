/**
 * VideoPage — wraps VideoTemplate with a floating export button.
 * The export button triggers a canvas-based re-render of the animation
 * and downloads the result as a video file named vital-sync-pulse.mp4.
 */

import { useState, useCallback } from 'react';
import { Download, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import VideoTemplate from './VideoTemplate';
import { exportPulseVideo } from '@/lib/video/canvasExporter';

type ExportState = 'idle' | 'exporting' | 'done' | 'error';

export default function VideoPage() {
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress]       = useState(0);
  const [errorMsg, setErrorMsg]       = useState('');

  const handleExport = useCallback(async () => {
    if (exportState === 'exporting') return;

    setExportState('exporting');
    setProgress(0);
    setErrorMsg('');

    try {
      const blob = await exportPulseVideo({
        width:      1920,
        height:     1080,
        fps:        30,
        onProgress: setProgress,
      });

      // Trigger browser download
      const url = URL.createObjectURL(blob);
      const a   = document.createElement('a');
      a.href     = url;
      a.download = 'vital-sync-pulse.mp4';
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
  }, [exportState]);

  const pct = Math.round(progress * 100);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080A0D]">
      {/* Live animation */}
      <VideoTemplate />

      {/* Export overlay — bottom-center */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-3">

        {/* Export button */}
        <button
          onClick={handleExport}
          disabled={exportState === 'exporting'}
          aria-label="Export pulse animation as MP4"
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
            <><Download className="w-4 h-4" /> Export MP4</>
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
            1920 × 1080 · 10 seconds · 30 fps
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
