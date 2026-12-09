import { useState } from 'react';

import { Text, View } from 'react-native';

import { Image } from 'expo-image';

import type { LastPunch } from '@/domain/attendance/store/attendance.state';
import dayjs from '@/shared/dayjs';
import { type Size, scaleBox } from '@/utils/faceBox';
import type { PunchOutcome } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

export default function PunchPhoto({ punch }: Readonly<{ punch: LastPunch }>) {
  // state
  const [view, setView] = useState<Size>();

  // hooks
  const { t } = useTranslation();

  // handle
  const handleLabel = (outcome: PunchOutcome) => {
    if (outcome.status === 'unregistered') {
      return t('result.unregisteredTag');
    }

    const name = punch.names[outcome.face.userUniqueId] ?? outcome.face.userUniqueId;

    if (outcome.status === 'failed') {
      return name;
    }

    return `${name} · ${dayjs(punch.at).format('HH:mm')} ${t(punch.kind === 'IN' ? 'punch.in' : 'punch.out')}`;
  };

  return (
    <View
      className="rounded-container flex-1 overflow-hidden bg-black"
      onLayout={(e) => setView({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <Image style={{ flex: 1 }} source={{ uri: punch.photo.uri }} contentFit="contain" accessible={false} />
      {view &&
        punch.outcomes.map((outcome, index) => {
          const box = scaleBox(outcome.face.box, punch.photo, view);

          return (
            <View
              key={index}
              className="absolute"
              style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
              pointerEvents="none"
            >
              <View
                className={cx('flex-1 rounded-xl border-[3px]', {
                  'border-success-dark': outcome.status === 'recorded',
                  'border-warning': outcome.status === 'unregistered',
                  'border-error-dark': outcome.status === 'failed',
                })}
              />
              <View
                className={cx('absolute top-full mt-1 self-center rounded-lg px-2.5 py-1', {
                  'bg-success': outcome.status === 'recorded',
                  'bg-warning': outcome.status === 'unregistered',
                  'bg-error': outcome.status === 'failed',
                })}
              >
                <Text
                  className={cx(
                    'text-sm font-semibold',
                    outcome.status === 'unregistered' ? 'text-black' : 'text-white',
                  )}
                  numberOfLines={1}
                >
                  {handleLabel(outcome)}
                </Text>
              </View>
            </View>
          );
        })}
    </View>
  );
}
