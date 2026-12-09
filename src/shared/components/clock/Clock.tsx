import { useEffect, useState } from 'react';

import { Text, View } from 'react-native';

import dayjs from '@/shared/dayjs';

import { useTranslation } from 'react-i18next';

export default function Clock({ compact = false }: Readonly<{ compact?: boolean }>) {
  // state
  const [now, setNow] = useState<Date>(new Date());

  // hooks
  const { i18n } = useTranslation();

  // useEffect
  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 1_000);

    return () => clearInterval(intervalId);
  }, []);

  return (
    <View>
      <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
        {now.toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
      </Text>
      <View className="flex flex-row items-baseline">
        <Text
          className={`text-content dark:text-content-dark font-semibold ${compact ? 'text-6xl' : 'text-8xl'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {dayjs(now).format('HH:mm')}
        </Text>
        <Text
          className={`text-content-secondary dark:text-content-secondary-dark font-semibold ${compact ? 'text-2xl' : 'text-4xl'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {dayjs(now).format(':ss')}
        </Text>
      </View>
    </View>
  );
}
