import React from 'react';
import { motion } from 'framer-motion';

export function HeartbeatLine() {
  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none" style={{ mixBlendMode: 'screen' }}>
      
      {/* Background track (dimmed) */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] grayscale">
        <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="Heartbeat" className="w-full h-full object-cover" />
      </div>

      {/* The drawing mask — wrapped in an opacity envelope so the reset is invisible */}
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: 2.5, times: [0, 0.8, 1], ease: "easeIn", repeat: Infinity }}
      >
        <motion.div 
          className="absolute inset-0 flex items-center justify-center"
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] }}
          transition={{ duration: 2.0, ease: "linear", repeat: Infinity, repeatDelay: 0.5 }}
        >
          <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="Heartbeat Active" className="w-full h-full object-cover" />
          
          {/* Glow layer */}
          <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="Heartbeat Glow" className="absolute w-full h-full object-cover blur-[20px] brightness-[2]" />
        </motion.div>
      </motion.div>

      {/* Leading Edge Glow (the "scan line" point) */}
      <motion.div
        className="absolute top-0 bottom-0 z-10 flex"
        style={{ left: '-30vw', width: '30vw' }}
        animate={{ x: ['0vw', '100vw'] }}
        transition={{ duration: 2.0, ease: "linear", repeat: Infinity }}
      >
        {/* Trailing tail */}
        <div className="flex-1 bg-gradient-to-r from-transparent via-[#57F542]/5 to-[#57F542]/40 blur-[4px]" />
        {/* Bright head */}
        <div className="w-[4px] h-full bg-[#57F542] blur-[1px] relative">
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[20px] h-[30vh] bg-[#57F542] blur-[40px] opacity-80" />
        </div>
      </motion.div>
    </div>
  );
}
