import { createBot } from './bot/index.ts';
import { checkWatches } from './bot/watch.ts';
import { COMMANDS, LOG_EVENTS, WATCH_CHECK_INTERVAL_MS } from './constants/index.ts';
import { closeDb } from './db/index.ts';
import { log, logError } from './log/index.ts';

const bot = createBot();
const watchTimer = setInterval(() => {
  checkWatches(bot.api).catch((error) => logError({ event: LOG_EVENTS.watch }, error));
}, WATCH_CHECK_INTERVAL_MS);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(watchTimer);
    await bot.stop().catch((error) => logError({ event: LOG_EVENTS.shutdown }, error));
    closeDb();
  });
}

try {
  await bot.api.setMyCommands(COMMANDS);
  await bot.start({ onStart: () => log({ event: LOG_EVENTS.started }) });
} catch (error) {
  logError({ event: LOG_EVENTS.polling }, error);
  clearInterval(watchTimer);
  closeDb();
  process.exitCode = 1;
}
