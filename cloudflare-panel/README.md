# WILDMC Control Panel — Cloudflare edition

Independent React/Vite control panel for the WILDMC Minecraft server hosted by TitanNode/Pterodactyl.

## Repository layout

This project lives in `cloudflare-panel/` on the `wildmc-cloudflare-panel` branch of the existing `kshitiz7416/ptero-panel` repository. The original root-level app is left untouched.

## Architecture

- React + Vite frontend served as static assets by a Cloudflare Worker.
- Worker API keeps the Pterodactyl Client API key server-side.
- Signed, HttpOnly, Secure, SameSite=Strict admin session cookie.
- TitanNode/Pterodactyl remains the actual server host; nothing is installed on the TitanNode host.

## Cloudflare configuration

The non-secret variables are already set in `wrangler.jsonc`:

- `PANEL_URL` = `https://panel.titannode.fun`
- `SERVER_ID` = `d07d9865`

From this directory, install dependencies and build:

```bash
npm install
npm run build
```

Create these Worker secrets in Cloudflare (or with Wrangler). Never put them in GitHub or Vite variables:

```bash
npx wrangler secret put PTERODACTYL_API_KEY
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
```

Use a dedicated Pterodactyl **Client API** key with only the required server read, power, console, file-list and backup permissions. Use a unique strong admin password. Generate a long random session secret (at least 32 random bytes), for example with `openssl rand -hex 32`.

Deploy manually:

```bash
npm run deploy
```

For Git-connected Cloudflare Workers Builds, connect this GitHub repository and select branch `wildmc-cloudflare-panel`, set the root directory to `cloudflare-panel`, build command to `npm run build`, and deploy command to `npx wrangler deploy`. Add the three secrets in the Worker settings before testing login.

## Implemented in this first build

- Admin password login and signed session cookie.
- Server details and live resource summary from the Pterodactyl Client API.
- Start, stop and restart API actions.
- Console WebSocket ticket endpoint and browser-side console connection.
- Authenticated file-list endpoint.
- Backup listing and backup creation endpoints.
- Nova React/Vite dashboard shell and responsive dark theme, rebranded as WILDMC.

## Not implemented yet

- File upload, edit, rename, delete and download UI/actions.
- Backup restore/delete UI/actions.
- Databases, schedules, allocations and user-management pages.
- Minecraft player list/kick/ban integration. Generic Pterodactyl resource data does not provide player counts; this needs a Minecraft plugin/query integration.
- JARVIS assistant and its permission/confirmation workflow.
- Rate limiting and optional persistent audit logging.

The Nova upstream has placeholder pages. Do not treat those pages as live controls until they are connected to their corresponding authenticated API routes. The overview's network/uptime chart is still presentation/demo data, not live telemetry.

## Security notes

- Never commit API keys, passwords, session secrets or console tokens.
- Do not expose Pterodactyl API credentials in `VITE_*` variables or browser JavaScript.
- Keep the repository private if you later add operational details.
- Destructive actions and any future AI-triggered commands must require explicit confirmation and server-side authorization.
