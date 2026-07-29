import React from 'react';
import { motion } from 'framer-motion';

export function HeartbeatLine() {
  return (
    // Outer wrapper keeps the whole animation at background-blend opacity
    <div className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.32]" style={{ mixBlendMode: 'screen' }}>

      {/* Dim background track — always visible */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.18] grayscale">
        <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="" className="w-full h-full object-cover" />
      </div>

      {/* Animated sweep — fades out before clip-path reset so there's no hard jump */}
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
          {/* Glow layer */}
          <img
            src={`${import.meta.env.BASE_URL}heartbeat.png`}
            alt=""
            className="absolute w-full h-full object-cover blur-[14px] brightness-[1.6] opacity-60"
          />
        </motion.div>
      </motion.div>

      {/* Scan head — sweeps across in sync with the reveal */}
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
