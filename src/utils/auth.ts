export function isManagerOrAbove(role?: string): boolean {
  return role === 'ROLE_ADMIN' || role === 'ROLE_MANAGER';
}

const AUTH_ERROR_CODES = ['invalid_grant', 'invalid_token', 'invalid_client', 'unauthorized_client', 'access_denied'];

/** 서버가 인증 실패라고 답한 경우만 true. 네트워크 오류·타임아웃·5xx 는 false 라서 로그아웃하지 않는다. */
export function isAuthFailure(error: unknown): boolean {
  const e = error as { code?: unknown; response?: { status?: unknown } } | undefined;

  return e?.response?.status === 401 || (typeof e?.code === 'string' && AUTH_ERROR_CODES.includes(e.code));
}
