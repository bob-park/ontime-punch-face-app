import { useContext } from 'react';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getRoles, getUserSummaries, getUserSummary } from '@/domain/users/apis/users';
import { Role, UserSummary } from '@/domain/users/apis/users.dto';
import { getNextPageParams } from '@/shared/api';
import { PagedModel } from '@/shared/api/common.dto';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';

const PAGE_SIZE = 25;

export const USER_SUMMARY_STALE_TIME = 60 * 60 * 1_000;

export function useUserSummaries({ username }: { username?: string }) {
  const { accessToken } = useContext(AuthContext);

  const { data, isLoading, fetchNextPage, hasNextPage, isError, refetch } = useInfiniteQuery<PagedModel<UserSummary>>({
    queryKey: ['users', 'summaries', username ?? ''],
    queryFn: ({ pageParam }) =>
      getUserSummaries({ username, ...(pageParam as { page: number; size: number }) }, { accessToken }),
    initialPageParam: { page: 0, size: PAGE_SIZE },
    getNextPageParam: (lastPage) => getNextPageParams(lastPage),
    enabled: !!accessToken,
  });

  return {
    users: data?.pages.flatMap((page) => page.content) ?? [],
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
  };
}

export function useUserSummary({ id }: { id?: string }) {
  const { accessToken } = useContext(AuthContext);

  const { data, isLoading } = useQuery<UserSummary>({
    queryKey: ['users', id, 'summary'],
    queryFn: () => getUserSummary(id || '', { accessToken }),
    enabled: !!id && !!accessToken,
    staleTime: USER_SUMMARY_STALE_TIME,
  });

  return { user: data, isLoading };
}

export function useRoles() {
  const { accessToken } = useContext(AuthContext);

  const { data } = useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: () => getRoles({ accessToken }),
    enabled: !!accessToken,
    staleTime: USER_SUMMARY_STALE_TIME,
  });

  return { roles: data ?? [] };
}
