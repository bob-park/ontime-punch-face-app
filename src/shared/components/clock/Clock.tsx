import { useEffect, useState } from 'react';

import { Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { useFonts } from 'expo-font';

import dayjs from '@/shared/dayjs';
import { greetingKey } from '@/utils/greeting';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const RING_LENGTH = 2 * Math.PI * 44;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

// 눈 깜빡임: 이 간격마다 한 번, 감았다(80ms) 뜬다(120ms)
const BLINK_INTERVAL_MS = 3_600;
const EYE_Y = 45.5;
const EYE_HALF = 3.5;

export default function Clock({ compact = false }: Readonly<{ compact?: boolean }>) {
  // state
  const [now, setNow] = useState<Date>(new Date());

  // hooks
  const { t, i18n } = useTranslation();
  const { colorScheme } = useColorScheme();
  // 숫자에만 둥근 글꼴을 쓴다(Astryx 의 Figtree 규칙에서 이 시계만 예외). 불러오기 전에는 시스템 글꼴로 보인다.
  const [fontLoaded] = useFonts({ Fredoka: require('@/assets/fonts/Fredoka-SemiBold.ttf') });

  // useEffect
  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 1_000);

    return () => clearInterval(intervalId);
  }, []);

  const isDark = colorScheme === 'dark';
  const seconds = now.getSeconds();
  const progress = useSharedValue(seconds / 60);

  // 초 고리: 매초 다음 초 위치까지 1초 동안 일정한 속도로 채워 끊김 없이 차오르게 한다
  useEffect(() => {
    if (seconds === 0) {
      progress.value = 0;
    }

    progress.value = withTiming((seconds + 1) / 60, { duration: 1_000, easing: Easing.linear });
  }, [seconds]);

  // 눈 깜빡임 (1 = 뜬 눈, 0 = 감은 눈). 동작 줄이기에서는 깜빡이지 않는다
  const reducedMotion = useReducedMotion();
  const eyeOpen = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    eyeOpen.value = withRepeat(
      withSequence(withDelay(BLINK_INTERVAL_MS, withTiming(0, { duration: 80 })), withTiming(1, { duration: 120 })),
      -1,
    );
  }, [reducedMotion]);

  const eyeProps = useAnimatedProps(() => ({
    y1: EYE_Y - EYE_HALF * eyeOpen.value,
    y2: EYE_Y + EYE_HALF * eyeOpen.value,
  }));

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LENGTH * (1 - progress.value) }));
  const hour = now.getHours();
  const day = now.getDay();
  const ringSize = compact ? 104 : 150;

  return (
    <View className="flex-row items-center justify-center gap-5">
      <View style={{ width: ringSize, height: ringSize }} accessible={false}>
        <Svg width={ringSize} height={ringSize} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} fill="none" stroke={isDark ? '#ffffff1a' : '#0000000f'} strokeWidth={7} />
          <AnimatedCircle
            animatedProps={ringProps}
            cx={50}
            cy={50}
            r={44}
            fill="none"
            stroke={isDark ? '#64af4c' : '#198100'}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            rotation={-90}
            origin="50, 50"
          />
          {[38, 62].map((x) => (
            <AnimatedLine
              key={x}
              animatedProps={eyeProps}
              x1={x}
              x2={x}
              stroke={isDark ? '#ffffff' : '#000000'}
              strokeWidth={5}
              strokeLinecap="round"
            />
          ))}
          <Path
            d="M36 58c8 8 20 8 28 0"
            fill="none"
            stroke={isDark ? '#ffffff' : '#000000'}
            strokeWidth={5}
            strokeLinecap="round"
          />
        </Svg>
      </View>

      <View className="shrink items-start gap-1">
        <Text className="text-content-secondary dark:text-content-secondary-dark text-base font-medium">
          {now.toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric' })}{' '}
          {/* 토요일은 파랑, 일요일은 빨강 */}
          <Text
            className={cx({
              'text-info-text dark:text-info-text-dark': day === 6,
              'text-error-text dark:text-error-text-dark': day === 0,
            })}
          >
            {now.toLocaleDateString(i18n.language, { weekday: 'long' })}
          </Text>
        </Text>
        <Text
          className={`text-content dark:text-content-dark ${compact ? 'text-6xl' : 'text-7xl'}`}
          style={{ fontFamily: fontLoaded ? 'Fredoka' : undefined, fontVariant: ['tabular-nums'] }}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {dayjs(now).format('HH:mm')}
        </Text>
        <View className="bg-success-muted dark:bg-success-muted-dark mt-1 rounded-full px-3 py-1">
          <Text className="text-success-text dark:text-success-text-dark text-sm font-semibold">
            {t(greetingKey(hour))}
          </Text>
        </View>
      </View>
    </View>
  );
}
