export const navItems = [
  ["overview", "Overview"],
  ["console", "Console"],
  ["files", "Files"],
  ["databases", "Databases"],
  ["schedules", "Schedules"],
  ["users", "Users"],
  ["backups", "Backups"],
  ["network", "Network"],
  ["settings", "Settings"],
] as const;

export const cpuData = [34, 38, 35, 41, 39, 44, 40, 42, 46, 43, 42, 45, 42, 48, 44, 42];
export const networkData = [
  { time: "17:55", in: 104, out: 72 },
  { time: "17:56", in: 112, out: 77 },
  { time: "17:57", in: 98, out: 69 },
  { time: "17:58", in: 118, out: 84 },
  { time: "17:59", in: 124, out: 89 },
  { time: "18:00", in: 121, out: 86 },
  { time: "18:01", in: 127, out: 91 },
  { time: "18:02", in: 124, out: 89 },
];

export const consoleLines = [
  "[12:31:45] Server is starting...",
  "[12:31:46] Loading resources...",
  "[12:31:48] Awaiting startup license...",
  "[12:31:49] Server is now online.",
  "[12:31:52] FiveM server started.",
  "[12:31:52] Player joined: PlayerOne (ID: 1)",
  "[12:31:52] Player joined: PlayerTwo (ID: 2)",
];
