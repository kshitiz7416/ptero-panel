const express = require('express');
const fs = require('fs');
const path = require('path');
const os = require("os");


const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || '/data';
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---- Config persistence ----
function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      apiKey: parsed.apiKey || '',
      pteroUrl: parsed.pteroUrl || '',
      tree: Array.isArray(parsed.tree) ? parsed.tree : []
    };
  } catch {
    return { apiKey: '', pteroUrl: '', tree: [] };
  }
}

function getLocalIp() {
  const interfaces = os.networkInterfaces();

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }

  return "localhost";
}

function saveConfig(cfg) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

// ---- Settings API ----
// Never sends the stored apiKey back to the browser - only whether one is set.
app.get('/api/config', (req, res) => {
  const cfg = loadConfig();
  res.json({
    pteroUrl: cfg.pteroUrl,
    tree: cfg.tree,
    hasApiKey: Boolean(cfg.apiKey)
  });
});

app.post('/api/config', (req, res) => {
  const { apiKey, pteroUrl, tree } = req.body || {};

  if (typeof pteroUrl !== 'string' || !pteroUrl.trim()) {
    return res.status(400).json({ error: 'pteroUrl is required' });
  }
  if (!Array.isArray(tree)) {
    return res.status(400).json({ error: 'tree must be a JSON array' });
  }

  const existing = loadConfig();
  const next = {
    // Blank apiKey in the form means "keep the existing one"
    apiKey: (typeof apiKey === 'string' && apiKey.trim()) ? apiKey.trim() : existing.apiKey,
    pteroUrl: pteroUrl.trim().replace(/\/+$/, ''),
    tree
  };

  try {
    saveConfig(next);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: `Failed to save config: ${e.message}` });
  }
});

// ---- Pterodactyl proxy (server-side, key never sent to the browser) ----
async function pteroFetch(cfgPathSuffix, method = 'GET', body = null) {
  const cfg = loadConfig();
  if (!cfg.apiKey || !cfg.pteroUrl) {
    throw new Error('Not configured yet - visit /settings.html');
  }
  const url = `${cfg.pteroUrl}${cfgPathSuffix}`;
  const opts = {
    method,
    headers: {
      'Authorization': `Bearer ${cfg.apiKey}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    }
  };
  if (body) opts.body = JSON.stringify(body);

  let res;
  try {
    res = await fetch(url, opts);
  } catch (e) {
    // Network-level failure: DNS, connection refused, TLS, etc.
    console.error(`[ptero-proxy] Network error reaching ${url}:`, e.code || e.message);
    throw new Error(`Cannot reach Pterodactyl at ${cfg.pteroUrl} (${e.code || e.message})`);
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    console.error(`[ptero-proxy] ${method} ${url} -> HTTP ${res.status}: ${bodyText.slice(0, 300)}`);
    throw new Error(`Pterodactyl API HTTP ${res.status}`);
  }

  if (method === 'GET') return res.json();
  return null;
}

app.get('/api/servers/:id/resources', async (req, res) => {
  try {
    const data = await pteroFetch(`/api/client/servers/${req.params.id}/resources`);
    res.json(data.attributes);
  } catch (e) {
    console.error(`[api] GET /api/servers/${req.params.id}/resources failed:`, e.message);
    res.status(502).json({ error: e.message });
  }
});

app.post('/api/servers/:id/power', async (req, res) => {
  try {
    await pteroFetch(`/api/client/servers/${req.params.id}/power`, 'POST', { signal: req.body.signal });
    res.json({ ok: true });
  } catch (e) {
    console.error(`[api] POST /api/servers/${req.params.id}/power failed:`, e.message);
    res.status(502).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 ptero-panel accessible on:`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Network: http://${getLocalIp()}:${PORT}`);
});