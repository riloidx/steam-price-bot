import { config } from '../config/index.ts';
import { LOG_EVENTS, RATES_CACHE_TTL_MS } from '../constants/index.ts';
import { log } from '../log/index.ts';
import { getJson } from '../utils/index.ts';

// base currency → { rates: { target: rate }, fetchedAt }
const cache = new Map<string, { rates: Record<string, number>; fetchedAt: number }>();

async function fetchRates(base: string): Promise<Record<string, number>> {
  let lastError: unknown;
  for (const [index, url] of config.urls.rates.entries()) {
    try {
      const { data, meta } = await getJson<Record<string, unknown>>(`${url}${base}.json`, {
        event: LOG_EVENTS.rates, source: index === 0 ? 'primary' : 'mirror',
      });
      log({ ...meta, outcome: data[base] ? 'ok' : 'missing_base' });
      return data[base] as Record<string, number>;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

// Market rate: 1 unit of `from` = N units of `to`.
export async function getRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;
  const base = from.toLowerCase();
  let entry = cache.get(base);
  if (!entry || Date.now() - entry.fetchedAt > RATES_CACHE_TTL_MS) {
    entry = { rates: await fetchRates(base), fetchedAt: Date.now() };
    cache.set(base, entry);
  }
  const rate = entry.rates[to.toLowerCase()];
  if (!rate) {
    log({ event: LOG_EVENTS.missingRate });
    throw new Error(`No rate ${from}→${to}`);
  }
  return rate;
}
