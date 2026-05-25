import {
  getMonitorsToCheck,
  recordPing,
  updateMonitorStatus,
  getOpenIncident,
  createIncident,
  resolveIncident,
  cleanOldPings,
  cleanExpiredSessions,
} from "./db";

async function checkMonitor(monitor: any) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), monitor.timeout_ms || 10000);

  try {
    const start = Date.now();
    const response = await fetch(monitor.url, {
      method: monitor.method || "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Pings/1.0 Uptime Monitor" },
    });
    const responseTime = Date.now() - start;
    clearTimeout(timeout);

    const expectedStatus = monitor.expected_status;
    const isUp = expectedStatus
      ? response.status === expectedStatus
      : response.status >= 200 && response.status < 400;

    const status = isUp ? "up" : "down";
    recordPing(monitor.id, status, response.status, responseTime, null);
    updateMonitorStatus(monitor.id, status);

    // Incident management
    if (status === "down") {
      const openIncident = getOpenIncident(monitor.id);
      if (!openIncident) {
        createIncident(monitor.id);
      }
    } else {
      const openIncident = getOpenIncident(monitor.id);
      if (openIncident) {
        resolveIncident(openIncident.id);
      }
    }
  } catch (err: any) {
    clearTimeout(timeout);
    const errorMsg = err.name === "AbortError" ? "Timeout" : err.message || "Unknown error";
    recordPing(monitor.id, "down", null, null, errorMsg);
    updateMonitorStatus(monitor.id, "down");

    const openIncident = getOpenIncident(monitor.id);
    if (!openIncident) {
      createIncident(monitor.id);
    }
  }
}

let running = false;

async function tick() {
  if (running) return;
  running = true;

  try {
    const monitors = getMonitorsToCheck();
    const promises = monitors.map((m) => checkMonitor(m));
    await Promise.allSettled(promises);
  } catch (err) {
    console.error("[worker] Error in tick:", err);
  } finally {
    running = false;
  }
}

export function startWorker() {
  console.log("[worker] Starting uptime checker...");

  // Check every 15 seconds for monitors that need checking
  setInterval(tick, 15_000);

  // Run immediately on start
  tick();

  // Clean old data every hour
  setInterval(() => {
    cleanOldPings(90);
    cleanExpiredSessions();
  }, 60 * 60 * 1000);
}
