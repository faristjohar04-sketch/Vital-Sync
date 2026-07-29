import React from 'react';
import { motion } from 'framer-motion';
import { HeartbeatLine } from './HeartbeatLine';

export function Scene1() {
  return (
    <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-[#080A0D] overflow-hidden">
      
      {/* Background ambient glow */}
      <motion.div 
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(87,245,66,0.05)_0%,transparent_60%)]"
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      
      {/* Dark Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(8,10,13,0.8)_100%)] z-10 pointer-events-none" />

      <HeartbeatLine />

      {/* Foreground Content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none pt-[25vh]">
        <motion.div
          className="flex flex-col items-center"
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: [0, 0, 1, 1, 0], y: [20, 20, 0, 0, -20], scale: [0.95, 0.95, 1, 1, 1.05] }}
          transition={{ 
            times: [0, 0.2, 0.3, 0.9, 1], // 10s total -> 0s, 2s, 3s, 9s, 10s
            duration: 10,
            ease: "easeInOut"
          }}
        >
          <h1 className="text-white text-[7vw] font-black tracking-[0.2em] leading-none mb-2 uppercase drop-shadow-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Vital<span className="text-[#57F542] ml-[2vw]" style={{ textShadow: '0 0 20px rgba(87,245,66,0.4)' }}>Sync</span>
          </h1>
          
          <motion.p 
            className="text-[#57F542]/70 text-[2vw] font-medium tracking-[0.3em] uppercase mt-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: [0, 0, 1, 1, 0], y: [10, 10, 0, 0, -10] }}
            transition={{ 
              times: [0, 0.3, 0.4, 0.9, 1], // 0s, 3s, 4s, 9s, 10s
              duration: 10,
              ease: "easeOut"
            }}
          >
            Stay in Sync.
          </motion.p>
        </motion.div>
      </div>
      
      {/* Noise Texture Overlay */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`
        }}
      />
    </div>
  );
}
