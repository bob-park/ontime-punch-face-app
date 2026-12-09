import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import PunchBadge from '@/domain/attendance/components/PunchBadge';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import dayjs from '@/shared/dayjs';
import { useStore } from '@/shared/store/rootStore';

import { useTranslation } from 'react-i18next';

export default function RecentPunchList({ limit }: Readonly<{ limit?: number }>) {
  // store
  const recentPunches = useStore((store) => store.recentPunches);
  const clearRecentPunches = useStore((store) => store.clearRecentPunches);

  // hooks
  const { t } = useTranslation();

  // handle
  const handleFormat = (at: string) => {
    const time = dayjs(at);

    if (time.isSame(dayjs(), 'day')) {
      return time.format('HH:mm');
    }

    if (time.isSame(dayjs().subtract(1, 'day'), 'day')) {
      return `${t('home.yesterday')} ${time.format('HH:mm')}`;
    }

    return time.format('M/D HH:mm');
  };

  const handleClear = () => {
    Alert.alert(t('home.recentClearTitle'), t('home.recentClearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('home.recentClear'), style: 'destructive', onPress: clearRecentPunches },
    ]);
  };

  const items = limit ? recentPunches.slice(0, limit) : recentPunches;

  return (
    <View className="bg-surface dark:bg-surface-dark rounded-container flex-1 p-5">
      <View className="mb-2 min-h-11 flex-row items-center justify-between">
        <Text className="text-content dark:text-content-dark text-lg font-semibold">{t('home.recent')}</Text>
        {recentPunches.length > 0 && (
          <TouchableOpacity className="min-h-11 justify-center pl-3" accessibilityRole="button" onPress={handleClear}>
            <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
              {t('home.recentClear')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {items.length === 0 ? (
        <View className="flex-1 items-center justify-center py-6">
          <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-base">
            {t('home.recentEmpty')}
          </Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {items.map((item, index) => (
            <View
              key={`${item.userUniqueId}-${item.at}-${item.kind}`}
              className={`flex flex-row items-center gap-3 py-3 ${index > 0 ? 'border-divider/50 dark:border-divider-dark/50 border-t' : ''}`}
            >
              <UserAvatar userUniqueId={item.userUniqueId} name={item.username} />
              <View className="flex-1">
                <Text className="text-content dark:text-content-dark text-base font-semibold" numberOfLines={1}>
                  {item.username}
                </Text>
                <Text
                  className="text-content-secondary dark:text-content-secondary-dark text-sm"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {handleFormat(item.at)}
                </Text>
              </View>
              <PunchBadge kind={item.kind} />
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
