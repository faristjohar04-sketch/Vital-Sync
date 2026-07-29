// Video Template - Replace ReplitLoadingScene with your scenes

import { useVideoPlayer } from '@/lib/video';
import { AnimatePresence } from 'framer-motion';

import { Scene1 } from './video_scenes/Scene1';

const SCENE_DURATIONS = {
  main: 10000,
};

export default function VideoTemplate() {
  const { currentScene } = useVideoPlayer({
    durations: SCENE_DURATIONS,
  });

  return (
    <div
      className="w-full h-screen overflow-hidden relative"
      style={{ backgroundColor: '#080A0D' }}
    >
      <AnimatePresence mode="popLayout">
        {currentScene === 0 && <Scene1 key="main" />}
      </AnimatePresence>
    </div>
  );
}
