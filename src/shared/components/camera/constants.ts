export const FACE_HOLD_MS = 500;
// 얼굴 폭 / 프리뷰 폭 하한. 태블릿 설치 거리에 맞춰 기기에서 조정한다.
export const MIN_FACE_RATIO = 0.12;
export const CAPTURE_IDLE_TIMEOUT_MS = 30_000;
export const UPLOAD_MAX_SIDE = 1600;
// yawAngle 에 곱하면 사용자 기준 왼쪽이 양수가 된다. iOS 는 실기기 측정값, Android 는 미측정이라 임시값(실기기에서 확인한다).
export const YAW_LEFT_SIGN: Record<'ios' | 'android', 1 | -1> = { ios: -1, android: -1 };
export const LIVENESS_TICK_MS = 200;
