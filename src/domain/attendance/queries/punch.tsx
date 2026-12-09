import { useContext, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { clockIn, clockOut, getAttendanceRecords } from '@/domain/attendance/apis/attendance';
import { recognizeFaces } from '@/domain/faces/apis/faces';
import { getUserSummary } from '@/domain/users/apis/users';
import { USER_SUMMARY_STALE_TIME } from '@/domain/users/queries/users';
import type { CapturedPhoto } from '@/shared/components/camera/FaceCamera.types';
import dayjs from '@/shared/dayjs';
import useCurrentLocation from '@/shared/location/useCurrentLocation';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';
import usePunchSound from '@/shared/sound/usePunchSound';
import { useStore } from '@/shared/store/rootStore';
import { type PunchKind, recordPunches, soundFor } from '@/utils/punch';

export type PunchResult = 'done' | 'no-face' | 'no-location' | 'error';

export function usePunch() {
  // ref
  const busyRef = useRef<boolean>(false);

  // context
  const { accessToken } = useContext(AuthContext);

  // state
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // store
  const setLastPunch = useStore((store) => store.setLastPunch);
  const addRecentPunches = useStore((store) => store.addRecentPunches);

  // hooks
  const { refresh } = useCurrentLocation();
  const { play } = usePunchSound();

  // queries
  const queryClient = useQueryClient();

  // handle
  const handleRun = async (kind: PunchKind, photo: CapturedPhoto): Promise<PunchResult> => {
    const auth = { accessToken };
    const coords = await refresh();

    if (!coords) {
      return 'no-location';
    }

    const { faces } = await recognizeFaces(photo.uri, auth);

    if (faces.length === 0) {
      return 'no-face';
    }

    const outcomes = await recordPunches(kind, faces, coords, dayjs().format('YYYY-MM-DD'), {
      clockIn: (req) => clockIn(req, auth),
      clockOut: (req) => clockOut(req, auth),
      getRecords: (req) => getAttendanceRecords(req, auth),
    });

    const ids = [...new Set(outcomes.filter((o) => o.status !== 'unregistered').map((o) => o.face.userUniqueId))];
    const names: Record<string, string> = {};

    await Promise.all(
      ids.map(async (id) => {
        names[id] = await queryClient
          .fetchQuery({
            queryKey: ['users', id, 'summary'],
            queryFn: () => getUserSummary(id, auth),
            staleTime: USER_SUMMARY_STALE_TIME,
          })
          .then((user) => user.username)
          .catch(() => id);
      }),
    );

    const at = new Date().toISOString();

    setLastPunch({ kind, photo, outcomes, names, at });
    addRecentPunches(
      outcomes
        .filter((o) => o.status === 'recorded')
        .map((o) => ({ userUniqueId: o.face.userUniqueId, username: names[o.face.userUniqueId], kind, at })),
    );
    play(soundFor(outcomes));

    return 'done';
  };

  const handlePunch = (kind: PunchKind, photo: CapturedPhoto): Promise<PunchResult> => {
    // 한 번의 촬영에 서버 요청은 한 번만
    if (busyRef.current) {
      return Promise.resolve('error');
    }

    busyRef.current = true;
    setIsLoading(true);

    return handleRun(kind, photo)
      .then((result) => {
        result !== 'done' && play('failure');

        return result;
      })
      .catch((err): PunchResult => {
        console.error(err);
        play('failure');

        return 'error';
      })
      .finally(() => {
        busyRef.current = false;
        setIsLoading(false);
      });
  };

  return { punch: handlePunch, isLoading };
}
