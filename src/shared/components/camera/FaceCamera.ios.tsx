import { Camera, CameraDevice, ScannedObject, useObjectOutput, usePhotoOutput } from 'react-native-vision-camera';

import CameraGate from './CameraGate';
import { CapturedPhoto, FaceCameraProps } from './FaceCamera.types';
import useFaceTrigger from './useFaceTrigger';

export type { CapturedPhoto };

const FACE_TYPES: ['face'] = ['face'];

// iOS: VisionCamera 내장 얼굴 감지(AVFoundation). MLKit 을 쓰지 않아 시뮬레이터에서도 빌드된다.
function IosFaceCamera({
  device,
  active,
  onFaceVisibleChange,
  onCapture,
}: Readonly<FaceCameraProps & { device: CameraDevice }>) {
  // hooks
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const { reportFaceRatio } = useFaceTrigger({
    active,
    onFaceVisibleChange,
    onCapture,
    takePhoto: () => photoOutput.capturePhotoToFile({}, {}),
  });
  const objectOutput = useObjectOutput({
    types: FACE_TYPES,
    // 카메라 좌표(0~1)는 센서 방향 기준이라 가로·세로 중 큰 쪽을 얼굴 크기로 본다
    onObjectsScanned: (objects: ScannedObject[]) =>
      reportFaceRatio(Math.max(0, ...objects.map((o) => Math.max(o.boundingBox.width, o.boundingBox.height)))),
  });

  return <Camera style={{ flex: 1 }} device={device} isActive={active} outputs={[photoOutput, objectOutput]} />;
}

export default function FaceCamera(props: Readonly<FaceCameraProps>) {
  return <CameraGate>{(device) => <IosFaceCamera device={device} {...props} />}</CameraGate>;
}
