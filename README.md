# Team Assassino · OSRS Boss Bingo

Interactive board and planner for the clan Boss Bingo event (Dec 1–14, 2026).

- **Board**: click tiles as drops land. Progress saves in your browser (localStorage). "Copy share link" puts ticked tiles in the URL so teammates can load the same board.
- **Planner**: re-ranks every 3-line combination by expected team-hours left, based on what's still missing. Click a plan to highlight it on the board.
- **Kill speeds & people per boss**: set what your team actually gets. Team-hours = hours × people (e.g. duo Graardor counts double).
- **Drop calculator**: chance of at least one drop in N kills, kills needed for 50/75/90/95%, and a dryness check.

## Editing the board
Everything lives in `src/data.js`: tiles, drop rates, bosses, default kill speeds, event dates.

## Run locally
```bash
npm install
npm run dev
```

## Deploy
Pushing to `main` builds and deploys via GitHub Actions. One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

Drop rates from the OSRS Wiki (checked 30 Nov 2026). Not affiliated with Jagex.
