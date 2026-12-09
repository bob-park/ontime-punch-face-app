export type PinLength = 4 | 6;

/** PIN 은 숫자 4자리 또는 6자리다. */
export function isValidPin(pin: string): boolean {
  return /^(\d{4}|\d{6})$/.test(pin);
}

export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 30_000;

/** 얼굴 등록(탭, 촬영 화면)이 PIN 으로 잠겨 있는지 */
export function isFacesLocked(hasPin: boolean, unlocked: boolean): boolean {
  return hasPin && !unlocked;
}

/** PIN 을 한 번 틀렸을 때의 다음 상태. 연속으로 정해진 횟수만큼 틀리면 잠그고 횟수를 되돌린다. */
export function nextPinFailure(failures: number, now: number): { failures: number; lockedUntil?: number } {
  const next = failures + 1;

  return next >= PIN_MAX_ATTEMPTS
    ? { failures: 0, lockedUntil: now + PIN_LOCKOUT_MS }
    : { failures: next, lockedUntil: undefined };
}
