import React from 'react';
import { motion, MotionValue, useTransform } from 'framer-motion';

interface HeartbeatLineProps {
  /**
   * 0–10 s timeline driven externally.
   * When provided, all animation values are derived from it (scrub-safe).
   * When omitted, the component falls back to its own framer-motion loops
   * (used on the landing page and other standalone contexts).
   */
  animTime?: MotionValue<number>;
}

/** Controlled variant — driven by the shared animTime MotionValue. */
function HeartbeatLineControlled({ animTime }: { animTime: MotionValue<number> }) {
  const clipPath = useTransform(animTime, (t) => {
    const c = t % 2.5;
    const progress = c < 2.0 ? c / 2.0 : 1.0;
    return `inset(0 ${(1 - progress) * 100}% 0 0)`;
  });

  const sweepOpacity = useTransform(animTime, (t) => {
    const c = t % 2.5;
    if (c < 2.0) return 1;
    return Math.max(0, 1 - (c - 2.0) / 0.5);
  });

  const scanX = useTransform(animTime, (t) => {
    const c = t % 2.5;
    const progress = c < 2.0 ? c / 2.0 : 1.0;
    return `${progress * 100}vw`;
  });

  return (
    <div
      className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.32]"
      style={{ mixBlendMode: 'screen' }}
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.18] grayscale">
        <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="" className="w-full h-full object-cover" />
      </div>
      <motion.div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sweepOpacity }}>
        <motion.div className="absolute inset-0 flex items-center justify-center" style={{ clipPath }}>
          <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="" className="w-full h-full object-cover" />
          <img
            src={`${import.meta.env.BASE_URL}heartbeat.png`}
            alt=""
            className="absolute w-full h-full object-cover blur-[14px] brightness-[1.6] opacity-60"
          />
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute top-0 bottom-0 z-10 flex"
        style={{ left: '-20vw', width: '20vw', x: scanX }}
      >
        <div className="flex-1 bg-gradient-to-r from-transparent via-[#57F542]/4 to-[#57F542]/25 blur-[3px]" />
        <div className="w-[3px] h-full bg-[#57F542]/70 blur-[1px] relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[14px] h-[24vh] bg-[#57F542] blur-[30px] opacity-50" />
        </div>
      </motion.div>
    </div>
  );
}

/** Autonomous variant — runs its own framer-motion loops (landing page etc.). */
function HeartbeatLineAuto() {
  return (
    <div
      className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.32]"
      style={{ mixBlendMode: 'screen' }}
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.18] grayscale">
        <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="" className="w-full h-full object-cover" />
      </div>
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: 2.5, times: [0, 0.8, 1], ease: 'easeIn', repeat: Infinity }}
      >
        <motion.div
          className="absolute inset-0 flex items-center justify-center"
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] }}
          transition={{ duration: 2.0, ease: 'linear', repeat: Infinity, repeatDelay: 0.5 }}
        >
          <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="" className="w-full h-full object-cover" />
          <img
            src={`${import.meta.env.BASE_URL}heartbeat.png`}
            alt=""
            className="absolute w-full h-full object-cover blur-[14px] brightness-[1.6] opacity-60"
          />
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute top-0 bottom-0 z-10 flex"
        style={{ left: '-20vw', width: '20vw' }}
        animate={{ x: ['0vw', '100vw'] }}
        transition={{ duration: 2.0, ease: 'linear', repeat: Infinity, repeatDelay: 0.5 }}
      >
        <div className="flex-1 bg-gradient-to-r from-transparent via-[#57F542]/4 to-[#57F542]/25 blur-[3px]" />
        <div className="w-[3px] h-full bg-[#57F542]/70 blur-[1px] relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[14px] h-[24vh] bg-[#57F542] blur-[30px] opacity-50" />
        </div>
      </motion.div>
    </div>
  );
}

/** Public export — delegates to controlled or auto variant based on prop. */
export function HeartbeatLine({ animTime }: HeartbeatLineProps) {
  if (animTime) return <HeartbeatLineControlled animTime={animTime} />;
  return <HeartbeatLineAuto />;
}
