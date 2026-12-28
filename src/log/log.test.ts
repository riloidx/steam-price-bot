import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { GrammyError } from 'grammy';
import { LOG_EVENTS } from '../constants/index.ts';
import { logError } from './index.ts';

process.env.BOT_TOKEN = 'private-token';
const { searchGames, getGameDetails } = await import('../steam/index.ts');
const { getRate } = await import('../rates/index.ts');

function capture(t: TestContext) {
  const entries: Record<string, unknown>[] = [];
  function record(...args: unknown[]) {
    assert.equal(args.length, 1);
    const line = String(args[0]);
    assert.doesNotMatch(line, /private|987654321|https?:|term=|chat_id|update_id/i);
    entries.push(JSON.parse(line));
  }
  t.mock.method(console, 'log', record);
  t.mock.method(console, 'error', record);
  return entries;
}

test('Steam reports empty searches and unavailable games separately from HTTP failures', async (t) => {
  const entries = capture(t);
  const responses = [
    Response.json({ items: [] }),
    Response.json({ 10: { success: false } }),
    Response.json({ 10: { success: true, data: { is_free: false } } }),
    new Response('private body', { status: 403 }),
    new Response('private body', { status: 429, headers: { 'Retry-After': '60' } }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  assert.deepEqual(await searchGames('private query', 'kz'), []);
  assert.equal(await getGameDetails(10, 'kz'), null);
  assert.equal(await getGameDetails(10, 'kz'), null);
  await assert.rejects(searchGames('private query', 'kz'), { message: 'HTTP 403' });
  await assert.rejects(getGameDetails(10, 'kz'), /HTTP 429/);
  assert.deepEqual(entries.map((e) => [e.event, e.status, e.outcome ?? e.error]), [
    ['steam.storesearch', 200, 'empty'],
    ['steam.appdetails', 200, 'success_false'],
    ['steam.appdetails', 200, 'missing_price'],
    ['steam.storesearch', 403, 'http'],
    ['steam.appdetails', 429, 'http'],
  ]);
  assert.equal(entries[0]!.count, 0);
  assert.equal(entries.at(-1)?.retryAfterSeconds, 60);
  assert.ok(entries.every((e) => e.region === 'kz' && Number(e.durationMs) >= 0));
});

test('timeouts, network failures and invalid JSON do not expose error messages or bodies', async (t) => {
  const entries = capture(t);
  const timeout = new DOMException('private token', 'TimeoutError');
  const cause = Object.assign(new Error('private address'), { code: 'ECONNRESET' });
  const reset = new TypeError('private request', { cause });
  const failures = [timeout, reset];
  t.mock.method(globalThis, 'fetch', async () => {
    if (failures.length) throw failures.shift();
    return new Response('private response');
  });
  for (const error of [timeout, reset, SyntaxError]) {
    await assert.rejects(searchGames('private query', 'kz'), error);
  }
  assert.deepEqual(entries.map((e) => e.error), ['timeout', 'ECONNRESET', 'invalid_json']);
});

test('a null response is a failed request, not an unavailable game', async (t) => {
  const entries = capture(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json(null));
  await assert.rejects(getGameDetails(10, 'kz'), TypeError);
  assert.equal(entries[0]?.outcome, 'null_response');
  assert.equal(entries[0]?.level, 'error');
});

test('failed rate requests remain visible when the mirror succeeds', async (t) => {
  const entries = capture(t);
  const responses = [new Response(null, { status: 503 }), Response.json({ usd: { eur: 1.2 } })];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  assert.equal(await getRate('USD', 'EUR'), 1.2);
  assert.deepEqual(entries.map((e) => [e.event, e.source, e.status]), [
    ['rates.fetch', 'primary', 503],
    ['rates.fetch', 'mirror', 200],
  ]);
});

test('Telegram errors report the method and code without the payload or description', (t) => {
  const entries = capture(t);
  const error = new GrammyError('private-token', { ok: false, error_code: 403, description: 'private' },
    'sendPhoto', { chat_id: 987654321, caption: 'private balance' });
  logError({ event: LOG_EVENTS.notify }, error);
  const [entry] = entries;
  assert.equal(entry?.method, 'sendPhoto');
  assert.equal(entry?.status, 403);
  assert.equal(entry?.level, 'error');
});
