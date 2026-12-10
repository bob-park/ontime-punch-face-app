import type { Challenge } from '@/utils/liveness';

import { CapturedPhoto } from './toUploadJpeg';

export type { CapturedPhoto };

export interface LivenessView {
  phase: 'neutral' | 'action' | 'front';
  /** phase 가 'action' 일 때만 */
  challenge?: Challenge;
  /** 0부터 */
  index: number;
  total: number;
  /** 이 phase 가 시작된 Date.now() */
  startedAt: number;
}

export interface FaceCameraProps {
  active: boolean;
  onFaceVisibleChange?: (visible: boolean) => void;
  onCapture: (photo: CapturedPhoto) => void;
  /** true 면 지시를 통과해야 촬영한다. 없으면 지금처럼 얼굴 유지만으로 촬영한다. */
  liveness?: boolean;
  /** phase 나 지시 순번이 바뀔 때만 불린다. 지시가 진행 중이 아니면 undefined. */
  onLivenessChange?: (view: LivenessView | undefined) => void;
  /** 지시 실패(제한 시간, 반대 방향). 그 뒤로는 active 가 false→true 로 바뀌기 전까지 다시 시작하지 않는다. */
  onLivenessFail?: () => void;
}
