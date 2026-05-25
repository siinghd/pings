import { Hono } from "hono";
import { requireAuth, getUser } from "./auth";
import {
  createMonitor,
  getMonitorsByUser,
  getMonitorById,
  updateMonitor,
  deleteMonitor,
  getMonitorCount,
  getRecentPings,
  getUptimeStats,
  getDailyBars,
  getAvgResponseTime,
  getRecentIncidents,
  createStatusPage,
  getStatusPagesByUser,
  getStatusPageById,
  getStatusPageBySlug,
  updateStatusPage,
  deleteStatusPage,
  addMonitorToStatusPage,
  removeMonitorFromStatusPage,
  getStatusPageMonitors,
} from "./db";

const api = new Hono();

// All API routes require auth
api.use("/*", requireAuth);

const PLAN_LIMITS: Record<string, number> = {
  free: 5,
  pro: 25,
  team: 100,
};

// ─── Monitors ─────────────────────────────────────────
api.get("/monitors", async (c) => {
  const user = c.get("user") as any;
  const monitors = getMonitorsByUser(user.id);

  // Attach quick stats to each monitor
  const enriched = monitors.map((m: any) => {
    const stats = getUptimeStats(m.id, 30);
    const avgResponse = getAvgResponseTime(m.id, 24);
    return { ...m, uptime_30d: stats.uptime, avg_response_ms: avgResponse };
  });

  return c.json(enriched);
});

api.post("/monitors", async (c) => {
  const user = c.get("user") as any;
  const { name, url, method, interval_seconds } = await c.req.json();

  if (!name || !url) {
    return c.json({ error: "Name and URL are required" }, 400);
  }

  try {
    new URL(url);
  } catch {
    return c.json({ error: "Invalid URL" }, 400);
  }

  const count = getMonitorCount(user.id);
  const limit = PLAN_LIMITS[user.plan] || 5;
  if (count >= limit) {
    return c.json({ error: `Monitor limit reached (${limit}). Upgrade your plan for more.` }, 403);
  }

  const interval = Math.max(interval_seconds || 300, user.plan === "free" ? 300 : 60);
  const id = createMonitor(user.id, name, url, method || "GET", interval);

  return c.json({ id }, 201);
});

api.get("/monitors/:id", async (c) => {
  const user = c.get("user") as any;
  const monitor = getMonitorById(c.req.param("id"));
  if (!monitor || monitor.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  const stats30 = getUptimeStats(monitor.id, 30);
  const stats7 = getUptimeStats(monitor.id, 7);
  const stats1 = getUptimeStats(monitor.id, 1);
  const avgResponse = getAvgResponseTime(monitor.id, 24);
  const bars = getDailyBars(monitor.id, 90);
  const recentPings = getRecentPings(monitor.id, 20);
  const incidents = getRecentIncidents(monitor.id, 10);

  return c.json({
    ...monitor,
    stats: { day: stats1, week: stats7, month: stats30 },
    avg_response_ms: avgResponse,
    bars,
    recent_pings: recentPings,
    incidents,
  });
});

api.put("/monitors/:id", async (c) => {
  const user = c.get("user") as any;
  const monitor = getMonitorById(c.req.param("id"));
  if (!monitor || monitor.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  const body = await c.req.json();
  updateMonitor(monitor.id, {
    name: body.name,
    url: body.url,
    method: body.method,
    interval_seconds: body.interval_seconds ? Math.max(body.interval_seconds, user.plan === "free" ? 300 : 60) : undefined,
    is_active: body.is_active,
  });

  return c.json({ ok: true });
});

api.delete("/monitors/:id", async (c) => {
  const user = c.get("user") as any;
  const monitor = getMonitorById(c.req.param("id"));
  if (!monitor || monitor.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  deleteMonitor(monitor.id);
  return c.json({ ok: true });
});

// ─── Status Pages ─────────────────────────────────────
api.get("/status-pages", async (c) => {
  const user = c.get("user") as any;
  const pages = getStatusPagesByUser(user.id);
  return c.json(pages);
});

api.post("/status-pages", async (c) => {
  const user = c.get("user") as any;
  const { slug, name, description } = await c.req.json();

  if (!slug || !name) {
    return c.json({ error: "Slug and name are required" }, 400);
  }

  if (!/^[a-z0-9-]+$/.test(slug)) {
    return c.json({ error: "Slug must contain only lowercase letters, numbers, and hyphens" }, 400);
  }

  const existing = getStatusPageBySlug(slug);
  if (existing) {
    return c.json({ error: "This slug is already taken" }, 409);
  }

  const id = createStatusPage(user.id, slug, name, description || "");
  return c.json({ id }, 201);
});

api.get("/status-pages/:id", async (c) => {
  const user = c.get("user") as any;
  const page = getStatusPageById(c.req.param("id"));
  if (!page || page.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  const monitors = getStatusPageMonitors(page.id);
  return c.json({ ...page, monitors });
});

api.put("/status-pages/:id", async (c) => {
  const user = c.get("user") as any;
  const page = getStatusPageById(c.req.param("id"));
  if (!page || page.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  const body = await c.req.json();
  updateStatusPage(page.id, { name: body.name, slug: body.slug, description: body.description });
  return c.json({ ok: true });
});

api.delete("/status-pages/:id", async (c) => {
  const user = c.get("user") as any;
  const page = getStatusPageById(c.req.param("id"));
  if (!page || page.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  deleteStatusPage(page.id);
  return c.json({ ok: true });
});

api.post("/status-pages/:id/monitors", async (c) => {
  const user = c.get("user") as any;
  const page = getStatusPageById(c.req.param("id"));
  if (!page || page.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  const { monitor_id, display_name } = await c.req.json();
  const monitor = getMonitorById(monitor_id);
  if (!monitor || monitor.user_id !== user.id) {
    return c.json({ error: "Monitor not found" }, 404);
  }

  addMonitorToStatusPage(page.id, monitor.id, display_name);
  return c.json({ ok: true });
});

api.delete("/status-pages/:id/monitors/:monitorId", async (c) => {
  const user = c.get("user") as any;
  const page = getStatusPageById(c.req.param("id"));
  if (!page || page.user_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  removeMonitorFromStatusPage(page.id, c.req.param("monitorId"));
  return c.json({ ok: true });
});

export default api;
