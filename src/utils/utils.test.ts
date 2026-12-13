import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convert, editionName, parseAmount, parseBalanceCents, switchLayout } from './index.ts';

test('convert applies rate and fee on top', () => {
  const { converted, toPay } = convert(5000, 0.2, 10);
  assert.equal(converted, 1000);
  assert.ok(Math.abs(toPay - 1100) < 1e-9);
  assert.equal(convert(100, 1, 0).toPay, 100);
});

test('convert charges the fee only on the shortfall and keeps the full price', () => {
  assert.deepEqual(convert(5000, 0.2, 5, 200_000), { converted: 1000, toPay: 630 });
  assert.equal(convert(5000, 0.2, 5).toPay, 1050);
  assert.equal(convert(5000, 1, 5, 200_000).toPay, 3150);
  assert.equal(convert(0.3, 1, 0, 29).toPay, 0.01);
  assert.equal(convert(1.234, 1, 0).toPay, 1.234);
  for (const balance of [500_000, 600_000]) {
    assert.deepEqual(convert(5000, 0.2, 5, balance), { converted: 1000, toPay: 0 });
  }
});

test('parseBalanceCents accepts non-negative amounts with up to two decimals', () => {
  assert.equal(parseBalanceCents('0'), 0);
  assert.equal(parseBalanceCents('2 000,5'), 200_050);
  assert.equal(parseBalanceCents('1.01'), 101);
  for (const text of ['', '-1', '1.001', '5,0.2', '1e3', '5 KZT', '90071992547409.92']) {
    assert.equal(parseBalanceCents(text), null);
  }
});

test('switchLayout fixes wrong keyboard layout both ways', () => {
  assert.equal(switchLayout('ыефдлук 2'), 'stalker 2');
  assert.equal(switchLayout('dtlmvfr'), 'ведьмак');
});

test('parseAmount accepts numbers only', () => {
  assert.equal(parseAmount('5 000'), 5000);
  assert.equal(parseAmount('12,5'), 12.5);
  assert.equal(parseAmount('gta 5'), null);
  assert.equal(parseAmount('-5'), null);
});

test('editionName strips price and discount markup', () => {
  assert.equal(editionName('ELDEN RING Deluxe Edition - 29 999₸'), 'ELDEN RING Deluxe Edition');
  assert.equal(editionName('Cyberpunk 2077 - <span class="discount_original_price">17 999₸</span> 5 399₸'), 'Cyberpunk 2077');
  assert.equal(editionName('S.T.A.L.K.E.R. 2 - Ultimate - 25 000₸'), 'S.T.A.L.K.E.R. 2 - Ultimate');
});
