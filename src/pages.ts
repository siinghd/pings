import { Hono } from "hono";
import { getUser, requireAuth } from "./auth";
import {
  getStatusPageBySlug,
  getStatusPageMonitors,
  getUptimeStats,
  getDailyBars,
  getAvgResponseTime,
  getRecentIncidents,
} from "./db";

const pages = new Hono();

function layout(title: string, body: string, opts: { noNav?: boolean; user?: any; fullWidth?: boolean } = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Pings</title>
  <link rel="stylesheet" href="/static/style.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>&#9679;</text></svg>">
</head>
<body>
  ${opts.noNav ? "" : `
  <nav class="nav">
    <div class="nav-inner${opts.fullWidth ? " nav-full" : ""}">
      <a href="/" class="nav-logo">
        <span class="logo-dot"></span> Pings
      </a>
      <div class="nav-links">
        ${opts.user ? `
          <a href="/dashboard">Dashboard</a>
          <button onclick="logout()" class="btn btn-sm btn-ghost">Log out</button>
        ` : `
          <a href="/login">Log in</a>
          <a href="/signup" class="btn btn-sm btn-primary">Get Started</a>
        `}
      </div>
    </div>
  </nav>
  `}
  ${body}
  <script src="/static/app.js"></script>
</body>
</html>`;
}

// ─── Landing Page ─────────────────────────────────────
pages.get("/", async (c) => {
  const user = await getUser(c);
  if (user) return c.redirect("/dashboard");

  return c.html(layout("Uptime Monitoring", `
    <section class="hero">
      <div class="container">
        <div class="hero-badge">Simple uptime monitoring</div>
        <h1>Know when your<br>stuff goes <span class="text-accent">down.</span></h1>
        <p class="hero-sub">Monitor your websites, APIs, and services. Get beautiful public status pages. Dead simple. Starts free.</p>
        <div class="hero-actions">
          <a href="/signup" class="btn btn-primary btn-lg">Start Monitoring — Free</a>
          <a href="#how" class="btn btn-ghost btn-lg">How it works</a>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-num">15s</span>
            <span class="hero-stat-label">Check interval</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-num">90d</span>
            <span class="hero-stat-label">History retained</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-num">$0</span>
            <span class="hero-stat-label">To get started</span>
          </div>
        </div>
      </div>
    </section>

    <section class="demo-section">
      <div class="container">
        <div class="demo-card">
          <div class="demo-header">
            <div class="demo-dot demo-dot-up"></div>
            <span>api.example.com</span>
            <span class="demo-uptime">99.98% uptime</span>
          </div>
          <div class="demo-bars">
            ${Array.from({ length: 90 }, (_, i) => {
              const up = Math.random() > 0.03;
              return `<div class="demo-bar ${up ? "bar-up" : "bar-down"}" title="Day ${90 - i}"></div>`;
            }).join("")}
          </div>
          <div class="demo-bar-labels">
            <span>90 days ago</span>
            <span>Today</span>
          </div>
        </div>
      </div>
    </section>

    <section id="how" class="features-section">
      <div class="container">
        <h2>How it works</h2>
        <div class="features-grid">
          <div class="feature-card">
            <div class="feature-num">1</div>
            <h3>Add your endpoints</h3>
            <p>Enter the URLs you want to monitor. We'll start pinging them immediately.</p>
          </div>
          <div class="feature-card">
            <div class="feature-num">2</div>
            <h3>We check constantly</h3>
            <p>Every 60 seconds, we verify your services are responding correctly.</p>
          </div>
          <div class="feature-card">
            <div class="feature-num">3</div>
            <h3>See your uptime</h3>
            <p>Beautiful 90-day history bars show exactly when things went wrong.</p>
          </div>
          <div class="feature-card">
            <div class="feature-num">4</div>
            <h3>Share status pages</h3>
            <p>Create public status pages your users can check. Build trust with transparency.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="pricing-section" id="pricing">
      <div class="container">
        <h2>Simple pricing</h2>
        <p class="pricing-sub">Start free. Upgrade when you need more.</p>
        <div class="pricing-grid">
          <div class="pricing-card">
            <div class="pricing-name">Free</div>
            <div class="pricing-price">$0<span>/mo</span></div>
            <ul class="pricing-features">
              <li>5 monitors</li>
              <li>5-minute check interval</li>
              <li>1 status page</li>
              <li>90-day history</li>
            </ul>
            <a href="/signup" class="btn btn-ghost btn-block">Get started</a>
          </div>
          <div class="pricing-card pricing-card-featured">
            <div class="pricing-badge">Most Popular</div>
            <div class="pricing-name">Pro</div>
            <div class="pricing-price">$5<span>/mo</span></div>
            <ul class="pricing-features">
              <li>25 monitors</li>
              <li>1-minute check interval</li>
              <li>5 status pages</li>
              <li>90-day history</li>
              <li>Email alerts</li>
            </ul>
            <a href="/signup" class="btn btn-primary btn-block">Start free trial</a>
          </div>
          <div class="pricing-card">
            <div class="pricing-name">Team</div>
            <div class="pricing-price">$15<span>/mo</span></div>
            <ul class="pricing-features">
              <li>100 monitors</li>
              <li>30-second check interval</li>
              <li>Unlimited status pages</li>
              <li>90-day history</li>
              <li>Slack & webhook alerts</li>
              <li>API access</li>
            </ul>
            <a href="/signup" class="btn btn-ghost btn-block">Contact us</a>
          </div>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="container">
        <div class="footer-inner">
          <span class="nav-logo"><span class="logo-dot"></span> Pings</span>
          <span class="footer-text">Simple uptime monitoring.</span>
        </div>
      </div>
    </footer>
  `, { user: null }));
});

// ─── Auth Pages ───────────────────────────────────────
pages.get("/login", async (c) => {
  const user = await getUser(c);
  if (user) return c.redirect("/dashboard");

  return c.html(layout("Log In", `
    <div class="auth-page">
      <div class="auth-card">
        <h1>Welcome back</h1>
        <p class="auth-sub">Log in to your Pings account</p>
        <form id="login-form" class="auth-form">
          <div class="form-group">
            <label for="email">Email</label>
            <input type="email" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <input type="password" id="password" name="password" placeholder="Your password" required autocomplete="current-password">
          </div>
          <div id="auth-error" class="auth-error" hidden></div>
          <button type="submit" class="btn btn-primary btn-block">Log in</button>
        </form>
        <p class="auth-footer">Don't have an account? <a href="/signup">Sign up</a></p>
      </div>
    </div>
  `));
});

pages.get("/signup", async (c) => {
  const user = await getUser(c);
  if (user) return c.redirect("/dashboard");

  return c.html(layout("Sign Up", `
    <div class="auth-page">
      <div class="auth-card">
        <h1>Create your account</h1>
        <p class="auth-sub">Start monitoring in seconds</p>
        <form id="signup-form" class="auth-form">
          <div class="form-group">
            <label for="email">Email</label>
            <input type="email" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <input type="password" id="password" name="password" placeholder="Min 8 characters" required minlength="8" autocomplete="new-password">
          </div>
          <div id="auth-error" class="auth-error" hidden></div>
          <button type="submit" class="btn btn-primary btn-block">Create account</button>
        </form>
        <p class="auth-footer">Already have an account? <a href="/login">Log in</a></p>
      </div>
    </div>
  `));
});

// ─── Dashboard ────────────────────────────────────────
pages.get("/dashboard", requireAuth, async (c) => {
  const user = c.get("user") as any;

  return c.html(layout("Dashboard", `
    <div class="dashboard">
      <div class="dash-container">
        <div class="dash-header">
          <div>
            <h1>Monitors</h1>
            <p class="text-muted" id="monitor-summary"></p>
          </div>
          <button class="btn btn-primary" onclick="showAddMonitor()">Add Monitor</button>
        </div>

        <!-- Add Monitor Modal -->
        <div id="add-monitor-modal" class="modal" hidden>
          <div class="modal-backdrop" onclick="hideAddMonitor()"></div>
          <div class="modal-content">
            <h2>Add Monitor</h2>
            <form id="add-monitor-form">
              <div class="form-group">
                <label for="mon-name">Name</label>
                <input type="text" id="mon-name" placeholder="My Website" required>
              </div>
              <div class="form-group">
                <label for="mon-url">URL</label>
                <input type="url" id="mon-url" placeholder="https://example.com" required>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="mon-method">Method</label>
                  <select id="mon-method">
                    <option value="GET">GET</option>
                    <option value="HEAD">HEAD</option>
                    <option value="POST">POST</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="mon-interval">Check every</label>
                  <select id="mon-interval">
                    <option value="60">1 minute</option>
                    <option value="300" selected>5 minutes</option>
                    <option value="600">10 minutes</option>
                    <option value="1800">30 minutes</option>
                  </select>
                </div>
              </div>
              <div id="add-monitor-error" class="auth-error" hidden></div>
              <div class="modal-actions">
                <button type="button" class="btn btn-ghost" onclick="hideAddMonitor()">Cancel</button>
                <button type="submit" class="btn btn-primary">Add Monitor</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Monitor List -->
        <div id="monitor-list" class="monitor-list">
          <div class="loading">Loading monitors...</div>
        </div>

        <!-- Status Pages Section -->
        <div class="dash-header" style="margin-top:3rem">
          <div>
            <h2>Status Pages</h2>
            <p class="text-muted">Public pages showing your service status</p>
          </div>
          <button class="btn btn-primary" onclick="showAddStatusPage()">Create Page</button>
        </div>

        <!-- Add Status Page Modal -->
        <div id="add-sp-modal" class="modal" hidden>
          <div class="modal-backdrop" onclick="hideAddStatusPage()"></div>
          <div class="modal-content">
            <h2>Create Status Page</h2>
            <form id="add-sp-form">
              <div class="form-group">
                <label for="sp-name">Page Name</label>
                <input type="text" id="sp-name" placeholder="My Service Status" required>
              </div>
              <div class="form-group">
                <label for="sp-slug">URL Slug</label>
                <div class="input-prefix-wrap">
                  <span class="input-prefix">pings.hsingh.app/s/</span>
                  <input type="text" id="sp-slug" placeholder="my-service" pattern="[a-z0-9-]+" required>
                </div>
              </div>
              <div class="form-group">
                <label for="sp-desc">Description <span class="text-muted">(optional)</span></label>
                <input type="text" id="sp-desc" placeholder="Current status of our services">
              </div>
              <div id="add-sp-error" class="auth-error" hidden></div>
              <div class="modal-actions">
                <button type="button" class="btn btn-ghost" onclick="hideAddStatusPage()">Cancel</button>
                <button type="submit" class="btn btn-primary">Create Page</button>
              </div>
            </form>
          </div>
        </div>

        <div id="sp-list" class="sp-list">
          <div class="loading">Loading status pages...</div>
        </div>
      </div>
    </div>
  `, { user }));
});

// ─── Monitor Detail ───────────────────────────────────
pages.get("/dashboard/monitors/:id", requireAuth, async (c) => {
  const user = c.get("user") as any;

  return c.html(layout("Monitor Detail", `
    <div class="dashboard">
      <div class="dash-container">
        <a href="/dashboard" class="back-link">&larr; Back to dashboard</a>
        <div id="monitor-detail">
          <div class="loading">Loading monitor...</div>
        </div>
      </div>
    </div>
  `, { user }));
});

// ─── Status Page Editor ───────────────────────────────
pages.get("/dashboard/status-pages/:id", requireAuth, async (c) => {
  const user = c.get("user") as any;

  return c.html(layout("Edit Status Page", `
    <div class="dashboard">
      <div class="dash-container">
        <a href="/dashboard" class="back-link">&larr; Back to dashboard</a>
        <div id="sp-detail">
          <div class="loading">Loading status page...</div>
        </div>
      </div>
    </div>
  `, { user }));
});

// ─── Public Status Page ───────────────────────────────
pages.get("/s/:slug", async (c) => {
  const slug = c.req.param("slug");
  const page = getStatusPageBySlug(slug);

  if (!page) {
    return c.html(layout("Not Found", `
      <div class="status-page">
        <div class="container">
          <h1>Status page not found</h1>
          <p class="text-muted">This status page doesn't exist or is not public.</p>
          <a href="/" class="btn btn-ghost" style="margin-top:1rem">Go to Pings</a>
        </div>
      </div>
    `, { noNav: true }), 404);
  }

  const monitors = getStatusPageMonitors(page.id);
  const allUp = monitors.every((m: any) => m.current_status === "up");
  const anyDown = monitors.some((m: any) => m.current_status === "down");
  const overallStatus = monitors.length === 0 ? "unknown" : anyDown ? "down" : allUp ? "up" : "degraded";
  const statusLabels: Record<string, string> = { up: "All Systems Operational", down: "Major Outage", degraded: "Partial Outage", unknown: "No monitors" };

  let monitorsHtml = "";
  for (const m of monitors) {
    const displayName = m.display_name || m.name;
    const bars = getDailyBars(m.id, 90);
    const stats = getUptimeStats(m.id, 90);
    const avgResp = getAvgResponseTime(m.id, 24);

    monitorsHtml += `
      <div class="sp-monitor">
        <div class="sp-monitor-header">
          <div class="sp-monitor-info">
            <div class="status-dot status-${m.current_status}"></div>
            <span class="sp-monitor-name">${esc(displayName)}</span>
          </div>
          <div class="sp-monitor-stats">
            ${avgResp ? `<span class="sp-stat">${avgResp}ms</span>` : ""}
            <span class="sp-stat">${stats.uptime}% uptime</span>
          </div>
        </div>
        <div class="uptime-bars">
          ${bars.map((b: any) => `<div class="uptime-bar ${b.total === 0 ? "bar-none" : b.uptime >= 99 ? "bar-up" : b.uptime >= 90 ? "bar-warn" : "bar-down"}" title="${b.date}: ${b.total === 0 ? "No data" : b.uptime + "% uptime"}"></div>`).join("")}
        </div>
        <div class="uptime-bar-labels">
          <span>90 days ago</span>
          <span>Today</span>
        </div>
      </div>
    `;
  }

  return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(page.name)} — Status</title>
  <link rel="stylesheet" href="/static/style.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>&#9679;</text></svg>">
  <meta http-equiv="refresh" content="60">
</head>
<body>
  <div class="status-page">
    <div class="sp-container">
      <div class="sp-header">
        <h1>${esc(page.name)}</h1>
        ${page.description ? `<p class="sp-desc">${esc(page.description)}</p>` : ""}
      </div>

      <div class="sp-overall sp-overall-${overallStatus}">
        <div class="status-dot status-${overallStatus}"></div>
        <span>${statusLabels[overallStatus]}</span>
      </div>

      <div class="sp-monitors">
        ${monitorsHtml || '<p class="text-muted" style="text-align:center;padding:2rem">No monitors added to this status page yet.</p>'}
      </div>

      <div class="sp-footer">
        <a href="/" class="sp-powered">Powered by <strong>Pings</strong></a>
      </div>
    </div>
  </div>
</body>
</html>`);
});

function esc(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default pages;
