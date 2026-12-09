import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';

import { UPLOAD_MAX_SIDE } from './constants';

export interface CapturedPhoto {
  uri: string;
  width: number;
  height: number;
}

/** 서버가 받는 JPEG 로 바꾸고 긴 변을 줄인다. EXIF 회전은 픽셀에 반영된다. */
export default async function toUploadJpeg(
  uri: string,
  size?: { width: number; height: number },
): Promise<CapturedPhoto> {
  const tooLarge = !size || Math.max(size.width, size.height) > UPLOAD_MAX_SIDE;
  const landscape = !size || size.width >= size.height;
  const resize = landscape ? { width: UPLOAD_MAX_SIDE } : { height: UPLOAD_MAX_SIDE };

  const result = await manipulateAsync(uri, tooLarge ? [{ resize }] : [], { compress: 0.85, format: SaveFormat.JPEG });

  return { uri: result.uri, width: result.width, height: result.height };
}
