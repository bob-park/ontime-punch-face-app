import { useMemo, useState } from 'react';

import { Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { UserSummary } from '@/domain/users/apis/users.dto';
import { useUserSummaries } from '@/domain/users/queries/users';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import LoadingRing from '@/shared/components/loading/LoadingRing';

import { FlashList } from '@shopify/flash-list';
import cx from 'classnames';
import debounce from 'lodash/debounce';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

interface UserListProps {
  selectedId?: string;
  onSelect: (user: UserSummary) => void;
}

const UserItem = ({
  user,
  selected,
  onPress,
}: Readonly<{ user: UserSummary; selected: boolean; onPress: () => void }>) => {
  const caption =
    [user.groups[0]?.group.name, user.position?.name].filter(Boolean).join(' · ') || user.email || user.userId;

  return (
    <TouchableOpacity
      className={cx('rounded-element min-h-14 flex-row items-center gap-3 px-3 py-2.5', {
        'bg-body dark:bg-body-dark': selected,
      })}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
    >
      <UserAvatar userUniqueId={user.id} name={user.username} />
      <View className="flex-1">
        <Text className="text-content dark:text-content-dark text-base font-semibold" numberOfLines={1}>
          {user.username}
        </Text>
        <Text className="text-content-secondary dark:text-content-secondary-dark text-sm" numberOfLines={1}>
          {caption}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export default function UserList({ selectedId, onSelect }: Readonly<UserListProps>) {
  // state
  const [username, setUsername] = useState<string>('');

  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  // queries
  const { users, isLoading, isError, refetch, fetchNextPage, hasNextPage } = useUserSummaries({ username });

  // memorize
  const handleSearch = useMemo(() => debounce((text: string) => setUsername(text.trim()), 300), []);

  return (
    <View className="bg-surface dark:bg-surface-dark rounded-container flex-1 gap-2 p-3">
      <Text className="text-content dark:text-content-dark px-1 pt-1 text-xl font-semibold">{t('faces.users')}</Text>
      <View className="bg-body dark:bg-body-dark rounded-element min-h-11 flex-row items-center gap-2 px-3">
        <Ionicons name="search" size={18} color={isDark ? '#9e9e9e' : '#6a6a6a'} />
        <TextInput
          className="text-content dark:text-content-dark flex-1 py-2.5 text-base"
          placeholder={t('faces.search')}
          placeholderTextColor={isDark ? '#9e9e9e' : '#6a6a6a'}
          accessibilityLabel={t('faces.search')}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          onChangeText={handleSearch}
        />
      </View>
      {isLoading ? (
        <LoadingRing className="flex-1 justify-center" />
      ) : isError ? (
        <View className="items-center gap-3 p-6">
          <Text className="text-content-secondary dark:text-content-secondary-dark text-center text-base">
            {t('faces.loadFailed')}
          </Text>
          <TouchableOpacity
            className="border-divider dark:border-divider-dark rounded-element min-h-11 justify-center border px-5"
            onPress={() => refetch()}
          >
            <Text className="text-content dark:text-content-dark text-base font-semibold">{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlashList
          data={users}
          keyExtractor={(user) => user.id}
          extraData={selectedId}
          renderItem={({ item }) => (
            <UserItem user={item} selected={item.id === selectedId} onPress={() => onSelect(item)} />
          )}
          keyboardShouldPersistTaps="handled"
          onEndReached={() => hasNextPage && fetchNextPage()}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <Text className="text-content-secondary dark:text-content-secondary-dark p-6 text-center text-base">
              {t('faces.noUsers')}
            </Text>
          }
        />
      )}
    </View>
  );
}
