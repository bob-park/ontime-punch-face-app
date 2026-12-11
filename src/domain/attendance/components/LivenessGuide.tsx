import { useEffect, useState } from 'react';

import { AccessibilityInfo, Platform, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';

import { Ionicons } from '@expo/vector-icons';

import type { LivenessView } from '@/shared/components/camera/FaceCamera.types';
import { type Challenge, LIVENESS } from '@/utils/liveness';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

const FRAME_RADIUS = 32;
const RING_WIDTH = 6;
// 동작 줄이기: 남은 시간을 이만큼의 칸으로 끊어 줄인다
const REDUCED_STEPS = 4;
// 정면 대기는 보통 0.3초 만에 지나간다. 바로 줄이기 시작하면 다음 지시에서 테두리가 다시 차올라 두 번 도는 것처럼 보이므로,
// 이만큼은 가득 찬 채로 두었다가 줄인다
const WAIT_RING_DELAY_MS = 1_000;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const CHALLENGE_ICONS: Partial<Record<Challenge, keyof typeof Ionicons.glyphMap>> = {
  blink: 'eye-outline',
  smile: 'happy-outline',
};

interface LivenessGuideProps {
  view?: LivenessView;
  faceVisible: boolean;
  failed: boolean;
}

// 미리보기는 거울처럼 보이므로 사용자 기준 왼쪽은 화면에서도 왼쪽이다
const TurnArrow = ({ side }: Readonly<{ side: 'left' | 'right' }>) => (
  <View
    className={cx('absolute top-1/2 -mt-8 size-16 items-center justify-center rounded-full bg-black/50', {
      '-left-8': side === 'left',
      '-right-8': side === 'right',
    })}
  >
    <Ionicons name={side === 'left' ? 'arrow-back' : 'arrow-forward'} size={36} color="#ffffff" />
  </View>
);

/** 안내선 테두리가 줄어들어 view.startedAt + LIVENESS.STEP_TIMEOUT_MS 에 다 사라진다. delayMs 동안은 가득 찬 채로 둔다 */
const CountdownRing = ({
  startedAt,
  delayMs,
  width,
  height,
}: Readonly<{ startedAt: number; delayMs: number; width: number; height: number }>) => {
  // hooks
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);

  const w = width - RING_WIDTH;
  const h = height - RING_WIDTH;
  const r = FRAME_RADIUS - RING_WIDTH / 2;
  const perimeter = 2 * (w + h) - 8 * r + 2 * Math.PI * r;

  // useEffect
  useEffect(() => {
    const remaining = Math.max(0, LIVENESS.STEP_TIMEOUT_MS - (Date.now() - startedAt));

    if (!reducedMotion) {
      const delayLeft = Math.min(remaining, Math.max(0, delayMs - (Date.now() - startedAt)));

      // 기다리는 동안은 가득 찬 채로 두고, 끝나는 시각은 그대로 둔다
      progress.value = delayLeft > 0 ? 1 : remaining / LIVENESS.STEP_TIMEOUT_MS;
      progress.value = withDelay(delayLeft, withTiming(0, { duration: remaining - delayLeft, easing: Easing.linear }));

      return () => cancelAnimation(progress);
    }

    // 연속 애니메이션 대신 칸이 끝날 때마다 한 번에 줄인다
    const slot = LIVENESS.STEP_TIMEOUT_MS / REDUCED_STEPS;
    let timeoutId: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = Math.max(0, LIVENESS.STEP_TIMEOUT_MS - (Date.now() - startedAt));
      const slotsLeft = Math.ceil(left / slot);

      progress.value = slotsLeft / REDUCED_STEPS;

      if (slotsLeft > 0) {
        timeoutId = setTimeout(tick, left - (slotsLeft - 1) * slot);
      }
    };

    tick();

    return () => clearTimeout(timeoutId);
  }, [startedAt, delayMs, reducedMotion]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: perimeter * (1 - progress.value) }));

  return (
    <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Rect
        x={RING_WIDTH / 2}
        y={RING_WIDTH / 2}
        width={w}
        height={h}
        rx={r}
        fill="none"
        stroke="#ffffff"
        strokeOpacity={0.25}
        strokeWidth={RING_WIDTH}
      />
      <AnimatedRect
        animatedProps={ringProps}
        x={RING_WIDTH / 2}
        y={RING_WIDTH / 2}
        width={w}
        height={h}
        rx={r}
        fill="none"
        stroke="#ffffff"
        strokeWidth={RING_WIDTH}
        strokeLinecap="round"
        strokeDasharray={perimeter}
      />
    </Svg>
  );
};

export default function LivenessGuide({ view, faceVisible, failed }: Readonly<LivenessGuideProps>) {
  // state
  const [frameSize, setFrameSize] = useState<{ width: number; height: number }>();

  // hooks
  const { t } = useTranslation();

  const prompting = !!view && !failed;
  const challenge = view?.phase === 'action' ? view.challenge : undefined;
  const promptIcon = challenge && CHALLENGE_ICONS[challenge];
  const promptText = prompting ? t(challenge ? `liveness.${challenge}` : 'liveness.front') : undefined;

  // useEffect
  // accessibilityLiveRegion 은 Android 전용이라 iOS 는 문구가 바뀔 때만 직접 읽어 준다
  useEffect(() => {
    if (Platform.OS === 'ios' && promptText) {
      AccessibilityInfo.announceForAccessibility(promptText);
    }
  }, [promptText]);

  return (
    <View className="flex-1" pointerEvents="none">
      {/* 위·아래 안내는 띄워 두어, 문구가 나타나거나 바뀌어도 가운데 안내선이 움직이지 않게 한다 */}
      <View className="absolute inset-x-0 top-0 z-10 items-center px-5" accessibilityLiveRegion="polite">
        {prompting && (
          <View className="rounded-container items-center gap-1 bg-black/70 px-6 py-3">
            <View className="flex-row items-center gap-3">
              {promptIcon && <Ionicons name={promptIcon} size={32} color="#ffffff" />}
              <Text
                className="shrink text-center text-3xl font-semibold text-white"
                lineBreakStrategyIOS="hangul-word"
                textBreakStrategy="balanced"
              >
                {promptText}
              </Text>
            </View>
            <Text className="text-base font-medium text-white/80">
              {t('liveness.step', { current: view.index + 1, total: view.total })}
            </Text>
          </View>
        )}
      </View>

      <View className="flex-1 items-center justify-center">
        <View
          className={
            // 상태는 색뿐 아니라 굵기·줄어드는 테두리·문구로도 전한다. 실패 뒤에는 faceVisible 을 믿지 않는다
            cx('aspect-[3/4] h-[62%] rounded-[32px]', {
              'border-error-dark border-[6px]': failed,
              'border-success-dark border-[6px]': !failed && !view && faceVisible,
              'border-4 border-white/70': !failed && !view && !faceVisible,
            })
          }
          onLayout={(e) => setFrameSize(e.nativeEvent.layout)}
        >
          {prompting && frameSize && (
            <CountdownRing
              startedAt={view.startedAt}
              delayMs={challenge ? 0 : WAIT_RING_DELAY_MS}
              width={frameSize.width}
              height={frameSize.height}
            />
          )}
          {prompting && (challenge === 'left' || challenge === 'right') && <TurnArrow side={challenge} />}
        </View>
      </View>

      <View className="absolute inset-x-0 bottom-0 items-center p-8">
        {!view && !failed && (
          <View className="rounded-container items-center gap-1 bg-black/70 px-6 py-3">
            <Text className="text-xl font-semibold text-white">{t('capture.guide')}</Text>
            <Text className="text-base text-white/80">{t('capture.auto')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
