import { useEffect, useState } from 'react';

import { Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useFonts } from 'expo-font';

import { Ionicons } from '@expo/vector-icons';

import dayjs from '@/shared/dayjs';
import { minutesBetween } from '@/utils/punch';

import type { TFunction } from 'i18next';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

// "18:02" 의 폭은 글자 크기의 약 2.7배다. 카드 폭에 맞춰 키우되 이 범위 안에서
const DIGIT_SIZE_MIN = 64;
const DIGIT_SIZE_MAX = 160;
const CARD_PADDING = 24;
// 둥근 막대 1 의 굵기·높이·위치(글자 크기 대비). 글꼴의 다른 숫자 획과 눈으로 맞춘 값
const ONE_WIDTH = 0.2;
const ONE_HEIGHT = 0.7;
const ONE_TOP = 0.2;
const digitStyle = (size: number, fontFamily?: string) => ({
  fontFamily,
  fontSize: size,
  lineHeight: Math.round(size * 1.1),
  fontVariant: ['tabular-nums' as const],
});
const DIGIT_CLASS = 'text-content dark:text-content-dark font-extrabold';
// 0~9 를 두 번 쌓아 어느 숫자에서 출발해도 한 바퀴 더 굴러 도착하게 한다
const REEL = Array.from({ length: 20 }, (_, n) => n % 10);

const ROLL_MS = 1100;
const ROLL_STAGGER_MS = 90;
const ROLL_EASING = Easing.bezier(0.24, 1, 0.4, 1);
// 마지막 자리가 멈추는 때
const SETTLE_MS = ROLL_MS + ROLL_STAGGER_MS * 3;
const POP_MS = 400;
const CONFETTI_MS = 1100;
const CONFETTI_COUNT = 28;
const CONFETTI_CLASSES = [
  'bg-success dark:bg-success-dark',
  'bg-info dark:bg-info-dark',
  'bg-warning dark:bg-warning-dark',
  'bg-error dark:bg-error-dark',
];

interface Piece {
  x: number;
  y: number;
  rotate: number;
}

/** 60분 이상이면 "x시간 x분" 으로 만든다 */
export function formatDuration(minutes: number, t: TFunction): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return [
    hours > 0 && t('result.hours', { count: hours }),
    (rest > 0 || hours === 0) && t('result.minutes', { count: rest }),
  ]
    .filter(Boolean)
    .join(' ');
}

function RollDigit({
  from,
  to,
  index,
  still,
  size,
  fontFamily,
}: Readonly<{ from: number; to: number; index: number; still: boolean; size: number; fontFamily?: string }>) {
  const style = digitStyle(size, fontFamily);
  const height = style.lineHeight;

  // hooks
  const end = -(10 + to) * height;
  const offset = useSharedValue(still ? end : -from * height);

  // useEffect
  useEffect(() => {
    if (still) {
      return;
    }

    offset.value = withDelay(index * ROLL_STAGGER_MS, withTiming(end, { duration: ROLL_MS, easing: ROLL_EASING }));
  }, []);

  const reelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={reelStyle}>
        {REEL.map((digit, n) => (
          // 줄 높이를 직접 정해 글자 측정값(시스템 글자 크기, 픽셀 반올림)에 따라 어긋나지 않게 한다
          <View key={n} className="items-center justify-center" style={{ height }}>
            {/* 1 은 글꼴의 꺾인 머리 없이 둥근 막대로 그린다. 폭은 보이지 않는 0 으로 다른 숫자와 맞춘다 */}
            <Text className={DIGIT_CLASS} style={[style, digit === 1 && { opacity: 0 }]} allowFontScaling={false}>
              {digit === 1 ? 0 : digit}
            </Text>
            {digit === 1 && (
              <View
                className="bg-content dark:bg-content-dark absolute rounded-full"
                style={{ width: size * ONE_WIDTH, height: size * ONE_HEIGHT, top: size * ONE_TOP }}
              />
            )}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

function ConfettiPiece({
  piece,
  progress,
  className,
}: Readonly<{ piece: Piece; progress: SharedValue<number>; className: string }>) {
  const style = useAnimatedStyle(() => ({
    // 출발 전에는 보이지 않는다
    opacity: progress.value === 0 ? 0 : 1 - progress.value,
    transform: [
      { translateX: piece.x * progress.value },
      { translateY: (piece.y + 50) * progress.value },
      { rotate: `${piece.rotate * progress.value}deg` },
    ],
  }));

  return <Animated.View className={`absolute h-[11px] w-[7px] rounded-sm ${className}`} style={style} />;
}

export default function LeaveTimeCard({ at, leaveAt }: Readonly<{ at: string; leaveAt: string }>) {
  // state
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: CONFETTI_COUNT }, (_, n) => {
      const angle = (n / CONFETTI_COUNT) * Math.PI * 2;
      const distance = 60 + Math.random() * 80;

      return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rotate: Math.random() * 720 - 360 };
    }),
  );

  // hooks
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { colorScheme } = useColorScheme();
  // 홈 화면 시계와 같은 둥근 글꼴. 불러오기 전에는 시스템 글꼴로 보인다
  const [fontLoaded] = useFonts({ Fredoka: require('@/assets/fonts/Fredoka-SemiBold.ttf') });
  const fontFamily = fontLoaded ? 'Fredoka' : undefined;
  const reducedMotion = useReducedMotion();
  const pop = useSharedValue(1);
  const badge = useSharedValue(reducedMotion ? 1 : 0);
  const twinkle = useSharedValue(1);
  const confetti = useSharedValue(0);

  // useEffect
  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    // 문구 배지가 통 튀어나오고, 양옆 반짝이는 계속 깜빡인다
    badge.value = withSequence(
      withTiming(1.12, { duration: 260, easing: ROLL_EASING }),
      withTiming(1, { duration: 150 }),
    );
    twinkle.value = withRepeat(withTiming(0.35, { duration: 600 }), -1, true);
    pop.value = withDelay(
      SETTLE_MS,
      withSequence(withTiming(1.14, { duration: POP_MS / 2 }), withTiming(1, { duration: POP_MS / 2 })),
    );
    confetti.value = withDelay(SETTLE_MS, withTiming(1, { duration: CONFETTI_MS, easing: Easing.out(Easing.quad) }));
  }, []);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, badge.value),
    transform: [{ scale: badge.value }],
  }));
  const twinkleStyle = useAnimatedStyle(() => ({
    opacity: twinkle.value,
    transform: [{ scale: 0.8 + 0.2 * twinkle.value }],
  }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const wide = width >= 768;
  // 결과 화면의 배치(768pt 부터 두 칸)로 어림한 카드 폭
  const cardWidth = wide ? (width - 68) / 2 : width - 48;
  const size = Math.max(DIGIT_SIZE_MIN, Math.min(DIGIT_SIZE_MAX, Math.floor((cardWidth - CARD_PADDING * 2) / 2.9)));
  const sparkle = (
    <Animated.View style={twinkleStyle}>
      <Ionicons name="sparkles" size={wide ? 24 : 18} color={colorScheme === 'dark' ? '#90ca90' : '#1f6a24'} />
    </Animated.View>
  );
  const leaveTime = dayjs(leaveAt).format('HH:mm');
  const from = dayjs(at).format('HHmm');
  const to = dayjs(leaveAt).format('HHmm');
  const minutes = minutesBetween(at, leaveAt);
  const punchedAt = t('result.punchedAt', { time: dayjs(at).format('HH:mm'), kind: t('punch.in') });

  const digit = (index: number) => (
    <RollDigit
      from={Number(from[index])}
      to={Number(to[index])}
      index={index}
      still={reducedMotion}
      size={size}
      fontFamily={fontFamily}
    />
  );

  return (
    <View
      className="bg-surface dark:bg-surface-dark rounded-container items-center justify-center gap-2 p-6"
      // 한 번에 한 명만 기록하므로 화면 높이의 1/3 을 퇴근 시간에 쓴다
      style={{ minHeight: height / 3 }}
      accessible
      accessibilityLabel={`${t('result.leaveTitle')} ${leaveTime}`}
    >
      <Animated.View
        className="bg-success-muted dark:bg-success-muted-dark flex-row items-center gap-2 rounded-full px-4 py-1.5"
        style={badgeStyle}
      >
        {sparkle}
        <Text className={`text-success-text dark:text-success-text-dark font-bold ${wide ? 'text-2xl' : 'text-lg'}`}>
          {t('result.leaveTitle')}
        </Text>
        {sparkle}
      </Animated.View>
      <View className="items-center justify-center">
        <Animated.View className="flex-row" style={popStyle}>
          {digit(0)}
          {digit(1)}
          <Text className={DIGIT_CLASS} style={digitStyle(size, fontFamily)} allowFontScaling={false}>
            :
          </Text>
          {digit(2)}
          {digit(3)}
        </Animated.View>
        {!reducedMotion && (
          <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
            {pieces.map((piece, n) => (
              <ConfettiPiece
                key={n}
                // 글자가 커진 만큼 더 멀리 퍼진다
                piece={{ ...piece, x: (piece.x * size) / 64, y: (piece.y * size) / 64 }}
                progress={confetti}
                className={CONFETTI_CLASSES[n % CONFETTI_CLASSES.length]}
              />
            ))}
          </View>
        )}
      </View>
      <Text className={`text-content-secondary dark:text-content-secondary-dark ${wide ? 'text-xl' : 'text-base'}`}>
        {minutes > 0 ? `${punchedAt} · ${t('result.leaveIn', { duration: formatDuration(minutes, t) })}` : punchedAt}
      </Text>
    </View>
  );
}
