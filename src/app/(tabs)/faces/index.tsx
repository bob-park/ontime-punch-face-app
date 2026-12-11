import { useState } from 'react';

import { Text, View, useWindowDimensions } from 'react-native';

import { useRouter } from 'expo-router';

import UserFaces from '@/domain/faces/components/UserFaces';
import UserList from '@/domain/faces/components/UserList';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';

import { useTranslation } from 'react-i18next';

export default function Faces() {
  // state
  const [selectedId, setSelectedId] = useState<string>();

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const wide = width >= 768;
  const tabBarSpace = useTabBarSpace();

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <View className={`flex-1 flex-row gap-5 pt-4 ${wide ? 'px-8' : 'px-4'}`}>
        <View className={wide ? 'flex-[0.8]' : 'flex-1'} style={{ paddingBottom: tabBarSpace }}>
          <UserList
            selectedId={wide ? selectedId : undefined}
            onSelect={(user) =>
              wide ? setSelectedId(user.id) : router.push({ pathname: '/faces/[userId]', params: { userId: user.id } })
            }
          />
        </View>
        {wide && (
          <View className="flex-[1.4]">
            {selectedId ? (
              <UserFaces key={selectedId} userUniqueId={selectedId} />
            ) : (
              <View className="flex-1 items-center justify-center" style={{ paddingBottom: tabBarSpace }}>
                <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-lg">
                  {t('faces.selectUser')}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
