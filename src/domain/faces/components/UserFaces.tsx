import { useState } from 'react';

import { Alert, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';

import FaceTile from '@/domain/faces/components/FaceTile';
import { useDeleteFace, useRegisterFace, useUserFaces } from '@/domain/faces/queries/faces';
import { useUserSummary } from '@/domain/users/queries/users';
import { ApiError } from '@/shared/api';
import toUploadJpeg from '@/shared/components/camera/toUploadJpeg';
import LoadingRing from '@/shared/components/loading/LoadingRing';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';
import { type FaceErrorKey, faceErrorKey } from '@/utils/faceError';

import { useTranslation } from 'react-i18next';

export default function UserFaces({ userUniqueId }: Readonly<{ userUniqueId: string }>) {
  // state
  const [errorKey, setErrorKey] = useState<FaceErrorKey>();
  const [preparing, setPreparing] = useState<boolean>(false);

  // hooks
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  const router = useRouter();
  const { width } = useWindowDimensions();

  // queries
  const { user } = useUserSummary({ id: userUniqueId });
  const { faces, total, isLoading, fetchNextPage, hasNextPage } = useUserFaces({ userUniqueId });
  const handleError = (error: ApiError) => setErrorKey(faceErrorKey(error.status));
  const { registerFace, isLoading: isRegistering } = useRegisterFace(
    { userUniqueId },
    { onSuccess: () => setErrorKey(undefined), onError: handleError },
  );
  const { deleteFace } = useDeleteFace({ userUniqueId }, { onError: handleError });

  // handle
  const handlePick = async () => {
    setErrorKey(undefined);

    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = result.assets?.[0];

    if (result.canceled || !asset) {
      return;
    }

    setPreparing(true);

    try {
      const photo = await toUploadJpeg(asset.uri, { width: asset.width, height: asset.height });

      registerFace({ imageUri: photo.uri });
    } catch (err) {
      console.error(err);
      setErrorKey('faces.error.image');
    } finally {
      setPreparing(false);
    }
  };

  const handleDelete = (id: number) => {
    Alert.alert(t('faces.deleteTitle'), t('faces.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('faces.delete'), style: 'destructive', onPress: () => deleteFace(id) },
    ]);
  };

  const busy = preparing || isRegistering;
  const columns = width >= 1024 ? 3 : 2;

  return (
    <View className="flex-1 gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View>
          <Text className="text-content dark:text-content-dark text-2xl font-semibold" accessibilityRole="header">
            {user?.username ?? ' '}
          </Text>
          <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
            {t('faces.count', { count: total })}
          </Text>
        </View>
        <View className="flex-row gap-2">
          <TouchableOpacity
            className="border-divider dark:border-divider-dark bg-surface dark:bg-surface-dark rounded-element min-h-11 justify-center border px-4"
            accessibilityRole="button"
            disabled={busy}
            onPress={handlePick}
          >
            <Text className="text-content dark:text-content-dark text-base font-semibold">{t('faces.pick')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="bg-accent dark:bg-accent-dark rounded-element min-h-11 justify-center px-4"
            accessibilityRole="button"
            disabled={busy}
            onPress={() => router.push({ pathname: '/face-capture', params: { userId: userUniqueId } })}
          >
            <Text className="text-on-accent dark:text-on-accent-dark text-base font-semibold">{t('faces.camera')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {busy && (
        <View className="flex-row items-center gap-2">
          <LoadingRing size={24} />
          <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
            {t('faces.registering')}
          </Text>
        </View>
      )}
      {errorKey && (
        <View className="bg-error-muted dark:bg-error-muted-dark rounded-element p-3" accessibilityLiveRegion="polite">
          <Text className="text-error-text dark:text-error-text-dark text-base font-medium">{t(errorKey)}</Text>
        </View>
      )}

      {isLoading ? (
        <LoadingRing className="flex-1 justify-center" />
      ) : faces.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-base">
            {t('faces.empty')}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="flex-row flex-wrap gap-3"
          contentContainerStyle={{ paddingBottom: tabBarSpace }}
          showsVerticalScrollIndicator={false}
          onMomentumScrollEnd={() => hasNextPage && fetchNextPage()}
        >
          {faces.map((face) => (
            <View key={face.id} style={{ width: `${(100 - (columns - 1) * 2) / columns}%` }}>
              <FaceTile face={face} onDelete={() => handleDelete(face.id)} />
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
