import { useEffect, useState } from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import type { PinLength } from '@/utils/pin';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

interface PinPadProps {
  title: string;
  description?: string;
  length: PinLength;
  /** 주면 4자리 / 6자리 선택을 보여 준다 (새 PIN 을 정할 때) */
  onLengthChange?: (length: PinLength) => void;
  /** 자릿수 선택이 없는 단계에서도 그 자리만큼 비워 두어 단계가 바뀌어도 카드 높이가 같게 한다 */
  reserveLengthRow?: boolean;
  error?: string;
  disabled?: boolean;
  onComplete: (pin: string) => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];
const LENGTHS: PinLength[] = [4, 6];

/** 흰 카드 안의 PIN 입력: 자물쇠, 안내, 점, 숫자판. 자릿수만큼 입력하면 onComplete 를 부르고 비운다. */
export default function PinPad({
  title,
  description,
  length,
  onLengthChange,
  reserveLengthRow = false,
  error,
  disabled = false,
  onComplete,
}: Readonly<PinPadProps>) {
  // state
  const [digits, setDigits] = useState<string>('');

  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#ffffff' : '#000000';

  // useEffect
  useEffect(() => {
    setDigits('');
  }, [length]);

  // handle
  const handlePress = (key: string) => {
    if (key === 'back') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }

    const next = digits + key;

    if (next.length < length) {
      setDigits(next);
      return;
    }

    setDigits('');
    onComplete(next);
  };

  return (
    <View className="bg-surface dark:bg-surface-dark rounded-container w-96 max-w-full items-center gap-4 p-8">
      <View className="size-12 items-center justify-center rounded-full bg-black/6 dark:bg-white/10">
        <Ionicons name="lock-closed-outline" size={24} color={iconColor} />
      </View>
      <View className="items-center gap-1">
        <Text
          className="text-content dark:text-content-dark text-center text-xl font-semibold"
          accessibilityRole="header"
        >
          {title}
        </Text>
        {description && (
          <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-sm">
            {description}
          </Text>
        )}
      </View>

      {!onLengthChange && reserveLengthRow && <View className="h-13" />}
      {onLengthChange && (
        <View className="bg-body dark:bg-body-dark rounded-element h-13 flex-row p-1" accessibilityRole="radiogroup">
          {LENGTHS.map((option) => (
            <TouchableOpacity
              key={option}
              className={cx('rounded-inner min-h-11 justify-center px-5', {
                'bg-surface dark:bg-surface-dark': length === option,
              })}
              accessibilityRole="radio"
              accessibilityState={{ selected: length === option }}
              onPress={() => onLengthChange(option)}
            >
              <Text
                className={cx('text-sm font-semibold', {
                  'text-content dark:text-content-dark': length === option,
                  'text-content-secondary dark:text-content-secondary-dark': length !== option,
                })}
              >
                {t('pin.digits', { count: option })}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View
        className="flex-row gap-3"
        accessibilityLabel={t('pin.entered', { count: digits.length, total: length })}
        accessibilityLiveRegion="polite"
      >
        {Array.from({ length }, (_, index) => (
          <View
            key={index}
            className={cx('size-4 rounded-full border-2', {
              'bg-accent dark:bg-accent-dark border-accent dark:border-accent-dark': index < digits.length,
              'border-divider dark:border-divider-dark': index >= digits.length,
            })}
          />
        ))}
      </View>

      <Text
        className="text-error-text dark:text-error-text-dark h-10 text-center text-sm font-medium"
        accessibilityLiveRegion="polite"
        numberOfLines={2}
      >
        {error ?? ' '}
      </Text>

      <View className={cx('w-72 flex-row flex-wrap justify-between gap-y-3', { 'opacity-40': disabled })}>
        {KEYS.map((key, index) =>
          key === '' ? (
            <View key={index} className="size-20" />
          ) : (
            <TouchableOpacity
              key={index}
              className={cx('rounded-element size-20 items-center justify-center', {
                'bg-body dark:bg-body-dark': key !== 'back',
              })}
              accessibilityRole="button"
              accessibilityLabel={key === 'back' ? t('pin.backspace') : key}
              disabled={disabled || (key === 'back' && digits.length === 0)}
              onPress={() => handlePress(key)}
            >
              {key === 'back' ? (
                <Ionicons name="backspace-outline" size={30} color={iconColor} />
              ) : (
                <Text className="text-content dark:text-content-dark text-3xl font-semibold">{key}</Text>
              )}
            </TouchableOpacity>
          ),
        )}
      </View>
    </View>
  );
}
