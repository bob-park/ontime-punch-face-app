import { useEffect } from 'react';

import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

export default function usePunchSound() {
  // hooks
  const success = useAudioPlayer(require('@/assets/sounds/success.mp3'));
  const failure = useAudioPlayer(require('@/assets/sounds/failure.mp3'));
  const warning = useAudioPlayer(require('@/assets/sounds/warning.m4a'));

  // useEffect
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // handle
  const handlePlay = (kind: 'success' | 'warning' | 'failure') => {
    const player = { success, warning, failure }[kind];

    player.seekTo(0).catch(() => {});
    player.play();
  };

  return { play: handlePlay };
}
