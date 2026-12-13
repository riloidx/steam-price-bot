// Pure helpers, no config/env imports so they stay testable.
import { CURRENCY_SYMBOLS, FETCH_TIMEOUT_MS, LAYOUT_EN, LAYOUT_RU } from '../constants/index.ts';

export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

export function convert(amount: number, rate: number, feePercent: number, balanceCents = 0) {
  const converted = amount * rate;
  // Only game prices use a wallet balance. Keep arbitrary converter inputs unrounded.
  const missing = balanceCents ? Math.max(0, Math.round(amount * 100) - balanceCents) / 100 : amount;
  return { converted, toPay: missing * rate * (1 + feePercent / 100) };
}

export function formatMoney(amount: number, currency: string): string {
  const value = amount.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  return `${value} ${CURRENCY_SYMBOLS[currency] ?? currency}`;
}

// Retypes text as if the keyboard layout was switched (RU→EN if it has cyrillic, else EN→RU).
export function switchLayout(text: string): string {
  const toEn = /[а-яё]/i.test(text);
  const [from, to] = toEn ? [LAYOUT_RU, LAYOUT_EN] : [LAYOUT_EN, LAYOUT_RU];
  return [...text.toLowerCase()].map((ch) => to[from.indexOf(ch)] ?? ch).join('');
}

// "5000", "5 000", "12,5" → number; anything else → null.
export function parseAmount(text: string): number | null {
  const normalized = text.replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

// Parse cents directly so extra decimals are never silently rounded.
export function parseBalanceCents(text: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.replace(/\s/g, ''));
  if (!match) return null;
  const cents = Number(match[1] + (match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

// Steam edition label "Name - <span ...>old</span> new" → "Name".
export function editionName(optionText: string): string {
  const i = optionText.lastIndexOf(' - ');
  return (i > 0 ? optionText.slice(0, i) : optionText).replace(/<[^>]+>/g, '').trim();
}
