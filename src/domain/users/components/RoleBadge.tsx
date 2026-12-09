import { Text, View } from 'react-native';

import { useRoles } from '@/domain/users/queries/users';
import type { UserRole } from '@/shared/providers/auth/AuthProvider';

import { useTranslation } from 'react-i18next';

/** 역할을 daisyUI badge 모양(둥근 알약)으로 보여 준다. 문구는 서버 역할의 description, 없으면 앱의 번역. */
export default function RoleBadge({ role = 'ROLE_USER' }: Readonly<{ role?: UserRole }>) {
  // hooks
  const { t } = useTranslation();

  // queries
  const { roles } = useRoles();

  const label = roles.find((item) => item.type === role)?.description || t(`role.${role}`);

  return (
    <View className="bg-info-muted dark:bg-info-muted-dark h-6 justify-center self-start rounded-full px-2.5">
      <Text className="text-info-text dark:text-info-text-dark text-xs font-semibold" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
