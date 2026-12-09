// iOS 는 VisionCamera 내장 얼굴 감지(AVFoundation)를 쓴다.
// MLKit 은 Apple Silicon 시뮬레이터용 바이너리가 없어 iOS 에 링크하면 시뮬레이터 빌드가 안 된다.
module.exports = {
  dependencies: {
    'react-native-vision-camera-face-detector': { platforms: { ios: null } },
  },
};
