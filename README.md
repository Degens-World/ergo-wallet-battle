# ⚔️ Ergo Wallet Battle

## Live Demo

**[https://ad-ergo-wallet-battle-1775098193154.vercel.app](https://ad-ergo-wallet-battle-1775098193154.vercel.app)**

**Two wallets enter. One degen wins.**

A head-to-head Ergo wallet showdown that scores two addresses across five degen metrics and crowns a winner.

## How It Works

Enter any two Ergo wallet addresses. The app fetches live on-chain data from the Ergo Explorer API and calculates a **Degen Score (0–100)** for each wallet across five categories:

| Category | Max Points | What It Measures |
|---|---|---|
| Balance | 30 | ERG held (log scale, peaks at 10k ERG) |
| TX Activity | 25 | Total transactions (log scale, peaks at 1000) |
| Token Diversity | 20 | Number of different tokens held |
| Network Reach | 15 | Unique counterparty wallets interacted with |
| Whale Bonus | 10 | Largest single transaction ever |

## Titles

| Score | Title |
|---|---|
| 0 | Normie |
| 10 | Paper Hands |
| 20 | Hodler |
| 35 | Degen |
| 50 | Chad Degen |
| 65 | Whale Caller |
| 80 | Based Gigachad |
| 90 | Blockchain Deity |
| 100 | Satoshi's Ghost |

## Tech

- Vanilla HTML/CSS/JS — no build step
- Ergo Explorer API v1 (`api.ergoplatform.com`)
- No wallet connection required — read-only

## Run Locally

```bash
npx serve .
```

Then open `http://localhost:3000`.
