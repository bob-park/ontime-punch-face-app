import { Platform } from 'react-native';
import { CameraDevice, useCameraDevices } from 'react-native-vision-camera';

// 깊이 판정은 iOS 깊이 스트림만 쓴다(안드로이드 깊이는 다루지 않는다)
export default function useFrontDepthDevice(): CameraDevice | undefined {
  // hooks
  const devices = useCameraDevices();

  if (Platform.OS !== 'ios') {
    return undefined;
  }

  return devices.find((device) => device.position === 'front' && device.mediaTypes.includes('depth'));
}
