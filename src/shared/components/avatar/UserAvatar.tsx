import { View } from 'react-native';

import { Image } from 'expo-image';

import { getUserAvatarUrl } from '@/domain/users/apis/users';

export default function UserAvatar({ userUniqueId, size = 40 }: Readonly<{ userUniqueId?: string; size?: number }>) {
  return (
    <View
      className="bg-accent-muted dark:bg-accent-muted-dark overflow-hidden rounded-full"
      style={{ width: size, height: size }}
    >
      {userUniqueId && (
        <Image
          style={{ width: size, height: size }}
          source={{ uri: getUserAvatarUrl(userUniqueId) }}
          contentFit="cover"
          accessible={false}
        />
      )}
    </View>
  );
}
