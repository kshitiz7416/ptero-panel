import { escapeHtml } from './utils.js';

let TREE = [];
let currentPath = [];
let pollTimer = null;

function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2500);
}

function showError(msg) {
    const el = document.getElementById("error");
    el.textContent = msg;
    el.style.display = "block";
}

async function getServerResources(id) {
    try {
        const res = await fetch(`/api/servers/${id}/resources`);
        if (!res.ok) return null;
        return res.json();
    } catch {
        return null;
    }
}

async function sendPowerAction(id, action) {
    try {
        const res = await fetch(`/api/servers/${id}/power`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ signal: action }),
        });
        if (!res.ok)
            throw new Error((await res.json()).error || "request failed");
        showToast(`// ${action.toUpperCase()} signal sent`);
        setTimeout(() => renderCurrentView(), 2000);
    } catch (e) {
        showToast(`// Error: ${e.message}`);
    }
}

function formatCPU(val) {
    return val ? `${val.toFixed(1)}%` : "-";
}

function formatRAM(bytes) {
    if (!bytes) return "-";
    return `${(bytes / 1024 / 1024).toFixed(0)} MB`;
}

function formatNetwork(bytes) {
    if (!bytes) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024)
        return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatUptime(ms) {
    const s = Math.floor(ms / 1000),
        h = Math.floor(s / 3600),
        m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function getStatusClass(state) {
    if (state === "running") return "running";
    if (state === "starting") return "starting";
    if (state === "stopping") return "stopping";
    return "offline";
}

function getNode(path) {
    let level = { categories: TREE };
    for (const name of path) {
        const next = (level.categories || []).find((c) => c.name === name);
        if (!next) return null;
        level = next;
    }
    return level;
}

function countServers(node) {
    let count = 0;
    if (node.servers) count += node.servers.length;
    if (node.categories)
        for (const c of node.categories) count += countServers(c);
    return count;
}


function pathToHash(path) {
    return path.map((name) => encodeURIComponent(name)).join("/");
}

function pathFromHash() {
    const raw = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!raw) return [];
    return raw.split("/").filter(Boolean);
}

function navigateTo(path) {
    currentPath = path;
    const hash = pathToHash(path);
    // Avoid pushing a duplicate history entry if we're already there
    if (location.hash.replace(/^#/, "") !== hash) {
        location.hash = hash;
    } else {
        renderCurrentView();
    }
}

window.addEventListener("hashchange", () => {
    const pathFromUrl = pathFromHash();
    const node = getNode(pathFromUrl);
    currentPath = node ? pathFromUrl : [];
    renderCurrentView();
});

function renderBreadcrumb() {
    const el = document.getElementById("breadcrumb");
    let html = `<span class="crumb ${currentPath.length === 0 ? "current" : ""}" data-idx="-1">// Home</span>`;
    currentPath.forEach((name, i) => {
        const isLast = i === currentPath.length - 1;
        html += `<span class="crumb-sep">›</span><span class="crumb ${isLast ? "current" : ""}" data-idx="${i}">${name}</span>`;
    });
    el.innerHTML = html;
    el.querySelectorAll(".crumb").forEach((c) => {
        c.addEventListener("click", () => {
            const idx = parseInt(c.dataset.idx, 10);
            navigateTo(idx === -1 ? [] : currentPath.slice(0, idx + 1));
        });
    });
}

function renderCategoryGrid(node) {
    const view = document.getElementById("view");
    const cards = (node.categories || [])
        .map((cat) => {
            const total = countServers(cat);
            return `
        <div class="category-card" data-name="${cat.name}">
          <span class="category-icon">${cat.icon || "📁"}</span>
          <div class="category-name">${cat.name}</div>
          <div class="category-meta">
            <span class="category-count">${total} server${total !== 1 ? "s" : ""}</span>
          </div>
        </div>
      `;
        })
        .join("");
    view.innerHTML = `<div class="category-grid">${cards}</div>`;
    view.querySelectorAll(".category-card").forEach((c) => {
        c.addEventListener("click", () => {
            navigateTo([...currentPath, c.dataset.name]);
        });
    });
}

function renderServerCard(server, resources) {
    const state = resources?.current_state || "offline";
    const statusClass = getStatusClass(state);
    const stats = resources?.resources || {};
    const isOnline = state === "running";
    const isOff = state === "offline";
    const safeName = escapeHtml(server.name);
    const safeId = escapeHtml(String(server.id));
    return `
      <div class="server-card ${statusClass}">
        <div class="server-top">
          <div>
            <div class="server-name">${safeName}</div>
            <div class="server-id"># ${safeId}</div>
          </div>
          <div class="status-badge ${statusClass}">
            <div class="status-dot"></div>
            ${state}
          </div>
        </div>
        <div class="server-stats">
          <div class="stat"><div class="stat-label">CPU</div><div class="stat-value ${!isOnline ? "offline" : ""}">${isOnline ? formatCPU(stats.cpu_absolute) : "-"}</div></div>
          <div class="stat"><div class="stat-label">RAM</div><div class="stat-value ${!isOnline ? "offline" : ""}">${isOnline ? formatRAM(stats.memory_bytes) : "-"}</div></div>
          <div class="stat"><div class="stat-label">Net ↓</div><div class="stat-value ${!isOnline ? "offline" : ""}">${isOnline ? formatNetwork(stats.network_rx_bytes) : "-"}</div></div>
          <div class="stat"><div class="stat-label">Net ↑</div><div class="stat-value ${!isOnline ? "offline" : ""}">${isOnline ? formatNetwork(stats.network_tx_bytes) : "-"}</div></div>
          <div class="stat"><div class="stat-label">Uptime</div><div class="stat-value ${!isOnline ? "offline" : ""}">${isOnline && stats.uptime ? formatUptime(stats.uptime) : "-"}</div></div>
        </div>
        <div class="server-actions">
          <button class="btn btn-start" ${!isOff ? "disabled" : ""} onclick="sendPowerAction('${server.id}','start')">▶ Start</button>
          <button class="btn btn-restart" ${isOff ? "disabled" : ""} onclick="sendPowerAction('${server.id}','restart')">↺ Restart</button>
          <button class="btn btn-stop" ${isOff ? "disabled" : ""} onclick="sendPowerAction('${server.id}','stop')">■ Stop</button>
        </div>
      </div>
    `;
}

async function renderServerList(node) {
    const view = document.getElementById("view");
    view.innerHTML = `<div class="servers" id="serverList"></div>`;
    const container = document.getElementById("serverList");
    const results = await Promise.all(
        (node.servers || []).map((s) =>
            getServerResources(s.id).then((r) => ({ server: s, resources: r })),
        ),
    );
    container.innerHTML = results
        .map(({ server, resources }) => renderServerCard(server, resources))
        .join("");
}

async function renderCurrentView() {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
    renderBreadcrumb();

    const node = getNode(currentPath);
    if (!node) {
        currentPath = [];
        return renderCurrentView();
    }

    const hasServers = node.servers && node.servers.length > 0;
    const hasCategories = node.categories && node.categories.length > 0;

    if (hasCategories && !hasServers) {
        renderCategoryGrid(node);
    } else {
        await renderServerList(node);
        pollTimer = setInterval(() => renderServerList(node), 10000);
    }
}

async function init() {
    document.getElementById("loading").style.display = "block";

    let cfg;

    try {
        cfg = await (await fetch("/api/config")).json();
    } catch (e) {
        document.getElementById("loading").style.display = "none";
        showError(`Cannot reach backend: ${e.message}`);
        return;
    }

    TREE = cfg.tree || [];

    if (!cfg.hasApiKey || !cfg.pteroUrl || TREE.length === 0) {
        document.getElementById("loading").style.display = "none";
        document.getElementById("missing").style.display = "block";
        document.getElementById("missing").innerHTML = `
        // Not configured yet.<br><br>
        Go to <a href="/settings.html">Settings</a> and set your API key,
        Pterodactyl URL, and server tree.
      `;
        return;
    }

    document.getElementById("loading").style.display = "none";

    const pathFromUrl = pathFromHash();
    const node = getNode(pathFromUrl);
    currentPath = node ? pathFromUrl : [];
    await renderCurrentView();
}

document.addEventListener("DOMContentLoaded", init);
