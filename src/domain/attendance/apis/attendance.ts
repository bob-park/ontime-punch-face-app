import api, { generateAuthHeader, toSearchParams } from '@/shared/api';
import type { AuthRequestHeader } from '@/shared/api/common.dto';
import type { AttendanceRecord, Coords, PunchTimes } from '@/utils/punch';

export async function clockIn(
  req: { userUniqueId: string; workType: 'OFFICE' } & Coords,
  { accessToken }: AuthRequestHeader,
): Promise<PunchTimes> {
  return api
    .post('api/v2/attendance/records/clock/in', { headers: generateAuthHeader(accessToken), json: req })
    .json<PunchTimes>();
}

export async function clockOut(
  req: { userUniqueId: string; attendanceRecordId: string } & Coords,
  { accessToken }: AuthRequestHeader,
): Promise<PunchTimes> {
  return api
    .post('api/v2/attendance/records/clock/out', { headers: generateAuthHeader(accessToken), json: req })
    .json<PunchTimes>();
}

export async function getAttendanceRecords(
  req: { userUniqueId: string; startDate: string; endDate: string },
  { accessToken }: AuthRequestHeader,
): Promise<AttendanceRecord[]> {
  const text = await api
    .get('api/v2/attendance/records', {
      // .text() 는 Accept: text/* 를 보내 서버가 406 으로 거절한다. JSON 을 받겠다고 명시한다.
      headers: { ...generateAuthHeader(accessToken), Accept: 'application/json' },
      searchParams: toSearchParams(req),
    })
    .text();

  // 64비트 id 가 JSON 숫자로 오면 JS number 에서 깨지므로 파싱 전에 문자열로 바꾼다
  const records = JSON.parse(text.replace(/"id"\s*:\s*(\d+)/g, '"id":"$1"')) as AttendanceRecord[];

  return records.map(({ id, workingDate, clockInTime, clockOutTime }) => ({
    id: String(id),
    workingDate,
    clockInTime,
    clockOutTime,
  }));
}
