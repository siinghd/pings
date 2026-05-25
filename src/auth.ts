import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { createUser, getUserByEmail, getUserById, createSession, getSession, deleteSession, type } from "./db";

const auth = new Hono();

// ─── Middleware ────────────────────────────────────────
export async function getUser(c: any) {
  const sessionId = getCookie(c, "session");
  if (!sessionId) return null;
  const session = getSession(sessionId);
  if (!session) return null;
  return getUserById(session.user_id);
}

export async function requireAuth(c: any, next: any) {
  const user = await getUser(c);
  if (!user) return c.redirect("/login");
  c.set("user", user);
  return next();
}

// ─── Routes ───────────────────────────────────────────
auth.post("/api/auth/signup", async (c) => {
  const { email, password } = await c.req.json();

  if (!email || !password) {
    return c.json({ error: "Email and password are required" }, 400);
  }

  if (password.length < 8) {
    return c.json({ error: "Password must be at least 8 characters" }, 400);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return c.json({ error: "Invalid email address" }, 400);
  }

  const existing = getUserByEmail(email.toLowerCase().trim());
  if (existing) {
    return c.json({ error: "An account with this email already exists" }, 409);
  }

  const passwordHash = await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });
  const userId = createUser(email.toLowerCase().trim(), passwordHash);
  const sessionId = createSession(userId);

  setCookie(c, "session", sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return c.json({ ok: true });
});

auth.post("/api/auth/login", async (c) => {
  const { email, password } = await c.req.json();

  if (!email || !password) {
    return c.json({ error: "Email and password are required" }, 400);
  }

  const user = getUserByEmail(email.toLowerCase().trim());
  if (!user) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const valid = await Bun.password.verify(password, user.password_hash);
  if (!valid) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const sessionId = createSession(user.id);

  setCookie(c, "session", sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return c.json({ ok: true });
});

auth.post("/api/auth/logout", async (c) => {
  const sessionId = getCookie(c, "session");
  if (sessionId) {
    deleteSession(sessionId);
    deleteCookie(c, "session", { path: "/" });
  }
  return c.json({ ok: true });
});

export default auth;
