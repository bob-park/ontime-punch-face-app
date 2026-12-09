import { useContext } from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import RoleBadge from '@/domain/users/components/RoleBadge';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

export default function Forbidden() {
  // context
  const { userinfo, onLogout } = useContext(AuthContext);

  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full items-center justify-center p-6">
      <View className="bg-surface dark:bg-surface-dark rounded-container w-full max-w-md items-center gap-4 p-6">
        <View className="bg-warning-muted dark:bg-warning-muted-dark size-16 items-center justify-center rounded-full">
          <Ionicons name="lock-closed-outline" size={30} color={colorScheme === 'dark' ? '#eec448' : '#765c00'} />
        </View>
        <View className="items-center gap-1">
          <Text
            className="text-content dark:text-content-dark text-center text-2xl font-semibold"
            accessibilityRole="header"
          >
            {t('forbidden.title')}
          </Text>
          <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-base">
            {t('forbidden.description')}
          </Text>
        </View>

        <View className="bg-body dark:bg-body-dark rounded-element w-full flex-row items-center gap-3 p-3">
          <UserAvatar userUniqueId={userinfo?.sub} name={userinfo?.name} />
          <View className="flex-1 gap-1">
            <Text className="text-content dark:text-content-dark text-base font-semibold" numberOfLines={1}>
              {userinfo?.name} · {userinfo?.userId}
            </Text>
            <View className="items-start">
              <RoleBadge role={userinfo?.role} />
            </View>
          </View>
        </View>

        <TouchableOpacity
          className="bg-accent dark:bg-accent-dark rounded-element min-h-12 w-full items-center justify-center px-4"
          accessibilityRole="button"
          onPress={onLogout}
        >
          <Text className="text-on-accent dark:text-on-accent-dark text-base font-semibold">{t('common.logout')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
