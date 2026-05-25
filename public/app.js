// ─── Auth ─────────────────────────────────────────────
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const errEl = document.getElementById("auth-error");
    errEl.hidden = true;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error;
        errEl.hidden = false;
        return;
      }
      window.location.href = "/dashboard";
    } catch {
      errEl.textContent = "Something went wrong. Please try again.";
      errEl.hidden = false;
    }
  });
}

const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const errEl = document.getElementById("auth-error");
    errEl.hidden = true;

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error;
        errEl.hidden = false;
        return;
      }
      window.location.href = "/dashboard";
    } catch {
      errEl.textContent = "Something went wrong. Please try again.";
      errEl.hidden = false;
    }
  });
}

async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "/";
}

// ─── Dashboard ────────────────────────────────────────
const monitorList = document.getElementById("monitor-list");
const spList = document.getElementById("sp-list");

if (monitorList) {
  loadMonitors();
  loadStatusPages();
}

async function loadMonitors() {
  try {
    const res = await fetch("/api/monitors");
    if (!res.ok) throw new Error();
    const monitors = await res.json();

    const summary = document.getElementById("monitor-summary");
    const upCount = monitors.filter((m) => m.current_status === "up").length;
    if (summary) {
      summary.textContent = monitors.length === 0
        ? "No monitors yet"
        : `${upCount} of ${monitors.length} up`;
    }

    if (monitors.length === 0) {
      monitorList.innerHTML = `
        <div class="empty-state">
          <h3>No monitors yet</h3>
          <p>Add your first monitor to start tracking uptime.</p>
          <button class="btn btn-primary" onclick="showAddMonitor()">Add Monitor</button>
        </div>`;
      return;
    }

    monitorList.innerHTML = monitors
      .map((m) => `
        <a href="/dashboard/monitors/${m.id}" class="monitor-card">
          <div class="status-dot status-${m.current_status}"></div>
          <div class="monitor-info">
            <div class="monitor-name">${esc(m.name)}</div>
            <div class="monitor-url">${esc(m.url)}</div>
          </div>
          <div class="monitor-uptime">${m.uptime_30d}%</div>
          <div class="monitor-response">${m.avg_response_ms ? m.avg_response_ms + "ms" : "—"}</div>
        </a>`)
      .join("");
  } catch {
    monitorList.innerHTML = '<div class="loading">Failed to load monitors.</div>';
  }
}

async function loadStatusPages() {
  if (!spList) return;
  try {
    const res = await fetch("/api/status-pages");
    if (!res.ok) throw new Error();
    const pages = await res.json();

    if (pages.length === 0) {
      spList.innerHTML = `
        <div class="empty-state">
          <h3>No status pages yet</h3>
          <p>Create a public status page to share with your users.</p>
          <button class="btn btn-primary" onclick="showAddStatusPage()">Create Page</button>
        </div>`;
      return;
    }

    spList.innerHTML = pages
      .map((p) => `
        <a href="/dashboard/status-pages/${p.id}" class="sp-card">
          <div class="sp-card-info">
            <h3>${esc(p.name)}</h3>
            <div class="sp-card-url">pings.hsingh.app/s/${esc(p.slug)}</div>
          </div>
          <div class="sp-card-arrow">&rarr;</div>
        </a>`)
      .join("");
  } catch {
    spList.innerHTML = '<div class="loading">Failed to load status pages.</div>';
  }
}

// ─── Add Monitor Modal ────────────────────────────────
function showAddMonitor() {
  document.getElementById("add-monitor-modal").hidden = false;
}
function hideAddMonitor() {
  document.getElementById("add-monitor-modal").hidden = true;
}

const addMonitorForm = document.getElementById("add-monitor-form");
if (addMonitorForm) {
  addMonitorForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("add-monitor-error");
    errEl.hidden = true;

    const body = {
      name: document.getElementById("mon-name").value,
      url: document.getElementById("mon-url").value,
      method: document.getElementById("mon-method").value,
      interval_seconds: parseInt(document.getElementById("mon-interval").value),
    };

    try {
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error;
        errEl.hidden = false;
        return;
      }
      hideAddMonitor();
      addMonitorForm.reset();
      loadMonitors();
    } catch {
      errEl.textContent = "Something went wrong.";
      errEl.hidden = false;
    }
  });
}

// ─── Add Status Page Modal ────────────────────────────
function showAddStatusPage() {
  document.getElementById("add-sp-modal").hidden = false;
}
function hideAddStatusPage() {
  document.getElementById("add-sp-modal").hidden = true;
}

const addSpForm = document.getElementById("add-sp-form");
if (addSpForm) {
  // Auto-generate slug from name
  const nameInput = document.getElementById("sp-name");
  const slugInput = document.getElementById("sp-slug");
  nameInput.addEventListener("input", () => {
    slugInput.value = nameInput.value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  });

  addSpForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("add-sp-error");
    errEl.hidden = true;

    const body = {
      name: nameInput.value,
      slug: slugInput.value,
      description: document.getElementById("sp-desc").value,
    };

    try {
      const res = await fetch("/api/status-pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error;
        errEl.hidden = false;
        return;
      }
      hideAddStatusPage();
      addSpForm.reset();
      window.location.href = `/dashboard/status-pages/${data.id}`;
    } catch {
      errEl.textContent = "Something went wrong.";
      errEl.hidden = false;
    }
  });
}

// ─── Monitor Detail Page ──────────────────────────────
const detailEl = document.getElementById("monitor-detail");
if (detailEl) {
  const monitorId = window.location.pathname.split("/").pop();
  loadMonitorDetail(monitorId);
}

async function loadMonitorDetail(id) {
  try {
    const res = await fetch(`/api/monitors/${id}`);
    if (!res.ok) throw new Error();
    const m = await res.json();

    const barsHtml = m.bars
      .map((b) => {
        const cls = b.total === 0 ? "bar-none" : b.uptime >= 99 ? "bar-up" : b.uptime >= 90 ? "bar-warn" : "bar-down";
        const title = b.total === 0 ? `${b.date}: No data` : `${b.date}: ${b.uptime}% uptime`;
        return `<div class="uptime-bar ${cls}" title="${title}"></div>`;
      })
      .join("");

    const pingsHtml = m.recent_pings
      .map((p) => {
        const time = new Date(p.created_at * 1000).toLocaleString();
        const cls = p.status === "up" ? "status-up-text" : "status-down-text";
        return `<tr>
          <td class="${cls}">${p.status}</td>
          <td>${p.status_code ?? "—"}</td>
          <td>${p.response_time_ms != null ? p.response_time_ms + "ms" : "—"}</td>
          <td>${p.error || "—"}</td>
          <td>${time}</td>
        </tr>`;
      })
      .join("");

    const incidentsHtml = m.incidents.length === 0
      ? '<p style="color:var(--text-muted);font-size:0.875rem">No incidents recorded.</p>'
      : m.incidents
          .map((inc) => {
            const start = new Date(inc.started_at * 1000).toLocaleString();
            const end = inc.resolved_at ? new Date(inc.resolved_at * 1000).toLocaleString() : "Ongoing";
            const duration = inc.resolved_at
              ? formatDuration(inc.resolved_at - inc.started_at)
              : "Ongoing";
            return `<div class="sp-edit-monitor-item">
              <span>${start}</span>
              <span style="color:var(--text-muted)">${duration}</span>
              <span>${end}</span>
            </div>`;
          })
          .join("");

    detailEl.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="detail-title">
            <div class="status-dot status-${m.current_status}"></div>
            <h1>${esc(m.name)}</h1>
          </div>
          <div class="detail-url">${esc(m.url)}</div>
        </div>
        <div class="detail-actions">
          <button class="btn btn-ghost btn-sm" onclick="toggleMonitor('${m.id}', ${m.is_active ? 0 : 1})">${m.is_active ? "Pause" : "Resume"}</button>
          <button class="btn btn-danger btn-sm" onclick="deleteMonitor('${m.id}')">Delete</button>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Uptime (24h)</div>
          <div class="stat-value accent">${m.stats.day.uptime}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Uptime (7d)</div>
          <div class="stat-value accent">${m.stats.week.uptime}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Uptime (30d)</div>
          <div class="stat-value accent">${m.stats.month.uptime}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Avg Response</div>
          <div class="stat-value">${m.avg_response_ms ? m.avg_response_ms + '<span style="font-size:0.75rem;color:var(--text-muted)">ms</span>' : "—"}</div>
        </div>
      </div>

      <div class="detail-section">
        <h3>90-Day Uptime</h3>
        <div class="uptime-bars">${barsHtml}</div>
        <div class="uptime-bar-labels">
          <span>90 days ago</span>
          <span>Today</span>
        </div>
      </div>

      <div class="detail-section">
        <h3>Recent Checks</h3>
        <table class="pings-table">
          <thead><tr><th>Status</th><th>Code</th><th>Time</th><th>Error</th><th>When</th></tr></thead>
          <tbody>${pingsHtml || '<tr><td colspan="5" style="color:var(--text-muted)">No checks yet. First check will run shortly.</td></tr>'}</tbody>
        </table>
      </div>

      <div class="detail-section">
        <h3>Incidents</h3>
        ${incidentsHtml}
      </div>
    `;
  } catch {
    detailEl.innerHTML = '<div class="loading">Failed to load monitor details.</div>';
  }
}

async function toggleMonitor(id, isActive) {
  await fetch(`/api/monitors/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_active: isActive }),
  });
  loadMonitorDetail(id);
}

async function deleteMonitor(id) {
  if (!confirm("Delete this monitor? This cannot be undone.")) return;
  await fetch(`/api/monitors/${id}`, { method: "DELETE" });
  window.location.href = "/dashboard";
}

// ─── Status Page Editor ───────────────────────────────
const spDetailEl = document.getElementById("sp-detail");
if (spDetailEl) {
  const spId = window.location.pathname.split("/").pop();
  loadStatusPageDetail(spId);
}

async function loadStatusPageDetail(id) {
  try {
    const [pageRes, monitorsRes] = await Promise.all([
      fetch(`/api/status-pages/${id}`),
      fetch("/api/monitors"),
    ]);
    if (!pageRes.ok) throw new Error();
    const page = await pageRes.json();
    const allMonitors = monitorsRes.ok ? await monitorsRes.json() : [];

    const pageMonitorIds = new Set(page.monitors.map((m) => m.id));
    const availableMonitors = allMonitors.filter((m) => !pageMonitorIds.has(m.id));

    const monitorsHtml = page.monitors.length === 0
      ? '<p style="color:var(--text-muted);font-size:0.875rem">No monitors added yet. Add monitors from your list below.</p>'
      : page.monitors
          .map((m) => `
            <div class="sp-edit-monitor-item">
              <div style="display:flex;align-items:center;gap:0.5rem">
                <div class="status-dot status-${m.current_status}"></div>
                <span>${esc(m.display_name || m.name)}</span>
              </div>
              <button class="btn btn-ghost btn-sm" onclick="removeFromStatusPage('${id}', '${m.id}')">Remove</button>
            </div>`)
          .join("");

    const selectHtml = availableMonitors.length === 0
      ? ""
      : `<div class="sp-add-monitor-row">
          <select id="sp-add-monitor-select">
            ${availableMonitors.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join("")}
          </select>
          <button class="btn btn-ghost btn-sm" onclick="addToStatusPage('${id}')">Add</button>
        </div>`;

    spDetailEl.innerHTML = `
      <div class="detail-header">
        <div>
          <h1>${esc(page.name)}</h1>
          <a href="/s/${esc(page.slug)}" class="detail-url" target="_blank">pings.hsingh.app/s/${esc(page.slug)} &rarr;</a>
        </div>
        <div class="detail-actions">
          <button class="btn btn-danger btn-sm" onclick="deleteStatusPage('${id}')">Delete Page</button>
        </div>
      </div>

      <div class="detail-section">
        <h3>Page Settings</h3>
        <form id="sp-edit-form" style="display:flex;flex-direction:column;gap:0.75rem;margin-top:0.5rem">
          <div class="form-group">
            <label>Page Name</label>
            <input type="text" id="sp-edit-name" value="${esc(page.name)}" required>
          </div>
          <div class="form-group">
            <label>Description</label>
            <input type="text" id="sp-edit-desc" value="${esc(page.description || "")}">
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start">Save Changes</button>
        </form>
      </div>

      <div class="detail-section">
        <h3>Monitors on this page</h3>
        ${monitorsHtml}
        ${selectHtml}
      </div>
    `;

    document.getElementById("sp-edit-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await fetch(`/api/status-pages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: document.getElementById("sp-edit-name").value,
          description: document.getElementById("sp-edit-desc").value,
        }),
      });
      loadStatusPageDetail(id);
    });
  } catch {
    spDetailEl.innerHTML = '<div class="loading">Failed to load status page.</div>';
  }
}

async function addToStatusPage(pageId) {
  const select = document.getElementById("sp-add-monitor-select");
  if (!select) return;
  await fetch(`/api/status-pages/${pageId}/monitors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ monitor_id: select.value }),
  });
  loadStatusPageDetail(pageId);
}

async function removeFromStatusPage(pageId, monitorId) {
  await fetch(`/api/status-pages/${pageId}/monitors/${monitorId}`, { method: "DELETE" });
  loadStatusPageDetail(pageId);
}

async function deleteStatusPage(id) {
  if (!confirm("Delete this status page?")) return;
  await fetch(`/api/status-pages/${id}`, { method: "DELETE" });
  window.location.href = "/dashboard";
}

// ─── Helpers ──────────────────────────────────────────
function esc(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  return `${Math.floor(seconds / 86400)}d ${Math.floor((seconds % 86400) / 3600)}h`;
}
