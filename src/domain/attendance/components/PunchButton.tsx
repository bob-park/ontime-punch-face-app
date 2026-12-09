import { Text, TouchableOpacity, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import type { PunchKind } from '@/utils/punch';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

interface PunchButtonProps {
  kind: PunchKind;
  disabled?: boolean;
  onPress: () => void;
}

export default function PunchButton({ kind, disabled = false, onPress }: Readonly<PunchButtonProps>) {
  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();

  const isDark = colorScheme === 'dark';
  const isIn = kind === 'IN';
  const iconColor = isIn ? (isDark ? '#111111' : '#ffffff') : isDark ? '#ffffff' : '#000000';

  return (
    <TouchableOpacity
      className={cx('rounded-container min-h-24 flex-1 flex-row items-center justify-center gap-4 p-4', {
        'bg-accent dark:bg-accent-dark': isIn,
        'bg-surface dark:bg-surface-dark border-divider dark:border-divider-dark border': !isIn,
        'opacity-40': disabled,
      })}
      accessibilityRole="button"
      accessibilityLabel={t(isIn ? 'punch.in' : 'punch.out')}
      accessibilityState={{ disabled }}
      disabled={disabled}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Ionicons name={isIn ? 'log-in-outline' : 'log-out-outline'} size={52} color={iconColor} />
      <View>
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
