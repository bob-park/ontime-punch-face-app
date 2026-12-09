import { useState } from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import { Image } from 'expo-image';

import { Ionicons } from '@expo/vector-icons';

import { RegisteredFace } from '@/domain/faces/apis/faces.dto';
import dayjs from '@/shared/dayjs';
import { type Size, scaleBox } from '@/utils/faceBox';

import { useTranslation } from 'react-i18next';

export default function FaceTile({ face, onDelete }: Readonly<{ face: RegisteredFace; onDelete: () => void }>) {
  // state
  const [view, setView] = useState<Size>();
  const [image, setImage] = useState<Size>();

  // hooks
  const { t } = useTranslation();

  const box = face.box && view && image ? scaleBox(face.box, image, view) : undefined;

  return (
    <View
      className="rounded-element aspect-[4/3] overflow-hidden bg-black"
      onLayout={(e) => setView({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {face.imageUrl ? (
        <Image
          style={{ flex: 1 }}
          source={{ uri: face.imageUrl }}
          contentFit="contain"
          accessible={false}
          onLoad={(e) => setImage({ width: e.source.width, height: e.source.height })}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Ionicons name="image-outline" size={36} color="#9e9e9e" />
        </View>
      )}
      {box && (
        <View
          className="border-success-dark absolute rounded-lg border-2"
          style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
          pointerEvents="none"
        />
      )}
      <View className="absolute right-0 bottom-0 left-0 flex-row items-center justify-between bg-black/55 py-1 pr-1 pl-3">
        <Text className="text-sm font-medium text-white" style={{ fontVariant: ['tabular-nums'] }}>
          {dayjs(face.createdAt).format('YYYY.MM.DD')}
        </Text>
        <TouchableOpacity
          className="size-11 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel={t('faces.delete')}
          onPress={onDelete}
        >
          <Ionicons name="trash-outline" size={20} color="#ff705d" />
        </TouchableOpacity>
      </View>
    </View>
  );
}
