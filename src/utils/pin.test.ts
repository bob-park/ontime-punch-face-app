import assert from 'node:assert/strict';
import test from 'node:test';

import { isValidPin } from './pin.ts';

test('isValidPin: 숫자 4자리 또는 6자리만', () => {
  for (const pin of ['0000', '1234', '000000', '987654']) {
    assert.equal(isValidPin(pin), true, pin);
  }

  for (const pin of ['', '123', '12345', '1234567', '12a4', ' 1234', '１２３４']) {
    assert.equal(isValidPin(pin), false, JSON.stringify(pin));
  }
});
