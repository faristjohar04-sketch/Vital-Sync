import React from 'react';
import { motion } from 'framer-motion';

export function HeartbeatLine() {
  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none" style={{ mixBlendMode: 'screen' }}>
      
      {/* Background track (dimmed) */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] grayscale">
        <img src={`${import.meta.env.BASE_URL}heartbeat.png`} alt="Heartbeat" className="w-full h-full object-cover" />
      </div>

    </div>
  );
}
