import { useEffect, useState } from 'react';

import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useFonts } from 'expo-font';

import dayjs from '@/shared/dayjs';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const RING_LENGTH = 2 * Math.PI * 44;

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
  const hour = now.getHours();
  const day = now.getDay();
  // 1분에 한 번 눈을 깜빡인다
  const blink = seconds === 0;
  const ringSize = compact ? 104 : 150;

  return (
    <View className="flex-row items-center gap-5">
      <View style={{ width: ringSize, height: ringSize }} accessible={false}>
        <Svg width={ringSize} height={ringSize} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} fill="none" stroke={isDark ? '#ffffff1a' : '#0000000f'} strokeWidth={7} />
          <Circle
            cx={50}
            cy={50}
            r={44}
            fill="none"
            stroke={isDark ? '#64af4c' : '#198100'}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={[(seconds / 60) * RING_LENGTH, RING_LENGTH]}
            rotation={-90}
            origin="50, 50"
          />
          <Path
            d={blink ? 'M38 46h.1M62 46h.1M36 58c8 8 20 8 28 0' : 'M38 42v7M62 42v7M36 58c8 8 20 8 28 0'}
            fill="none"
            stroke={isDark ? '#ffffff' : '#000000'}
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>

      <View className="flex-1 items-start gap-1">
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
            {t(hour < 12 ? 'clock.morning' : hour < 18 ? 'clock.afternoon' : 'clock.evening')}
          </Text>
        </View>
      </View>
    </View>
  );
}
