export type GreetingKey = 'clock.dawn' | 'clock.morning' | 'clock.lunch' | 'clock.afternoon' | 'clock.evening';

/** 시(0~23)에 맞는 인사말 문구 키. 새벽 0~5, 아침 6~10, 점심 11~13, 오후 14~17, 저녁 18~23. */
export function greetingKey(hour: number): GreetingKey {
  if (hour < 6) return 'clock.dawn';
  if (hour < 11) return 'clock.morning';
  if (hour < 14) return 'clock.lunch';
  if (hour < 18) return 'clock.afternoon';

  return 'clock.evening';
}
