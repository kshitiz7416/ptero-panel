export type ServerSummary = {
  identifier: string; name: string; node: string;
  status: "running" | "offline" | "starting" | "stopping" | string;
  ip: string; players: number | null; playerLimit: number | null;
  cpu: number; memory: number; memoryLimit: number; disk: number; diskLimit: number; uptime: string;
};
export async function getServerSummary(_identifier: string): Promise<ServerSummary> {
  const response = await fetch("/api/servers/summary", { credentials: "include", cache: "no-store" });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Server summary failed (${response.status})`);
  return response.json();
}
export async function sendPowerAction(_identifier: string, action: "start" | "restart" | "stop"): Promise<void> {
  const response = await fetch("/api/servers/power", {
    method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ signal: action })
  });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Power action failed (${response.status})`);
}
