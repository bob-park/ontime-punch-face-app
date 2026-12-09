import { Text, TouchableOpacity, View } from 'react-native';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import UserFaces from '@/domain/faces/components/UserFaces';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

export default function UserFacesPage() {
  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const { userId } = useLocalSearchParams<{ userId: string }>();

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <View className="flex-1 gap-2 px-4">
        <TouchableOpacity
          className="min-h-11 flex-row items-center gap-1 self-start pr-3"
          accessibilityRole="button"
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color={colorScheme === 'dark' ? '#ffffff' : '#000000'} />
          <Text className="text-content dark:text-content-dark text-base font-medium">{t('faces.users')}</Text>
        </TouchableOpacity>
        <UserFaces userUniqueId={userId} />
      </View>
    </SafeAreaView>
  );
}
