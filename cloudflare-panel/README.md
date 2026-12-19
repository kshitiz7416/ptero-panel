# WILDMC Control Panel — Cloudflare edition

Independent React/Vite control panel for a Minecraft server hosted by TitanNode/Pterodactyl.

## Architecture

- Vite + React frontend, served as static assets by Cloudflare Workers.
- Worker API keeps the Pterodactyl Client API key server-side.
- Signed, HttpOnly, Secure, SameSite=Strict admin session cookie.
- TitanNode/Pterodactyl remains the actual server host; this project does not install anything on the panel host.

## Cloudflare setup

Install dependencies and build:

```bash
npm install
npm run build
```

Set Worker secrets (never put these in Vite variables or GitHub):

```bash
npx wrangler secret put PTERODACTYL_API_KEY
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
```

Set non-secret variables in the Worker settings or with Wrangler:

- `PANEL_URL` = `https://panel.titannode.fun`
- `SERVER_ID` = your Pterodactyl server identifier

Generate a long random SESSION_SECRET (at least 32 random bytes). Use a unique strong ADMIN_PASSWORD.

Deploy:

```bash
npm run deploy
```

## Current implementation status

- Admin password login and signed session cookie.
- Server details/resource summary from Pterodactyl Client API.
- Start, stop and restart API actions.
- Authenticated console WebSocket-ticket endpoint.
- File listing endpoint.
- Backup listing and backup creation endpoints.
- Static React/Vite frontend scaffold based on Nova.

The upstream Nova UI still contains demo/placeholder areas (including its sample console component). Do not treat those as live controls until each page is wired to the API. Player counts require a Minecraft-side integration such as a supported plugin or query endpoint; Pterodactyl's generic resource endpoint does not supply player counts.

## Security

- Never commit API keys, passwords, session secrets, or console tokens.
- Keep the repository private if you add operational details.
- Use a dedicated Pterodactyl Client API key with only the permissions needed.
- Do not expose destructive operations to JARVIS without explicit confirmation and server-side authorization.
