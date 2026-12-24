import type { Ref } from 'react';

import type { DepthVerdict } from '@/utils/depth';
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
  /** true 면 전면 TrueDepth 카메라로 얼굴 유지 뒤 깊이 판정이 'live' 일 때만 촬영한다. liveness 보다 우선하고 지시는 하지 않는다. */
  depth?: boolean;
  /** 깊이 판정이 'live' 가 아닐 때 한 번. 그 뒤로는 active 가 false→true 로 바뀌기 전까지 다시 판정·촬영하지 않는다. */
  onDepthReject?: (verdict: Exclude<DepthVerdict, 'live'>) => void;
  /** 실제 카메라 화면이 그려질 때 한 번. 권한 요청·거부·카메라 없음 안내 화면에서는 불리지 않는다. */
  onReady?: () => void;
  /** 주면 자동으로 찍지 않고, 담긴 함수를 부를 때 찍는다. 찍기 시작하면 true, 얼굴이 보이지 않거나 이미 찍는 중이면 아무 일도 하지 않고 false 를 돌려준다. depth·liveness 와 함께 쓰지 않는다. */
  shutterRef?: Ref<() => boolean>;
  /** 촬영이나 사진 변환에 실패했을 때. 그 뒤로 다시 찍을 수 있다. */
  onCaptureFail?: () => void;
}
