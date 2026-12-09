import { useContext } from 'react';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteFace, getFaces, registerFace } from '@/domain/faces/apis/faces';
import { RegisterFaceResponse, RegisteredFace } from '@/domain/faces/apis/faces.dto';
import { ApiError, getNextPageParams } from '@/shared/api';
import { PagedModel } from '@/shared/api/common.dto';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';

const PAGE_SIZE = 30;

interface FaceMutationHandle<T> {
  onSuccess?: (data: T) => void;
  onError?: (error: ApiError) => void;
}

export function useUserFaces({ userUniqueId }: { userUniqueId?: string }) {
  const { accessToken } = useContext(AuthContext);

  const { data, isLoading, fetchNextPage, hasNextPage } = useInfiniteQuery<PagedModel<RegisteredFace>>({
    queryKey: ['faces', userUniqueId],
    queryFn: ({ pageParam }) =>
      getFaces({ userUniqueId, ...(pageParam as { page: number; size: number }) }, { accessToken }),
    initialPageParam: { page: 0, size: PAGE_SIZE },
    getNextPageParam: (lastPage) => getNextPageParams(lastPage),
    enabled: !!userUniqueId && !!accessToken,
  });

  return {
    faces: data?.pages.flatMap((page) => page.content) ?? [],
    total: data?.pages[0]?.page.totalElements ?? 0,
    isLoading,
    fetchNextPage,
    hasNextPage,
  };
}

export function useRegisterFace(
  { userUniqueId }: { userUniqueId: string },
  { onSuccess, onError }: FaceMutationHandle<RegisterFaceResponse>,
) {
  const { accessToken } = useContext(AuthContext);
  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation<RegisterFaceResponse, ApiError, { imageUri: string }>({
    mutationKey: ['faces', userUniqueId, 'register'],
    mutationFn: ({ imageUri }) => registerFace({ userUniqueId, imageUri }, { accessToken }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['faces', userUniqueId] });
      onSuccess?.(data);
    },
    onError,
  });

  return { registerFace: mutate, isLoading: isPending };
}

export function useDeleteFace(
  { userUniqueId }: { userUniqueId: string },
  { onSuccess, onError }: FaceMutationHandle<void>,
) {
  const { accessToken } = useContext(AuthContext);
  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation<void, ApiError, number>({
    mutationKey: ['faces', userUniqueId, 'delete'],
    mutationFn: (id) => deleteFace(id, { accessToken }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faces', userUniqueId] });
      onSuccess?.();
    },
    onError,
  });

  return { deleteFace: mutate, isLoading: isPending };
}
