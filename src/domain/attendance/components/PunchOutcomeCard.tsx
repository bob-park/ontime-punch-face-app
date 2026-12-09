import { useEffect } from 'react';

import { Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import UserAvatar from '@/shared/components/avatar/UserAvatar';
import dayjs from '@/shared/dayjs';
import { NO_CLOCK_IN_TODAY, type PunchKind, type PunchOutcome } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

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

export default function PunchOutcomeCard({ outcome, name, kind, at, index }: Readonly<PunchOutcomeCardProps>) {
  // hooks
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(reducedMotion ? 1 : 0);
  const stamp = useSharedValue(reducedMotion ? 1 : 0);

  // useEffect
  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    enter.value = withDelay(index * STAGGER_MS, withTiming(1, { duration: 300, easing: STAMP_EASING }));
    stamp.value = withDelay(index * STAGGER_MS + 200, withTiming(1, { duration: STAMP_MS, easing: STAMP_EASING }));
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 30 }],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: stamp.value,
    transform: [{ rotate: '-12deg' }, { scale: 3 - 2 * stamp.value }],
  }));

  const recorded = outcome.status === 'recorded';
  const unregistered = outcome.status === 'unregistered';
  const punchLabel = t(kind === 'IN' ? 'punch.in' : 'punch.out');

  const message = recorded
    ? `${dayjs(at).format('HH:mm')} ${punchLabel}`
    : unregistered
      ? t('result.unregistered')
      : outcome.status === 'failed' && outcome.reason === NO_CLOCK_IN_TODAY
        ? t('result.noClockInToday')
        : outcome.status === 'failed' && outcome.reason !== 'UNKNOWN'
          ? outcome.reason
          : t('result.failed');

  return (
    <Animated.View
      className="bg-surface dark:bg-surface-dark rounded-container flex flex-row items-center gap-4 p-5"
      style={cardStyle}
    >
      <UserAvatar userUniqueId={unregistered ? undefined : outcome.face.userUniqueId} size={52} />
      <View className="flex-1">
        <Text className="text-content dark:text-content-dark text-xl font-semibold" numberOfLines={1}>
          {unregistered ? t('result.unregisteredTag') : (name ?? outcome.face.userUniqueId)}
        </Text>
        <Text
          className={cx('text-base', {
            'text-content-secondary dark:text-content-secondary-dark': recorded,
            'text-warning-text dark:text-warning-text-dark': unregistered,
            'text-error-text dark:text-error-text-dark': outcome.status === 'failed',
          })}
          numberOfLines={2}
        >
          {message}
        </Text>
      </View>
      {recorded && (
        <Animated.View
          className="border-success dark:border-success-dark rounded-xl border-[3px] px-3 py-1"
          style={stampStyle}
        >
          <Text className="text-success dark:text-success-dark text-xl font-bold">{punchLabel}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}
