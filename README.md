# Steam Price Bot

Telegram bot for people whose Steam account is in one region (e.g. Kazakhstan) while they pay in another currency (e.g. RUB via a top-up service).

- Search a game → see its regional price, the full price in your payment currency, and how much to pay after applying your Steam balance and top-up fee.
- Set your Steam wallet balance with `/balance 2000`. The bot uses it for private game cards, each edition and discount alerts.
- Send a number (e.g. `5000`) → get how much that Steam-currency amount costs in your currency.
- Games with several editions (Deluxe, Ultimate…) list every edition with its price.
- Tap **🔔 Watch for a discount** on a game card → the bot checks every 6 hours and messages you when the discount grows.
- Inline mode: type `@your_bot elden ring` in any chat to share a price card.

The bot UI is in Russian. This translated example uses a wallet balance of 2,000 ₸ and a sample rate of 0.20 ₽ per ₸.

```
🎮 Example Game
Price in Steam: 5 000 ₸
≈ 1 000 ₽ at market rate
💳 To pay after balance and 5% fee: 630 ₽
```

## How the price is calculated

```
full_price = steam_price × market_rate
shortfall = max(steam_price − wallet_balance, 0)
to_pay = shortfall × market_rate × (1 + fee / 100)
```

The bot applies the fee only to the shortfall. In the example, the wallet needs 3,000 ₸ more, which costs 600 ₽ plus a 30 ₽ fee. If the wallet covers the price, the payment is zero.

Enter the balance manually in your Steam region's currency, with up to two decimal places. Each update replaces the previous amount. The bot remembers a separate balance for each wallet currency, defaulting to zero. Changing the payment currency leaves it intact. Update the balance after purchases or top-ups. Looking up games never spends it.

Plain number conversions and inline cards shared in other chats always use the full amount, independent of your wallet balance.

Steam's internal exchange rate is not public, and it doesn't matter here: you pay the top-up service at *its* rate. So the bot uses the daily market rate and lets you set your own fee to match your service.

## Requirements

- Node.js ≥ 22.18 (runs TypeScript natively, no build step)
- pnpm

## Setup

```bash
pnpm install
cp .env.example .env   # set BOT_TOKEN from @BotFather
pnpm dev
```

| Variable    | Required | Default              |
|-------------|----------|----------------------|
| `BOT_TOKEN` | yes      | —                    |
| `DB_PATH`   | no       | `./data/bot.sqlite`  |

## Scripts

| Command          | Description                    |
|------------------|--------------------------------|
| `pnpm dev`       | Run in watch mode              |
| `pnpm start`     | Run                            |
| `pnpm typecheck` | Type-check with `tsc --noEmit` |
| `pnpm test`      | Run tests (`node --test`)      |

## Bot commands

| Command     | Description                                       |
|-------------|---------------------------------------------------|
| `/start`    | Onboarding: Steam region → your currency → fee    |
| `/settings` | Show current settings                             |
| `/region`   | Change Steam region                               |
| `/currency` | Change the currency you pay with                  |
| `/balance`  | Show the current Steam wallet balance and usage   |
| `/balance 2000` | Set the balance in Steam currency             |
| `/balance 0` | Reset the current wallet balance to zero         |
| `/fee 7.5`  | Set a custom top-up fee in percent                |
| `/watchlist`| Games watched for discounts (tap to remove)       |

Any other text is a game search; a plain number is an amount conversion. The bot only answers in private chats.

Inline mode must be enabled once in @BotFather (`/setinline`).

## Search limitations

The bot uses Steam's own store search. It matches title prefixes and official localized names (`hollow kn`, `ведьмак`), but not typos (`hollow knigt`) or unofficial names. If nothing is found, it retries with the keyboard layout switched (`ыефдлук` → `stalker`).

## Stack

- [grammY](https://grammy.dev) — the only runtime dependency
- `node:sqlite` — built-in SQLite, no ORM
- Built-in `fetch`, `--env-file` and `node:test`

## External APIs (no keys needed)

- Steam Store: `storesearch`, `appdetails`
- Exchange rates: [fawazahmed0/exchange-api](https://github.com/fawazahmed0/exchange-api) (jsDelivr + Cloudflare mirror)

## Project structure

```
src/
  index.ts       entry point
  bot/           commands, callbacks, onboarding, game card, inline mode
                 watch.ts: periodic discount checker
  config/        env and external URLs
  constants/     regions, currencies, texts, limits
  db/            SQLite users, balances and watches tables
  log/           structured diagnostics
  rates/         exchange rates with cache
  steam/         Steam search and app details
  utils/         pure helpers + tests
```

## License

ISC
