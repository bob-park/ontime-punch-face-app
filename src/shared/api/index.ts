import { PagedModel } from '@/shared/api/common.dto';
import delay from '@/utils/delay';

import ky, { HTTPError } from 'ky';

const API_HOST = process.env.EXPO_PUBLIC_API_HOST || '';

export interface ApiError extends Error {
  status?: number;
  detail?: string;
}

export function generateAuthHeader(accessToken: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

let unauthorizedHandler: (() => void) | undefined;

/** 요청이 401 로 실패했을 때 부를 함수를 등록한다 (AuthProvider 가 토큰 갱신을 건다). */
export function setUnauthorizedHandler(handler?: () => void) {
  unauthorizedHandler = handler;
}

const index = ky.extend({
  prefix: API_HOST,
  hooks: {
    beforeRequest: [],
    afterResponse: [({ request, options, response }) => {}],
    beforeError: [
      // 서버 오류 본문(ProblemDetail / FastAPI {detail})의 문구와 상태 코드를 error 에 붙여 화면이 읽을 수 있게 한다
      ({ error, request }) => {
        if (__DEV__) {
          // 개발 중 실패 원인 확인용: 어떤 요청이 어떤 상태·본문으로 실패했는지 남긴다
          const response = error instanceof HTTPError ? error.response : undefined;

          console.warn(
            `[api] ${request.method} ${request.url} → ${response?.status ?? error.name}: ${
              error instanceof HTTPError ? JSON.stringify(error.data) : error.message
            }`,
          );
        }

        if (error instanceof HTTPError) {
          // 만료 시각보다 먼저 토큰이 무효가 된 경우: 타이머를 기다리지 않고 바로 갱신을 시도하게 한다
          error.response.status === 401 && unauthorizedHandler?.();

          const detail = (error.data as { detail?: unknown } | undefined)?.detail;

          Object.assign(error, {
            status: error.response.status,
            detail: typeof detail === 'string' ? detail : undefined,
          });
        }

        return error;
      },
    ],
  },
});

export function toSearchParams(req: Record<string, unknown>) {
  const searchParams = new URLSearchParams();

  Object.entries(req).forEach(([key, value]) => {
    if (value === undefined || value === null) return;

    if (Array.isArray(value)) {
      value.forEach((item) => searchParams.append(key, String(item)));
    } else {
      searchParams.append(key, String(value));
    }
  });

  return searchParams;
}

export function getNextPageParams<T>(lastPage: PagedModel<T>, sort?: string[]) {
  const { totalPages, number, size } = lastPage.page;

  const nextPage = number + 1;

  if (nextPage > totalPages - 1) {
    return null;
  }

  return {
    size,
    page: nextPage,
    sort,
  };
}

export async function waitForDelay<T>(req: Promise<T>, delayTime: number = 1_000) {
  const result = Promise.allSettled([req, delay(delayTime)]);

  return result.then(([item]) => {
    if (item.status === 'rejected') {
      throw new Error(item.reason);
    }

    return item.value;
  });
}

export default index;
