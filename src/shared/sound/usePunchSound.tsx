import { useEffect } from 'react';

import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

export default function usePunchSound() {
  // hooks
  const success = useAudioPlayer(require('@/assets/sounds/success.mp3'));
  const failure = useAudioPlayer(require('@/assets/sounds/failure.mp3'));

  // useEffect
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // handle
  const handlePlay = (kind: 'success' | 'failure') => {
    const player = kind === 'success' ? success : failure;

    player.seekTo(0).catch(() => {});
    player.play();
  };

  return { play: handlePlay };
}
