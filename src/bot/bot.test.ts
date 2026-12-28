import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { CAPTION_LIMIT, CB, EDITIONS_LIMIT, TEXTS } from '../constants/index.ts';

// Configure SQLite before importing the bot, which opens the database on load.
process.env.DB_PATH = ':memory:';
process.env.BOT_TOKEN = 'test';
const { addWatch, closeDb, getUser, removeWatch, setUserField } = await import('../db/index.ts');
const { createBot, gameCardText } = await import('./index.ts');
const { checkWatches } = await import('./watch.ts');
const { config } = await import('../config/index.ts');
after(closeDb);

const bot = createBot();
const replies: {
  method: string;
  text?: string;
  caption?: string;
  chat_id?: number;
  message_id?: number;
  photo?: string;
  reply_markup?: { inline_keyboard: unknown[][] };
  results?: unknown;
}[] = [];
bot.api.config.use(async (_, method, payload) => {
  replies.push({ method, ...payload } as typeof replies[number]);
  return { ok: true, result: { username: 'test_bot' } as never };
});
await bot.init();

function setup(id: number) {
  getUser(id);
  setUserField(id, 'region', 'kz');
  setUserField(id, 'currency', 'RUB');
  setUserField(id, 'fee_percent', 5);
}

function message(id: number, text: string) {
  const from = { id, is_bot: false, first_name: 'Test' };
  const chat = { id, type: 'private' as const, first_name: 'Test' };
  const length = text.split(' ')[0]!.length;
  const entities = text.startsWith('/') ? [{ type: 'bot_command' as const, offset: 0, length }] : [];
  return { from, chat, text, entities, message_id: 1, date: 1 };
}

async function send(id: number, text: string) {
  replies.length = 0;
  await bot.handleUpdate({ update_id: 1, message: message(id, text) });
  const reply = replies.at(-1)!;
  return (reply.text ?? reply.caption ?? '').replaceAll('\u00a0', ' ');
}

test('wallet balance follows the Steam currency and rejects invalid updates', async () => {
  assert.equal(await send(1, '/balance 100'), TEXTS.chooseRegion);
  setup(1);
  assert.match(await send(1, '/balance'), /0 ₸/);
  assert.match(await send(1, '/balance 2 000,50'), /2 000,5 ₸/);
  assert.match(await send(1, '/balance -5'), /KZT/);
  assert.match(await send(1, '/settings'), /2 000,5 ₸/);
  setUserField(1, 'currency', 'EUR');
  assert.match(await send(1, '/balance'), /2 000,5 ₸/);
  setUserField(1, 'region', 'tr');
  assert.match(await send(1, '/balance'), /0 \$/);
  await send(1, '/balance 5');
  setUserField(1, 'region', 'us');
  assert.match(await send(1, '/balance'), /5 \$/);
  setUserField(1, 'region', 'kz');
  assert.match(await send(1, '/balance'), /2 000,5 ₸/);
  assert.match(await send(1, '/balance 0'), /0 ₸/);
});

const game = {
  name: 'Test Game', header_image: 'image', is_free: false,
  price_overview: { currency: 'KZT', final: 500_000, final_formatted: '5 000 ₸', discount_percent: 20 },
  package_groups: [{ subs: [
    { option_text: 'Standard', price_in_cents_with_discount: 500_000 },
    { option_text: 'Deluxe', price_in_cents_with_discount: 700_000 },
  ] }],
};

function mockSteam(input: string | URL | Request) {
  const url = new URL(String(input));
  if (url.pathname.endsWith('kzt.json')) return Response.json({ kzt: { rub: 0.2 } });
  if (url.href.startsWith(config.urls.steamSearch)) {
    const item = { id: 10, name: game.name, tiny_image: 'image', price: { final: 500_000, initial: 625_000, currency: 'KZT' } };
    const items = url.searchParams.get('term') === 'many' ? [item, { ...item, id: 11 }] : [item];
    return Response.json({ items });
  }
  assert.ok(url.href.startsWith(config.urls.steamAppDetails));
  return Response.json({
    10: { success: true, data: game },
    11: { success: true, data: { name: 'Free', header_image: 'image', is_free: true } },
    12: { success: true, data: {
      name: 'Soon', header_image: 'image', is_free: false, release_date: { coming_soon: true, date: '2030' },
    } },
    13: { success: false },
  });
}

async function selectGame(id: number, appId: number, expectedMethod = 'sendPhoto') {
  replies.length = 0;
  const msg = { ...message(id, TEXTS.pickGame), message_id: 42 };
  await bot.handleUpdate({
    update_id: 2,
    callback_query: { id: '1', from: msg.from, chat_instance: '1', message: msg, data: CB.game + appId },
  });
  assert.deepEqual(replies.map((r) => r.method), ['answerCallbackQuery', 'deleteMessage', expectedMethod]);
  assert.equal(replies[1]!.message_id, msg.message_id);
  assert.ok(replies.slice(1).every((r) => r.chat_id === id));
  return replies.at(-1)!;
}

test('callback diagnostics distinguish private messages from inline IDs without logging payloads', async (t) => {
  const id = 987654321;
  setup(id);
  t.mock.method(globalThis, 'fetch', mockSteam);
  const entries: Record<string, unknown>[] = [];
  t.mock.method(console, 'log', (line: string) => {
    assert.doesNotMatch(line, /987654321|secret|region:kz|game:10/);
    const entry = JSON.parse(line);
    if (entry.event === 'bot.callback') entries.push(entry);
  });
  const msg = message(id, 'secret text');
  const query = { id: 'secret callback', chat_instance: 'secret chat', from: msg.from };
  for (const [action, data] of [['region', CB.region + 'kz'], ['game', CB.game + 10]] as const) {
    replies.length = 0;
    await bot.handleUpdate({ update_id: id, callback_query: { ...query, data, inline_message_id: 'secret inline' } });
    assert.equal(replies.length, 0);
    await bot.handleUpdate({ update_id: id, callback_query: { ...query, data, message: msg } });
    assert.equal(replies[0]?.method, 'answerCallbackQuery');
    assert.deepEqual(entries.splice(0).map((e) => [e.action, e.hasMessage, e.hasInlineMessageId, e.chatType, e.outcome]), [
      [action, false, true, 'none', 'filtered'],
      [action, true, false, 'private', 'forwarded'],
    ]);
  }
  await bot.handleUpdate({ update_id: id, callback_query: { ...query, data: 'secret data', message: msg } });
  assert.deepEqual(entries.map((e) => [e.action, e.outcome]), [['unknown', 'forwarded'], ['unknown', 'unmatched']]);
});

test('private cards use the same balance independently for every edition', async (t) => {
  t.mock.method(globalThis, 'fetch', mockSteam);
  setup(2);
  await send(2, '/balance 2000');
  const card = await send(2, game.name);
  assert.match(card, /5 000 ₸ \(−20%\)\n≈ 1 000 ₽ по курсу/);
  assert.match(card, /баланса и комиссии 5%: 630 ₽/);
  assert.match(card, /Deluxe — 7 000 ₸ → 1 400 ₽ → 1 050 ₽/);
  assert.deepEqual(replies.map((r) => r.method), ['sendPhoto']);
  assert.equal(await send(2, 'many'), TEXTS.pickGame);
  const selected = await selectGame(2, 10);
  assert.equal(selected.photo, game.header_image);
  assert.equal(selected.caption?.replaceAll('\u00a0', ' '), card);
  assert.deepEqual(selected.reply_markup?.inline_keyboard, [[{ text: TEXTS.watch, callback_data: CB.watch + 10 }]]);
  assert.match(await send(2, '/balance'), /2 000 ₸/);
});

test('game selection replaces search buttons with only the applicable watch action', async (t) => {
  t.mock.method(globalThis, 'fetch', mockSteam);
  setup(7);
  addWatch(7, 10, game.name, game.price_overview.discount_percent);
  t.after(() => removeWatch(7, 10));
  const watched = await selectGame(7, 10);
  assert.deepEqual(watched.reply_markup?.inline_keyboard, [[{ text: TEXTS.unwatch, callback_data: CB.unwatch + 10 }]]);
  const free = await selectGame(7, 11);
  assert.match(free.caption!, /бесплатно/);
  assert.equal(free.reply_markup, undefined);
  const upcoming = await selectGame(7, 12);
  assert.match(upcoming.caption!, /2030/);
  assert.equal(upcoming.reply_markup, undefined);
  const unavailable = await selectGame(7, 13, 'sendMessage');
  assert.equal(unavailable.text, TEXTS.unavailable);
  assert.equal(unavailable.reply_markup, undefined);
});

test('game selection deletes the list before requesting Steam data without a loading message', async (t) => {
  setup(8);
  t.mock.method(globalThis, 'fetch', async () => {
    assert.equal(replies.at(-1)?.method, 'deleteMessage');
    throw new Error('Steam offline');
  });
  await assert.rejects(selectGame(8, 10), /Steam offline/);
  assert.deepEqual(replies.map((r) => r.method), ['answerCallbackQuery', 'deleteMessage']);
});

test('long edition names leave room for all prices, the link and the alert', async () => {
  const name = 'Long name '.repeat(50);
  const link = config.urls.steamApp + '10/';
  const card = await gameCardText({
    id: 10, name, developers: name, link, image: '', isFree: false, releaseDate: null,
    price: { currency: 'KZT', amount: 5000, formatted: '5 000 ₸', discount: 20 },
    editions: Array.from({ length: EDITIONS_LIMIT }, () => ({ name, amount: 5000 })),
  }, { telegram_id: 3, currency: 'KZT', fee_percent: 5 });
  assert.ok(`${TEXTS.discountAlert}\n${card}`.length <= CAPTION_LIMIT);
  assert.equal(card.split('• ').length - 1, EDITIONS_LIMIT);
  assert.ok(card.endsWith(link));
});

test('discount alerts use each subscriber’s current balance', async (t) => {
  t.mock.method(globalThis, 'fetch', mockSteam);
  for (const id of [4, 5]) {
    setup(id);
    addWatch(id, 10, game.name, 0);
  }
  await send(4, '/balance 2000');
  await send(5, '/balance 5000');
  replies.length = 0;
  await checkWatches(bot.api);
  assert.equal(replies.length, 2);
  assert.match(replies.find((r) => r.chat_id === 4)!.caption!, /5%: 630 ₽/);
  assert.match(replies.find((r) => r.chat_id === 5)!.caption!, /5%: 0 ₽/);
});

test('inline results and plain number conversions ignore the wallet', async (t) => {
  t.mock.method(globalThis, 'fetch', mockSteam);
  setup(6);
  async function inline() {
    const from = message(6, '').from;
    await bot.handleUpdate({ update_id: 3, inline_query: { id: '1', from, query: game.name, offset: '' } });
    return replies.at(-1)!.results;
  }
  const conversion = await send(6, '5000');
  const results = await inline();
  assert.match(conversion, /1 050 ₽/);
  assert.match(JSON.stringify(results), /1\s050 ₽/);
  await send(6, '/balance 2000');
  assert.equal(await send(6, '5000'), conversion);
  assert.deepEqual(await inline(), results);
});
