export type PinLength = 4 | 6;

/** PIN 은 숫자 4자리 또는 6자리다. */
export function isValidPin(pin: string): boolean {
  return /^(\d{4}|\d{6})$/.test(pin);
}
