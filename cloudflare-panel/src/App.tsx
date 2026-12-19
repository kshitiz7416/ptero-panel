import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  CircleHelp,
  Command,
  Database,
  FileText,
  Folder,
  Gauge,
  HardDrive,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  Network,
  Play,
  RotateCcw,
  Settings,
  Square,
  Terminal,
  UserRound,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getServerSummary, sendPowerAction, type ServerSummary } from "./api/pterodactyl";
import { cpuData, navItems, networkData } from "./data";

type PageKey = (typeof navItems)[number][0];
let activeConsoleSocket: WebSocket | null = null;

const iconMap: Record<PageKey, React.ReactNode> = {
  overview: <LayoutDashboard size={15} />,
  console: <Terminal size={15} />,
  files: <Folder size={15} />,
  databases: <Database size={15} />,
  schedules: <Activity size={15} />,
  users: <Users size={15} />,
  backups: <Archive size={15} />,
  network: <Network size={15} />,
  settings: <Settings size={15} />,
};

function Sparkline({ values }: { values: number[] }) {
  const points = values
    .map((value, index) => `${(index / (values.length - 1)) * 100},${62 - value * 0.75}`)
    .join(" ");

  return (
    <svg className="sparkline" viewBox="0 0 100 70" preserveAspectRatio="none">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(139,92,246,.32)" />
          <stop offset="100%" stopColor="rgba(139,92,246,0)" />
        </linearGradient>
      </defs>
      <polygon points={`0,70 ${points} 100,70`} fill="url(#spark-fill)" />
      <polyline points={points} fill="none" stroke="#8b5cf6" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StatCard({
  label,
  value,
  suffix,
  children,
}: {
  label: string;
  value: string;
  suffix?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="stat-card">
      <div className="stat-copy">
        <span className="eyebrow">{label}</span>
        <strong>{value}</strong>
        {suffix && <small>{suffix}</small>}
      </div>
      {children}
    </div>
  );
}

function ConsolePanel() {
  const [command, setCommand] = useState("");
  const [lines, setLines] = useState<string[]>(["Connecting to WILDMC console..."]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let alive = true;
    async function connect() {
      try {
        const response = await fetch("/api/console-ticket", { credentials: "include" });
        if (!response.ok) throw new Error("Console ticket request failed (" + response.status + ")");
        const ticket = await response.json();
        if (!ticket.socket || !ticket.token) throw new Error("TitanNode did not return a console connection ticket.");
        socket = new WebSocket(ticket.socket);
        activeConsoleSocket = socket;
        socket.onopen = () => socket?.send(JSON.stringify({ event: "auth", args: [ticket.token] }));
        socket.onmessage = event => {
          try {
            const message = JSON.parse(String(event.data));
            if (message.event === "auth success") { setConnected(true); setLines(v => [...v, "Console authenticated."]); }
            else if (message.event === "auth failed") { setConnected(false); setLines(v => [...v, "Console authentication failed."]); }
            else if (message.event === "console output") setLines(v => [...v, ...(message.args || []).map(String)].slice(-250));
            else if (message.event === "status") setLines(v => [...v, "Server status: " + JSON.stringify(message.args || [])].slice(-250));
          } catch { setLines(v => [...v, "Received an unreadable console message."]); }
        };
        socket.onerror = () => setLines(v => [...v, "Console transport error."]);
        socket.onclose = () => { if (alive) { setConnected(false); setLines(v => [...v, "Console disconnected."]); } };
      } catch (error) {
        setLines(v => [...v, error instanceof Error ? error.message : "Console connection failed."]);
      }
    }
    connect();
    return () => { alive = false; if (activeConsoleSocket === socket) activeConsoleSocket = null; socket?.close(); };
  }, []);

  function runCommand() {
    const value = command.trim();
    if (!value || !connected) return;
    // Reuse the active console socket through the component-scoped reference.
    activeConsoleSocket?.send(JSON.stringify({ event: "send command", args: [value] }));
    setLines(v => [...v, "> " + value].slice(-250));
    setCommand("");
  }

  return (
    <section className="panel console-panel">
      <div className="panel-heading">
        <div><span className="eyebrow">Console</span><h2>Live server terminal</h2></div>
        <span className="eyebrow">{connected ? "CONNECTED" : "CONNECTING"}</span>
      </div>
      <div className="terminal">
        <div className="terminal-lines">{lines.map((line, i) => <div className="terminal-line" key={i}>{line}</div>)}</div>
        <div className="command-row">
          <Command size={14} />
          <input value={command} onChange={event => setCommand(event.target.value)} onKeyDown={event => event.key === "Enter" && runCommand()} placeholder={connected ? "Type a server command..." : "Waiting for console..."} disabled={!connected}/>
          <button onClick={runCommand} className="send-button" disabled={!connected}><ChevronDown size={16}/></button>
        </div>
      </div>
    </section>
  );
}
function Overview({ server, onAction }: { server: ServerSummary; onAction: (action: "start" | "restart" | "stop") => void }) {
  const networkChart = useMemo(() => networkData, []);

  return (
    <>
      <div className="stats-grid">
        <StatCard label="Players" value={server.players == null ? "—" : `${server.players}`} suffix={server.playerLimit == null ? "player count unavailable" : `/ ${server.playerLimit}`} />
        <StatCard label="CPU Usage" value={`${server.cpu}%`}>
          <div className="mini-chart"><Sparkline values={cpuData} /></div>
        </StatCard>
        <StatCard label="Memory" value={`${server.memory.toFixed(1)} GB`} suffix={`/ ${server.memoryLimit} GB`} />
        <StatCard label="Disk Usage" value={`${server.disk} GB`} suffix={`/ ${server.diskLimit} GB`} />
      </div>

      <div className="overview-grid">
        <ConsolePanel />

        <section className="panel uptime-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Uptime</span>
              <h2>{server.uptime}</h2>
            </div>
            <div className="uptime-badge">100% <span>this week</span></div>
          </div>

          <div className="bars">
            {[20, 27, 24, 36, 30, 46, 40, 58, 54, 65, 62, 72, 67, 83, 79, 92].map((height, i) => (
              <div className="bar" style={{ height: `${height}%` }} key={i} />
            ))}
          </div>
        </section>

        <section className="panel network-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Network</span>
              <h2>Traffic</h2>
            </div>
            <Activity size={16} className="muted-icon" />
          </div>
          <div className="network-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={networkChart}>
                <defs>
                  <linearGradient id="netIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" hide />
                <YAxis hide domain={[0, 150]} />
                <Tooltip
                  contentStyle={{ background: "#0c1020", border: "1px solid #242b49", borderRadius: 8, fontSize: 11 }}
                  labelStyle={{ color: "#9aa3bd" }}
                />
                <Area type="monotone" dataKey="in" stroke="#8b5cf6" fill="url(#netIn)" strokeWidth={2} />
                <Area type="monotone" dataKey="out" stroke="#64748b" fill="none" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="network-values">
            <span><i className="dot purple" /> <ArrowDown size={12} /> 124.6 Mbps</span>
            <span><i className="dot gray" /> <ArrowUp size={12} /> 89.3 Mbps</span>
          </div>
        </section>
      </div>
    </>
  );
}

function Placeholder({ page }: { page: PageKey }) {
  const titles: Record<PageKey, string> = {
    overview: "Overview",
    console: "Console",
    files: "Files",
    databases: "Databases",
    schedules: "Schedules",
    users: "Users",
    backups: "Backups",
    network: "Network",
    settings: "Settings",
  };

  return (
    <div className="placeholder-page">
      <div className="placeholder-icon">{iconMap[page]}</div>
      <span className="eyebrow">Server workspace</span>
      <h1>{titles[page]}</h1>
      <p>This section is ready for its own custom layout. The Overview is the screenshot-inspired design.</p>
      <div className="placeholder-card">
        <Zap size={18} />
        <div>
          <strong>Frontend scaffold ready</strong>
          <span>Wire this page to the Pterodactyl Client API without changing the shell.</span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [server, setServer] = useState<ServerSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    getServerSummary("gs-ffm-01").then(setServer).catch((error) => setNotice(error.message));
  }, []);

  async function handleAction(action: "start" | "restart" | "stop") {
    if (!server || busy) return;
    setBusy(true);
    setNotice(`${action[0].toUpperCase()}${action.slice(1)} request sent...`);
    try {
      await sendPowerAction(server.identifier, action);
      setServer((current) => current ? { ...current, status: action === "stop" ? "offline" : action === "start" ? "running" : current.status } : current);
      setNotice(`${action[0].toUpperCase()}${action.slice(1)} completed.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Power action failed.");
    } finally {
      setBusy(false);
      window.setTimeout(() => setNotice(""), 2200);
    }
  }

  if (!server) {
    return <div className="loading-screen"><div className="loader" /><span>{notice || "Loading WILDMC server..."}</span></div>;
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Gauge size={17} /></div>
          <div>
            <strong>NOVA</strong>
            <span>SERVER PANEL</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={17} /></button>
        </div>

        <div className="server-switcher">
          <div className="server-avatar"><HardDrive size={16} /></div>
          <div className="server-switch-copy">
            <strong>{server.name}</strong>
            <span><i className="status-dot" /> {server.status === "running" ? "Online" : "Offline"}</span>
          </div>
          <ChevronDown size={14} className="muted-icon" />
        </div>

        <nav>
          <span className="nav-label">Server</span>
          {navItems.map(([key, label]) => (
            <button
              key={key}
              className={`nav-item ${activePage === key ? "active" : ""}`}
              onClick={() => { setActivePage(key); setMobileOpen(false); }}
            >
              {iconMap[key]}
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="help-link"><CircleHelp size={15} /> Help & Support</button>
          <div className="account">
            <div className="account-avatar">A</div>
            <div><strong>Admin</strong><span>admin@example.com</span></div>
            <MoreHorizontal size={15} className="muted-icon" />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={18} /></button>
          <div className="breadcrumbs"><span>Servers</span><b>/</b><strong>{server.name}</strong></div>
          <div className="top-actions">
            <button className="icon-button"><CircleHelp size={16} /></button>
            <div className="avatar">A</div>
          </div>
        </header>

        <div className="content">
          <section className="server-header">
            <div className="server-title">
              <div className="large-server-icon"><HardDrive size={21} /></div>
              <div>
                <div className="title-row">
                  <h1>{server.name}</h1>
                  <span className="online-pill"><i className="status-dot" /> {server.status === "running" ? "Online" : "Offline"}</span>
                </div>
                <p>{server.node} <span>•</span> {server.ip}</p>
              </div>
            </div>

            <div className="power-actions">
              <button className="power start" disabled={busy} onClick={() => handleAction("start")}><Play size={13} fill="currentColor" /> Start</button>
              <button className="power" disabled={busy} onClick={() => handleAction("restart")}><RotateCcw size={13} /> Restart</button>
              <button className="power stop" disabled={busy} onClick={() => handleAction("stop")}><Square size={11} fill="currentColor" /> Stop</button>
            </div>
          </section>

          {notice && <div className="toast">{notice}</div>}

          {activePage === "overview" ? (
            <Overview server={server} onAction={handleAction} />
          ) : (
            <Placeholder page={activePage} />
          )}
        </div>
      </main>
    </div>
  );
}
