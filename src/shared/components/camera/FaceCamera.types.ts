import { CapturedPhoto } from './toUploadJpeg';

export type { CapturedPhoto };

export interface FaceCameraProps {
  active: boolean;
  onFaceVisibleChange?: (visible: boolean) => void;
  onCapture: (photo: CapturedPhoto) => void;
}
