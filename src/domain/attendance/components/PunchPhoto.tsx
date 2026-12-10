import { useState } from 'react';

import { Text, View } from 'react-native';

import { Image } from 'expo-image';

import type { LastPunch } from '@/domain/attendance/store/attendance.state';
import dayjs from '@/shared/dayjs';
import { type Size, scaleBox } from '@/utils/faceBox';
import { type PunchOutcome, UNREGISTERED } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

// 이름표 높이(28) + 테두리와의 간격(4)
const LABEL_SPACE = 32;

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

    if (outcome.status === 'skipped' && outcome.face.userUniqueId === UNREGISTERED) {
      return t('result.skippedTag');
    }

    const name = punch.names[outcome.face.userUniqueId] ?? outcome.face.userUniqueId;

    if (outcome.status === 'skipped') {
      return `${name} · ${t('result.skippedTag')}`;
    }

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
          // 얼굴이 사진 아래쪽이라 이름표가 잘리면 테두리 위에 붙인다
          const labelAbove = box.y + box.height + LABEL_SPACE > view.height;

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
                  'border-warning': outcome.status === 'unregistered' || outcome.status === 'skipped',
                  'border-error-dark': outcome.status === 'failed',
                })}
              />
              {/* 이름표가 얼굴 테두리 폭에 갇혀 잘리지 않도록, 좌우로 사진 폭만큼 넓힌 칸 가운데에 둔다 */}
              <View
                className={cx('absolute items-center', labelAbove ? 'bottom-full mb-1' : 'top-full mt-1')}
                style={{ left: -view.width, right: -view.width }}
              >
                <View
                  className={cx('rounded-lg px-2.5 py-1', {
                    'bg-success': outcome.status === 'recorded',
                    'bg-warning': outcome.status === 'unregistered' || outcome.status === 'skipped',
                    'bg-error': outcome.status === 'failed',
                  })}
                >
                  <Text
                    className={cx(
                      'text-sm font-semibold',
                      outcome.status === 'unregistered' || outcome.status === 'skipped' ? 'text-black' : 'text-white',
                    )}
                  >
                    {handleLabel(outcome)}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
    </View>
  );
}
