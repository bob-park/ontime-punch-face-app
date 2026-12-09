import { Text, View } from 'react-native';

import { useTranslation } from 'react-i18next';

export default function Faces() {
  const { t } = useTranslation();

  return (
    <View className="bg-body dark:bg-body-dark flex size-full items-center justify-center">
      <Text className="text-content dark:text-content-dark">{t('tabs.faces')}</Text>
    </View>
  );
}
