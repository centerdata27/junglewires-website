# Junglewires Live (server)

Tiny Cloudflare Worker + Durable Object that powers the live 3D plaza on junglewires.com.
Each visitor gets a random animal name and their own color; positions and emotes are relayed
to everyone else in real time. Nothing personal is stored, and visitors disappear when they leave.

Deploy (from this folder):

```bash
npx wrangler login     # opens Cloudflare in your browser, click Allow
npx wrangler deploy
```

It deploys to `https://junglewires-live.0kevindelacruz0.workers.dev` (WebSocket path `/plaza`).
Runs on the Workers free plan (SQLite-backed Durable Object).

Local test: `npx wrangler dev --var ALLOW_LOCAL:1`, then open the site with
`?live=ws://127.0.0.1:8787/plaza`.

Auto-deploys: Cloudflare Workers Builds is connected to this folder (path `/live-server`, branch `main`).
