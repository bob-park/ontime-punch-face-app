import { Text, TouchableOpacity, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import type { PunchKind } from '@/utils/punch';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

interface PunchButtonProps {
  kind: PunchKind;
  /** 좁은 화면: 아이콘과 글자를 가로로 놓는다 */
  compact?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export default function PunchButton({ kind, compact = false, disabled = false, onPress }: Readonly<PunchButtonProps>) {
  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();

  const isDark = colorScheme === 'dark';
  const isIn = kind === 'IN';
  const iconColor = isIn ? (isDark ? '#111111' : '#ffffff') : isDark ? '#ffffff' : '#000000';

  return (
    <TouchableOpacity
      className={cx('rounded-container min-h-24 flex-1 items-center justify-center p-4', {
        'flex-row gap-4': compact,
        'gap-4': !compact,
        'bg-accent dark:bg-accent-dark': isIn,
        'bg-surface dark:bg-surface-dark border border-black/8 dark:border-white/10': !isIn,
        'opacity-40': disabled,
      })}
      accessibilityRole="button"
      accessibilityLabel={t(isIn ? 'punch.in' : 'punch.out')}
      accessibilityState={{ disabled }}
      disabled={disabled}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View
        className={cx('items-center justify-center rounded-full', {
          'size-14': compact,
          'size-24': !compact,
          'bg-white/15 dark:bg-black/10': isIn,
          'bg-black/6 dark:bg-white/10': !isIn,
        })}
      >
        <Ionicons name={isIn ? 'log-in-outline' : 'log-out-outline'} size={compact ? 30 : 48} color={iconColor} />
      </View>
      <View className={cx({ 'items-center': !compact })}>
        <Text
          className={cx('text-4xl font-semibold', {
            'text-on-accent dark:text-on-accent-dark': isIn,
            'text-content dark:text-content-dark': !isIn,
          })}
        >
          {t(isIn ? 'punch.in' : 'punch.out')}
        </Text>
        <Text
          className={cx('text-base', {
            'text-on-accent/70 dark:text-on-accent-dark/70': isIn,
            'text-content-secondary dark:text-content-secondary-dark': !isIn,
          })}
        >
          {t(isIn ? 'punch.inHint' : 'punch.outHint')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
