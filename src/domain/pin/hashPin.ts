import * as Crypto from 'expo-crypto';

import type { StoredPin } from '@/domain/pin/store/pin.state';
import type { PinLength } from '@/utils/pin';

function hashPin(pin: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function createStoredPin(pin: string): Promise<StoredPin> {
  const salt = Crypto.randomUUID();

  return { salt, hash: await hashPin(pin, salt), length: pin.length as PinLength };
}

export async function matchesStoredPin(pin: string, stored: StoredPin) {
  return (await hashPin(pin, stored.salt)) === stored.hash;
}
