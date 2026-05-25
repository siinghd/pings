import { Database } from "bun:sqlite";
import { randomUUIDv7 } from "bun";

const db = new Database("/home/deploy/pings/pings.db", { create: true });

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");
db.exec("PRAGMA busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS monitors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    method TEXT NOT NULL DEFAULT 'GET',
    interval_seconds INTEGER NOT NULL DEFAULT 300,
    timeout_ms INTEGER NOT NULL DEFAULT 10000,
    expected_status INTEGER DEFAULT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    current_status TEXT NOT NULL DEFAULT 'unknown',
    last_checked_at INTEGER DEFAULT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    monitor_id TEXT NOT NULL,
    status TEXT NOT NULL,
    status_code INTEGER,
    response_time_ms INTEGER,
    error TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_pings_monitor_created ON pings(monitor_id, created_at);

  CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    monitor_id TEXT NOT NULL,
    started_at INTEGER NOT NULL DEFAULT (unixepoch()),
    resolved_at INTEGER DEFAULT NULL,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS status_pages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS status_page_monitors (
    status_page_id TEXT NOT NULL,
    monitor_id TEXT NOT NULL,
    display_name TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (status_page_id, monitor_id),
    FOREIGN KEY (status_page_id) REFERENCES status_pages(id) ON DELETE CASCADE,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
  );
`);

export function genId(): string {
  return randomUUIDv7();
}

// ─── Users ────────────────────────────────────────────
export function createUser(email: string, passwordHash: string): string {
  const id = genId();
  db.run("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)", [id, email, passwordHash]);
  return id;
}

export function getUserByEmail(email: string) {
  return db.query("SELECT * FROM users WHERE email = ?").get(email) as any;
}

export function getUserById(id: string) {
  return db.query("SELECT id, email, plan, created_at FROM users WHERE id = ?").get(id) as any;
}

// ─── Sessions ─────────────────────────────────────────
export function createSession(userId: string): string {
  const id = genId();
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30; // 30 days
  db.run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [id, userId, expiresAt]);
  return id;
}

export function getSession(id: string) {
  const now = Math.floor(Date.now() / 1000);
  return db.query("SELECT * FROM sessions WHERE id = ? AND expires_at > ?").get(id, now) as any;
}

export function deleteSession(id: string) {
  db.run("DELETE FROM sessions WHERE id = ?", [id]);
}

// ─── Monitors ─────────────────────────────────────────
export function createMonitor(userId: string, name: string, url: string, method = "GET", intervalSeconds = 300) {
  const id = genId();
  db.run(
    "INSERT INTO monitors (id, user_id, name, url, method, interval_seconds) VALUES (?, ?, ?, ?, ?, ?)",
    [id, userId, name, url, method, intervalSeconds]
  );
  return id;
}

export function getMonitorsByUser(userId: string) {
  return db.query("SELECT * FROM monitors WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
}

export function getMonitorById(id: string) {
  return db.query("SELECT * FROM monitors WHERE id = ?").get(id) as any;
}

export function updateMonitor(id: string, data: { name?: string; url?: string; method?: string; interval_seconds?: number; is_active?: number }) {
  const fields: string[] = [];
  const values: any[] = [];
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (fields.length === 0) return;
  values.push(id);
  db.run(`UPDATE monitors SET ${fields.join(", ")} WHERE id = ?`, values);
}

export function deleteMonitor(id: string) {
  db.run("DELETE FROM monitors WHERE id = ?", [id]);
}

export function updateMonitorStatus(id: string, status: string) {
  db.run("UPDATE monitors SET current_status = ?, last_checked_at = unixepoch() WHERE id = ?", [status, id]);
}

export function getMonitorsToCheck() {
  return db.query(`
    SELECT * FROM monitors
    WHERE is_active = 1
    AND (last_checked_at IS NULL OR (unixepoch() - last_checked_at) >= interval_seconds)
  `).all() as any[];
}

export function getMonitorCount(userId: string): number {
  const row = db.query("SELECT COUNT(*) as count FROM monitors WHERE user_id = ?").get(userId) as any;
  return row.count;
}

// ─── Pings ────────────────────────────────────────────
export function recordPing(monitorId: string, status: string, statusCode: number | null, responseTimeMs: number | null, error: string | null) {
  db.run(
    "INSERT INTO pings (monitor_id, status, status_code, response_time_ms, error) VALUES (?, ?, ?, ?, ?)",
    [monitorId, status, statusCode, responseTimeMs, error]
  );
}

export function getRecentPings(monitorId: string, limit = 50) {
  return db.query("SELECT * FROM pings WHERE monitor_id = ? ORDER BY created_at DESC LIMIT ?").all(monitorId, limit) as any[];
}

export function getUptimeStats(monitorId: string, days: number) {
  const since = Math.floor(Date.now() / 1000) - days * 86400;
  const total = db.query("SELECT COUNT(*) as count FROM pings WHERE monitor_id = ? AND created_at >= ?").get(monitorId, since) as any;
  const up = db.query("SELECT COUNT(*) as count FROM pings WHERE monitor_id = ? AND created_at >= ? AND status = 'up'").get(monitorId, since) as any;
  if (total.count === 0) return { uptime: 100, total: 0, up: 0 };
  return {
    uptime: Math.round((up.count / total.count) * 10000) / 100,
    total: total.count,
    up: up.count,
  };
}

export function getDailyBars(monitorId: string, days: number) {
  const bars: { date: string; uptime: number; total: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = Math.floor(Date.now() / 1000) - (i + 1) * 86400;
    const dayEnd = dayStart + 86400;
    const total = db.query("SELECT COUNT(*) as count FROM pings WHERE monitor_id = ? AND created_at >= ? AND created_at < ?").get(monitorId, dayStart, dayEnd) as any;
    const up = db.query("SELECT COUNT(*) as count FROM pings WHERE monitor_id = ? AND created_at >= ? AND created_at < ? AND status = 'up'").get(monitorId, dayStart, dayEnd) as any;
    const date = new Date(dayStart * 1000).toISOString().split("T")[0];
    bars.push({
      date,
      uptime: total.count === 0 ? -1 : Math.round((up.count / total.count) * 100),
      total: total.count,
    });
  }
  return bars;
}

export function getAvgResponseTime(monitorId: string, hours: number) {
  const since = Math.floor(Date.now() / 1000) - hours * 3600;
  const row = db.query("SELECT AVG(response_time_ms) as avg FROM pings WHERE monitor_id = ? AND created_at >= ? AND status = 'up'").get(monitorId, since) as any;
  return row.avg ? Math.round(row.avg) : null;
}

// ─── Incidents ────────────────────────────────────────
export function createIncident(monitorId: string): string {
  const id = genId();
  db.run("INSERT INTO incidents (id, monitor_id) VALUES (?, ?)", [id, monitorId]);
  return id;
}

export function getOpenIncident(monitorId: string) {
  return db.query("SELECT * FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL ORDER BY started_at DESC LIMIT 1").get(monitorId) as any;
}

export function resolveIncident(id: string) {
  db.run("UPDATE incidents SET resolved_at = unixepoch() WHERE id = ?", [id]);
}

export function getRecentIncidents(monitorId: string, limit = 10) {
  return db.query("SELECT * FROM incidents WHERE monitor_id = ? ORDER BY started_at DESC LIMIT ?").all(monitorId, limit) as any[];
}

// ─── Status Pages ─────────────────────────────────────
export function createStatusPage(userId: string, slug: string, name: string, description = "") {
  const id = genId();
  db.run("INSERT INTO status_pages (id, user_id, slug, name, description) VALUES (?, ?, ?, ?, ?)", [id, userId, slug, name, description]);
  return id;
}

export function getStatusPagesByUser(userId: string) {
  return db.query("SELECT * FROM status_pages WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
}

export function getStatusPageBySlug(slug: string) {
  return db.query("SELECT * FROM status_pages WHERE slug = ? AND is_public = 1").get(slug) as any;
}

export function getStatusPageById(id: string) {
  return db.query("SELECT * FROM status_pages WHERE id = ?").get(id) as any;
}

export function updateStatusPage(id: string, data: { name?: string; slug?: string; description?: string }) {
  const fields: string[] = [];
  const values: any[] = [];
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (fields.length === 0) return;
  values.push(id);
  db.run(`UPDATE status_pages SET ${fields.join(", ")} WHERE id = ?`, values);
}

export function deleteStatusPage(id: string) {
  db.run("DELETE FROM status_pages WHERE id = ?", [id]);
}

export function addMonitorToStatusPage(statusPageId: string, monitorId: string, displayName?: string) {
  const maxOrder = db.query("SELECT MAX(sort_order) as max FROM status_page_monitors WHERE status_page_id = ?").get(statusPageId) as any;
  const order = (maxOrder?.max ?? -1) + 1;
  db.run(
    "INSERT OR REPLACE INTO status_page_monitors (status_page_id, monitor_id, display_name, sort_order) VALUES (?, ?, ?, ?)",
    [statusPageId, monitorId, displayName || null, order]
  );
}

export function removeMonitorFromStatusPage(statusPageId: string, monitorId: string) {
  db.run("DELETE FROM status_page_monitors WHERE status_page_id = ? AND monitor_id = ?", [statusPageId, monitorId]);
}

export function getStatusPageMonitors(statusPageId: string) {
  return db.query(`
    SELECT m.*, spm.display_name, spm.sort_order
    FROM status_page_monitors spm
    JOIN monitors m ON m.id = spm.monitor_id
    WHERE spm.status_page_id = ?
    ORDER BY spm.sort_order ASC
  `).all(statusPageId) as any[];
}

// ─── Cleanup ──────────────────────────────────────────
export function cleanOldPings(daysToKeep = 90) {
  const cutoff = Math.floor(Date.now() / 1000) - daysToKeep * 86400;
  db.run("DELETE FROM pings WHERE created_at < ?", [cutoff]);
}

export function cleanExpiredSessions() {
  const now = Math.floor(Date.now() / 1000);
  db.run("DELETE FROM sessions WHERE expires_at < ?", [now]);
}

export default db;
