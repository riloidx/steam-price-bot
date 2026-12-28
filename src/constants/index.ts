// Steam regions: store country code → label and the currency Steam charges there.
// TR moved to USD in 2023; BY is priced in USD too.
export const REGIONS = {
  kz: { name: '🇰🇿 Казахстан', currency: 'KZT' },
  ru: { name: '🇷🇺 Россия', currency: 'RUB' },
  ua: { name: '🇺🇦 Украина', currency: 'UAH' },
  us: { name: '🇺🇸 США', currency: 'USD' },
  tr: { name: '🇹🇷 Турция', currency: 'USD' },
  by: { name: '🇧🇾 Беларусь', currency: 'USD' },
} as const;
export type RegionCode = keyof typeof REGIONS;

// Currencies a user can pay with, code → symbol.
export const CURRENCY_SYMBOLS: Record<string, string> = {
  RUB: '₽',
  BYN: 'Br',
  KZT: '₸',
  UAH: '₴',
  USD: '$',
  EUR: '€',
};
export const HOME_CURRENCIES = ['RUB', 'BYN', 'KZT', 'UAH', 'USD', 'EUR'] as const;

export const FEE_PRESETS = [0, 3, 5, 10, 15] as const;
export const MAX_FEE_PERCENT = 99;

export const SEARCH_LIMIT = 5;
export const CAPTION_LIMIT = 1024;
export const CARD_NAME_LIMIT = 128;
export const EDITIONS_LIMIT = 6;
export const STEAM_LANGUAGE = 'russian';
export const FETCH_TIMEOUT_MS = 10_000;
export const RATES_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
export const KEYBOARD_COLUMNS = 2;
export const WATCH_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
// appdetails allows ~200 requests per 5 min per IP.
export const WATCH_REQUEST_DELAY_MS = 1_500;
export const INLINE_CACHE_SECONDS = 300;

export const LOG_EVENTS = {
  search: 'steam.storesearch',
  details: 'steam.appdetails',
  rates: 'rates.fetch',
  missingRate: 'rates.missing',
  started: 'bot.started',
  polling: 'bot.polling',
  shutdown: 'bot.shutdown',
  update: 'bot.update',
  callback: 'bot.callback',
  reply: 'bot.error_reply',
  watch: 'watch.check',
  notify: 'watch.notify',
} as const;

export const LOG_ERROR_CODES = new Set([
  'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'UND_ERR_SOCKET',
  'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ERR_SQLITE_ERROR',
]);

// Callback-data prefixes, payload follows the prefix.
export const CB = {
  region: 'region:',
  currency: 'currency:',
  fee: 'fee:',
  game: 'game:',
  watch: 'watch:',
  unwatch: 'unwatch:',
} as const;

// Same physical keys on QWERTY and ЙЦУКЕН, for fixing "ыефдлук" → "stalker".
export const LAYOUT_EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
export const LAYOUT_RU = 'ёйцукенгшщзхъфывапролджэячсмитьбю';

export const TEXTS = {
  greet: 'Привет! Я покажу цену игры в твоём регионе Steam и сколько нужно закинуть в твоей валюте.',
  chooseRegion: 'Выбери регион своего аккаунта Steam:',
  chooseCurrency: 'В какой валюте ты пополняешь Steam?',
  chooseFee: 'Какая комиссия у твоего способа пополнения? Своё значение: /fee 7.5',
  ready: 'Готово! Пришли название игры или сумму в валюте Steam (например 5000).',
  balance: 'Баланс Steam',
  balanceUsage: (currency: string) =>
    `Введи сумму в ${currency} с точностью до двух знаков после запятой.\nУстановить — /balance 2000,50\nСбросить — /balance 0`,
  invalidBalance: 'Не удалось сохранить баланс. Введи сумму от нуля.',
  payment: (fee: number, withBalance = false) =>
    `💳 К оплате ${withBalance ? 'с учётом баланса и комиссии' : 'с комиссией'} ${fee}%`,
  editions: 'Издания (Steam → по курсу → к оплате):',
  feeUsage: `Укажи комиссию числом от 0 до ${MAX_FEE_PERCENT}, например: /fee 7.5`,
  notFound: 'Не нашёл. Попробуй официальное название или его начало (например «hollow kn»).',
  pickGame: 'Нашёл несколько вариантов:',
  unavailable: 'Похоже, эта игра недоступна в твоём регионе.',
  comingSoon: 'Ещё не вышла, релиз:',
  error: 'Произошла ошибка, попробуй ещё раз.',
  invalid: '❌ Неверное значение',
  watch: '🔔 Следить за скидкой',
  unwatch: '🔕 Не следить',
  watchOn: 'Сообщу, когда появится скидка',
  watchOff: 'Больше не слежу',
  watchlist: 'Слежу за скидками (нажми, чтобы убрать):',
  watchlistEmpty: 'Ты пока ни за чем не следишь. Открой игру и нажми «🔔 Следить за скидкой».',
  discountAlert: '🔥 Скидка!',
  inlineSetup: 'Сначала настрой бота',
  inlineNoPrice: 'Бесплатно или цена не указана',
} as const;

export const COMMANDS = [
  { command: 'start', description: 'Начать / настроить' },
  { command: 'settings', description: 'Мои настройки' },
  { command: 'region', description: 'Регион Steam' },
  { command: 'currency', description: 'Валюта пополнения' },
  { command: 'balance', description: 'Посмотреть или изменить баланс Steam' },
  { command: 'fee', description: 'Комиссия пополнения, %' },
  { command: 'watchlist', description: 'Слежу за скидками' },
];
