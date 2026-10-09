<h1 align="center">
  <img src="public/img/logo.png" alt="Pterodactyl Panel logo" width="48" align="absmiddle">
  Pterodactyl Panel
</h1>

[![Build and publish](https://github.com/nicolas-gatta/ptero-panel/actions/workflows/docker-publish.yml/badge.svg)](https://github.com/nicolas-gatta/ptero-panel/actions/workflows/docker-publish.yml)
[![GHCR](https://img.shields.io/badge/Container-GHCR-2496ED?logo=docker)](https://github.com/nicolas-gatta/ptero-panel/pkgs/container/ptero-panel)
[![Node.js](https://img.shields.io/badge/Node.js-22.x-4fb0a5?logo=node.js&logoColor=white)](https://nodejs.org/)
[![npm](https://img.shields.io/badge/npm-bundled%20with%20Node.js-4fb0a5?logo=npm&logoColor=white)](https://www.npmjs.com/)
[![License](https://img.shields.io/github/license/nicolas-gatta/ptero-panel?color=4fb0a5)](LICENSE)

A self-hosted panel showing Pterodactyl server status/controls. It's a standalone web app that can be directly open in any browser.

It can also be embedded into popular self-hosted dashboards such as [Homepage](https://gethomepage.dev), [Homarr](https://homarr.dev), [Dashy](https://dashy.to), [Heimdall](https://heimdall.site) or [Organizr](https://organizr.app) as well as any dashboard that supports embedding external pages via an iframe.

Servers are organized into a **category tree** - click a category to drill into its subcategories or straight into its server list with the ability to navigate back up.

Configuration (Client API key, panel URL, server tree) is set through an in-app **Settings page** rather than environment variables and is persistant on the disk. The API key is stored and used **server-side only** - the browser never sees it; the backend proxies all Pterodactyl API calls.

## Setup

### Docker Compose

Create a `docker-compose.yml` file:

```yaml
services:
  ptero-panel:
    image: ghcr.io/nicolas-gatta/ptero-panel:latest
    container_name: ptero-panel
    volumes:
      - /opt/ptero-panel/data:/ptero-panel/data
    ports:
      - "<PORT>:3000"
    restart: unless-stopped
````

Start the container:

```bash
docker compose pull
docker compose up -d
```

---

### Manual Installation

If you prefer running the application directly from source, make sure you have Node.js and npm installed.

1. Clone the repository:
```bash
git clone https://github.com/nicolas-gatta/ptero-panel.git
cd ptero-panel
```

2. Install dependencies:
```bash 
npm install
```

3. Start the application:
```bash 
npm start
```
---

### Configuration

Once the container or app is running, open:

```
http://<host>:8091/settings.html
```
and configure the following options:

* **API Key** - Your Pterodactyl Client API key.
* **Panel URL** - The base URL of your Pterodactyl panel (the same address you use to log in). Do not add `/api/...` paths ! **The backend automatically appends the required API endpoints.**
* **Server Tree** - A JSON array defining your server organization.

Each node can be either:

#### Leaf category

```json
{
  "name": "...",
  "icon": "...",
  "servers": []
}
```

#### Branch category

```json
{
  "name": "...",
  "icon": "...",
  "categories": []
}
```

#### Example

```json
[
  { 
    "name": "Survival", 
    "icon": "🏕️", 
    "servers": 
    [
        { "id": "1", "name": "Valheim" }
    ]
  },
  { "name": "Modded", 
    "icon": "🧩", 
    "categories": [
        { 
            "name": "ARK Cluster", 
            "icon": "🦖", 
            "servers": 
            [
                { "id": "2", "name": "ARK Island" },
                { "id": "3", "name": "ARK Center" }
            ]
        }]
    }
]
```
The settings page validates the JSON configuration in real time and prevents saving invalid configurations.

---

### Optional: embed in Homepage

If you'd rather have it show up inside your Homepage dashboard instead of
(or as well as) visiting it directly, add it as an `iframe` widget:

```yaml
Game Servers:
  - Server Dashboard:
      href: http://<host>:3000
      widget:
        type: iframe
        src: http://<host>:3000
        classes: h-96
```


## Contributing

Contributions, issues, and feature requests are welcome!

Feel free to open an issue or submit a pull request.
