import { useEffect, useState } from 'react';

import { Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Ionicons } from '@expo/vector-icons';

import UserAvatar from '@/shared/components/avatar/UserAvatar';
import dayjs from '@/shared/dayjs';
import { type PunchKind, type PunchOutcome, UNREGISTERED, earlyLeaveMinutes, failureMessageKey } from '@/utils/punch';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { Trans, useTranslation } from 'react-i18next';

const STAGGER_MS = 250;
const STAMP_MS = 410;
const STAMP_EASING = Easing.bezier(0.24, 1, 0.4, 1);

interface PunchOutcomeCardProps {
  outcome: PunchOutcome;
  name?: string;
  kind: PunchKind;
  at: string;
  index: number;
}

// 이 폭부터 도장을 문구 옆에 둔다
const WIDE_CARD = 440;

export default function PunchOutcomeCard({ outcome, name, kind, at, index }: Readonly<PunchOutcomeCardProps>) {
  // state
  const [cardWidth, setCardWidth] = useState<number>();

  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(reducedMotion ? 1 : 0);
  const stamp = useSharedValue(reducedMotion ? 1 : 0);
  const shake = useSharedValue(0);

  const earlyMinutes = earlyLeaveMinutes(outcome);
  const early = earlyMinutes > 0;

  // useEffect
  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    enter.value = withDelay(index * STAGGER_MS, withTiming(1, { duration: 300, easing: STAMP_EASING }));
    stamp.value = withDelay(index * STAGGER_MS + 200, withTiming(1, { duration: STAMP_MS, easing: STAMP_EASING }));

    if (early) {
      // 조기 퇴근: 도장이 찍힌 뒤 카드가 좌우로 한 번 흔들린다
      shake.value = withDelay(
        index * STAGGER_MS + 200 + STAMP_MS,
        withSequence(...[-8, 8, -6, 6, -3, 0].map((x) => withTiming(x, { duration: 70 }))),
      );
    }
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 30 }, { translateX: shake.value }],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: stamp.value,
    transform: [{ rotate: '-12deg' }, { scale: 3 - 2 * stamp.value }],
  }));

  const recorded = outcome.status === 'recorded';
  const unregistered = outcome.status === 'unregistered';
  const skipped = outcome.status === 'skipped';
  // skipped 는 미등록 얼굴일 수도 있다
  const anonymous = outcome.face.userUniqueId === UNREGISTERED;
  const punchLabel = t(kind === 'IN' ? 'punch.in' : 'punch.out');
  // 좁은 화면에서는 도장을 문구 아래로 내려 이름과 문구가 폭을 쓰게 한다
  // 도장을 옆에 둘지는 창이 아니라 카드 폭으로 정한다(세로로 든 태블릿은 창이 넓어도 카드가 좁다).
  // 재기 전에는 결과 화면의 배치(768pt 부터 두 칸)로 어림한다
  const wide = (cardWidth ?? (width >= 768 ? (width - 68) / 2 : width - 48)) >= WIDE_CARD;

  const time = (value: string) => dayjs(value).format('HH:mm');
  const punchedAt = (value: string) => t('result.punchedAt', { time: time(value), kind: punchLabel });
  // 60분 이상이면 "x시간 x분" 으로 보여 준다
  const earlyHours = Math.floor(earlyMinutes / 60);
  const earlyRest = earlyMinutes % 60;
  const earlyDuration = [
    earlyHours > 0 && t('result.hours', { count: earlyHours }),
    (earlyRest > 0 || earlyHours === 0) && t('result.minutes', { count: earlyRest }),
  ]
    .filter(Boolean)
    .join(' ');
  const recordedOutcome = outcome.status === 'recorded' ? outcome : undefined;
  const leaveAt = recordedOutcome?.leaveWorkAt;

  const failureKey = outcome.status === 'failed' ? failureMessageKey(outcome.reason) : undefined;

  const message = recorded
    ? early && leaveAt
      ? `${punchedAt(recordedOutcome?.clockOutTime ?? at)} · `
      : kind === 'IN' && leaveAt
        ? `${punchedAt(at)} · ${t('result.expectedLeave', { time: time(leaveAt) })}`
        : punchedAt(at)
    : unregistered
      ? t('result.unregistered')
      : skipped
        ? t('result.skipped')
        : outcome.status === 'failed'
          ? failureKey
            ? t(failureKey)
            : outcome.reason
          : t('result.failed');

  const stampBadge = recorded && (
    <Animated.View
      className={cx('rounded-element border-[3px] px-3 py-1', {
        'mt-2 self-start': !wide,
        'border-success dark:border-success-dark': !early,
        'border-warning-text dark:border-warning-text-dark': early,
      })}
      style={stampStyle}
    >
      <Text
        className={cx('text-xl font-bold', {
          'text-success dark:text-success-dark': !early,
          'text-warning-text dark:text-warning-text-dark': early,
        })}
      >
        {early ? t('result.earlyLeaveStamp') : punchLabel}
      </Text>
    </Animated.View>
  );

  return (
    <Animated.View
      className={cx('rounded-container flex flex-row items-center gap-4 p-5', {
        'bg-surface dark:bg-surface-dark': !early,
        'bg-warning-muted dark:bg-warning-muted-dark': early,
      })}
      style={cardStyle}
      onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
    >
      <UserAvatar
        userUniqueId={anonymous ? undefined : outcome.face.userUniqueId}
        name={anonymous ? '?' : name}
        size={52}
      />
      <View className="flex-1">
        <Text className="text-content dark:text-content-dark text-xl font-semibold" numberOfLines={1}>
          {anonymous
            ? t(skipped ? 'result.skippedTag' : 'result.unregisteredTag')
            : (name ?? outcome.face.userUniqueId)}
        </Text>
        <Text
          className={cx('text-base', {
            'text-content-secondary dark:text-content-secondary-dark': recorded && !early,
            'text-warning-text dark:text-warning-text-dark font-semibold': early,
            'text-warning-text dark:text-warning-text-dark': unregistered || skipped,
            'text-error-text dark:text-error-text-dark': outcome.status === 'failed',
          })}
          lineBreakStrategyIOS="hangul-word"
          textBreakStrategy="balanced"
        >
          {early && (
            <>
              <Ionicons name="warning-outline" size={16} color={colorScheme === 'dark' ? '#eec448' : '#765c00'} />{' '}
            </>
          )}
          {message}
          {early && leaveAt && (
            // 예상 시간과 이른 정도는 눈에 띄게 굵고 크게
            <Trans
              i18nKey="result.earlyLeave"
              values={{ time: time(leaveAt), duration: earlyDuration }}
              components={{ b: <Text className="text-content dark:text-content-dark text-lg font-bold" /> }}
            />
          )}
        </Text>
        {!wide && stampBadge}
      </View>
      {wide && stampBadge}
    </Animated.View>
  );
}
