import { useState } from 'react';

import { Text, View } from 'react-native';

import { Image } from 'expo-image';

import type { LastPunch } from '@/domain/attendance/store/attendance.state';
import dayjs from '@/shared/dayjs';
import { type Size, scaleBox } from '@/utils/faceBox';
import { type PunchOutcome, UNREGISTERED } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

const LABEL_HEIGHT = 28;
// 이름표 높이 + 테두리와의 간격(4)
const LABEL_SPACE = LABEL_HEIGHT + 4;
// 이름표가 사진의 둥근 모서리에 닿지 않도록 좌우에 남기는 여백
const LABEL_EDGE = 4;

export default function PunchPhoto({ punch }: Readonly<{ punch: LastPunch }>) {
  // state
  const [view, setView] = useState<Size>();
  const [labelWidths, setLabelWidths] = useState<Record<number, number>>({});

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
      return `${name} · ${t('result.skippedTag')}`;
    }

    return t('result.photoLabel', {
      name,
      time: dayjs(punch.at).format('HH:mm'),
      kind: t(punch.kind === 'IN' ? 'punch.in' : 'punch.out'),
    });
  };

  // 이름표 자리: 얼굴 가운데 아래에 두되 사진 밖으로 나가거나 다른 이름표와 겹치면 옮긴다
  const placed: { left: number; top: number; width: number }[] = [];
  const labels = !view
    ? []
    : punch.outcomes.map((outcome, index) => {
        const box = scaleBox(outcome.face.box, punch.photo, view);
        // 얼굴이 사진 아래쪽이라 이름표가 잘리면 테두리 위에 붙인다
        const labelAbove = box.y + box.height + LABEL_SPACE > view.height;
        const labelWidth = labelWidths[index];

        // 잴 때까지는 가운데 그대로 둔다
        if (labelWidth === undefined) {
          return { box, labelAbove, labelShift: 0, labelLift: 0 };
        }

        const centeredLeft = box.x + box.width / 2 - labelWidth / 2;
        const left = Math.min(
          Math.max(centeredLeft, LABEL_EDGE),
          Math.max(view.width - LABEL_EDGE - labelWidth, LABEL_EDGE),
        );
        const baseTop = labelAbove ? box.y - LABEL_SPACE : box.y + box.height + LABEL_SPACE - LABEL_HEIGHT;
        const step = labelAbove ? -LABEL_SPACE : LABEL_SPACE;
        let top = baseTop;

        // 앞서 놓은 이름표와 겹치면 한 칸씩 비켜 놓는다
        for (let tries = 0; tries < placed.length; tries += 1) {
          const hit = placed.some(
            (other) =>
              Math.abs(other.top - top) < LABEL_HEIGHT &&
              left < other.left + other.width &&
              other.left < left + labelWidth,
          );

          if (!hit) {
            break;
          }

          top += step;
        }

        placed.push({ left, top, width: labelWidth });

        return { box, labelAbove, labelShift: left - centeredLeft, labelLift: top - baseTop };
      });

  return (
    <View
      className="rounded-container flex-1 overflow-hidden bg-black"
      onLayout={(e) => setView({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <Image style={{ flex: 1 }} source={{ uri: punch.photo.uri }} contentFit="contain" accessible={false} />
      {view &&
        punch.outcomes.map((outcome, index) => {
          const { box, labelAbove, labelShift, labelLift } = labels[index];

          return (
            <View
              key={index}
              className="absolute"
              style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
              pointerEvents="none"
            >
              <View
                className={cx('rounded-element flex-1 border-[3px]', {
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
                  className={cx('rounded-inner px-2.5 py-1', {
                    'bg-success': outcome.status === 'recorded',
                    'bg-warning': outcome.status === 'unregistered' || outcome.status === 'skipped',
                    'bg-error': outcome.status === 'failed',
                  })}
                  style={{
                    maxWidth: view.width - LABEL_EDGE * 2,
                    transform: [{ translateX: labelShift }, { translateY: labelLift }],
                  }}
                  onLayout={(e) => {
                    const { width } = e.nativeEvent.layout;
                    setLabelWidths((prev) => (prev[index] === width ? prev : { ...prev, [index]: width }));
                  }}
                >
                  <Text
                    numberOfLines={1}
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
