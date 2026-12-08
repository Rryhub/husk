# Gloam

Gloam is a browser based prediction market for BTC, ETH, and SOL price outcomes. Users make predictions with practice points. Each market shows its win condition before trading, and resolved markets display the recorded price evidence used to determine the outcome.

> Gloam uses practice points. The interface does not process deposits or real money.

## Features

- Browse open and resolved markets with current YES and NO probabilities.
- View BTC, ETH, and SOL price ticks supplied through Pyth data.
- Create markets with a question, asset, threshold, rule, and closing time.
- Buy or sell YES and NO shares using practice points.
- Preview estimated shares or proceeds before submitting a trade.
- Sign up, sign in, and view your balance and positions.
- Review recent activity and resolution evidence, including the threshold and recorded high, low, and final prices.
- Refresh market data automatically while the page is open.

## How markets resolve

Each market is tied to an asset, a USD threshold, a time window, and one of these rules:

| Rule | YES wins when |
| --- | --- |
| Touches or goes above | A recorded Pyth price reaches or exceeds the threshold during the market window. |
| Touches or drops below | A recorded Pyth price reaches or falls below the threshold during the market window. |
| Is above at the deadline | The last recorded Pyth price before the deadline is greater than the threshold. Earlier touches do not count. |
| Is below at the deadline | The last recorded Pyth price before the deadline is less than the threshold. Earlier touches do not count. |

A winning share pays one practice point. Resolved markets show the evidence returned by the backend. The market's displayed rules should be reviewed before trading.

## Requirements

- Node.js 18 or newer
- A browser with access to the internet for the Supabase JavaScript client and hosted fonts
- The configured Supabase project and its backend services (see [Supabase integration](#supabase-integration))

This project has no npm package dependencies, so `npm install` is not required to run the included server.

## Run locally

```sh
npm start
```

Then open <http://localhost:3000>.

The server uses `PORT` when it is set and otherwise listens on port `3000`. Check that the HTTP server is responding at <http://localhost:3000/health>; it returns:

```json
{"status":"ok"}
```

The health route checks only that the Node server is running. It does not test Supabase, authentication, or price data.

## Supabase integration

The browser app connects directly to Supabase. The project URL and public anon key are currently set near the top of `app.js`. To use a different Supabase project, update those values there. The key is shipped to the browser, so it must be an anon/public key; never put a service-role key in client-side code.

The app expects a Supabase backend with:

- Tables queried by the client: `markets`, `price_ticks`, `trades`, `profiles`, and `positions`.
- Supabase Auth email/password sign-up and sign-in. New accounts are shown a starting balance of 1,000 practice points by the UI/backend flow.
- A `create_market` RPC for creating a market.
- A `trade` RPC for buying and selling shares.
- A `resolve` Edge Function. The client requests it when it finds markets that have passed their closing time; price collection and resolution also depend on the backend's scheduled data flow.
- Price tick data for BTC, ETH, and SOL from Pyth, plus the database policies and server-side checks needed to protect user and market data.

The repository contains the static frontend and a small Node HTTP server only. It does **not** include Supabase migrations/schema, RPC implementations, Edge Function source, Pyth price collector, or deployment configuration for those services. A fresh Supabase project needs those backend pieces configured before account, market, trading, and resolution flows will work. Apply appropriate Row Level Security policies; the browser anon key is public by design.

## Project structure

```text
.
├── app.js        # Supabase client, page rendering, auth, markets, and trades
├── index.html    # App shell and Supabase browser client CDN import
├── package.json  # Start script and Node.js engine requirement
├── server.js     # Static HTTP server and /health endpoint
└── style.css     # Responsive dark theme and component styles
```

## HTTP routes

The Node server serves `index.html`, `style.css`, and `app.js`. It also provides `GET /health` for a basic process check. Unknown paths fall back to the app shell so browser refreshes continue to load the page. Non-GET and non-HEAD requests receive `405 Method Not Allowed`.

## License

No license file is currently included. Contact the project owner for permission before redistributing or reusing the code.
