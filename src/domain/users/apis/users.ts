import { UserDetail, UserSummary } from '@/domain/users/apis/users.dto';
import api, { generateAuthHeader, toSearchParams } from '@/shared/api';
import type { AuthRequestHeader, PagedModel } from '@/shared/api/common.dto';

export async function getUserDetail(id: string, { accessToken }: AuthRequestHeader) {
  return api.get(`api/v1/users/${id}`, { headers: generateAuthHeader(accessToken) }).json<UserDetail>();
}

export async function getUserSummaries(
  req: { username?: string; page: number; size: number },
  { accessToken }: AuthRequestHeader,
) {
  return api
    .get('api/v1/users/summaries', {
      headers: generateAuthHeader(accessToken),
      searchParams: toSearchParams({
        ...req,
        username: req.username || undefined,
        isDeleted: false,
        sort: 'username,asc',
      }),
    })
    .json<PagedModel<UserSummary>>();
}

export async function getUserSummary(id: string, { accessToken }: AuthRequestHeader) {
  return api.get(`api/v1/users/${id}/summary`, { headers: generateAuthHeader(accessToken) }).json<UserSummary>();
}

export function getUserAvatarUrl(id: string) {
  return `${process.env.EXPO_PUBLIC_API_HOST || ''}/api/v1/users/${id}/avatar`;
}
