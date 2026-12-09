import { Text, View } from 'react-native';

import type { PunchKind } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

export default function PunchBadge({ kind }: Readonly<{ kind: PunchKind }>) {
  // hooks
  const { t } = useTranslation();

  const isIn = kind === 'IN';

  return (
    <View
      className={cx('rounded-inner px-2.5 py-1', {
        'bg-success-muted dark:bg-success-muted-dark': isIn,
        'bg-info-muted dark:bg-info-muted-dark': !isIn,
      })}
    >
      <Text
        className={cx('text-sm font-semibold', {
          'text-success-text dark:text-success-text-dark': isIn,
          'text-info-text dark:text-info-text-dark': !isIn,
        })}
      >
        {t(isIn ? 'punch.in' : 'punch.out')}
      </Text>
    </View>
  );
}
