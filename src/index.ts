import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import auth from "./auth";
import api from "./api";
import pages from "./pages";
import { startWorker } from "./worker";

const app = new Hono();

// Static files
app.use("/static/*", serveStatic({ root: "/home/deploy/pings/public/", rewriteRequestPath: (path) => path.replace("/static", "") }));

// Auth routes
app.route("/", auth);

// API routes
app.route("/api", api);

// Page routes
app.route("/", pages);

// Start the uptime checker worker
startWorker();

const PORT = 3075;
console.log(`Pings running on http://localhost:${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
