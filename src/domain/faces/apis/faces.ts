import { File } from 'expo-file-system';

import { RecognizeFacesResponse, RegisterFaceResponse, RegisteredFace } from '@/domain/faces/apis/faces.dto';
import api, { generateAuthHeader, toSearchParams } from '@/shared/api';
import type { AuthRequestHeader, PagedModel } from '@/shared/api/common.dto';

function imagePart(uri: string) {
  // Expo 의 fetch 는 React Native 식 { uri, name, type } 을 받지 않는다("Unsupported FormDataPart").
  // expo-file-system 의 File 은 Blob 을 구현하므로 그대로 multipart 로 나간다(파일 이름·형식은 파일에서 읽는다).
  return new File(uri) as unknown as Blob;
}

export async function recognizeFaces(imageUri: string, { accessToken }: AuthRequestHeader) {
  const body = new FormData();
  body.append('image', imagePart(imageUri));

  return api
    .post('api/faces/recognize', { headers: generateAuthHeader(accessToken), body, timeout: 30_000 })
    .json<RecognizeFacesResponse>();
}

export async function getFaces(
  req: { userUniqueId?: string; page: number; size: number },
  { accessToken }: AuthRequestHeader,
) {
  return api
    .get('api/faces', { headers: generateAuthHeader(accessToken), searchParams: toSearchParams(req) })
    .json<PagedModel<RegisteredFace>>();
}

export async function registerFace(
  { userUniqueId, imageUri }: { userUniqueId: string; imageUri: string },
  { accessToken }: AuthRequestHeader,
) {
  const body = new FormData();
  body.append('user_unique_id', userUniqueId);
  body.append('image', imagePart(imageUri));

  return api
    .post('api/faces', { headers: generateAuthHeader(accessToken), body, timeout: 30_000 })
    .json<RegisterFaceResponse>();
}

export async function deleteFace(id: number, { accessToken }: AuthRequestHeader) {
  await api.delete(`api/faces/${id}`, { headers: generateAuthHeader(accessToken) });
}
