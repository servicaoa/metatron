/**
 * Metatron Worker — Phase 1
 *
 * D1: hosts, sessions, events, rsvps, promo_slots, reports, site_meta, catalog_cache
 *
 * Routes:
 *   GET  /health
 *   GET  /catalog
 *   POST /auth/register | /auth/login | /auth/logout
 *   POST /auth/forgot | /auth/set-password | /auth/change-password
 *   GET|PATCH /host/me
 *   GET|POST /host/events
 *   GET|PATCH|DELETE /host/events/:id
 *   GET  /host/events/:id/rsvps
 *   POST /rsvp
 *   POST /report
 *   POST /ads/request
 *   GET  /admin/hosts | /admin/events | /admin/reports | /admin/promo
 *   GET  /admin/password-resets | /admin/ads
 *   POST /admin/moderate | /admin/promo | /admin/republish
 *   POST /upload/sign
 *
 * Bindings: DB (D1)
 * Secrets: ADMIN_PASSWORD, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Password",
};

const CATEGORIES = [
  "Réveillon",
  "House party",
  "Festival",
  "Night party",
  "Stand-up comedy",
  "Brunch",
  "Artes e teatro",
  "Concerts",
];

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method;

    try {
      if (path === "/health" || path === "/") {
        return json({
          ok: true,
          service: "metatron-api",
          phase: 1,
          hasDb: Boolean(env.DB),
        });
      }

      if (path === "/catalog" && method === "GET") {
        return await handleCatalog(env);
      }

      if (path === "/auth/register" && method === "POST") {
        return await handleRegister(request, env);
      }
      if (path === "/auth/login" && method === "POST") {
        return await handleLogin(request, env);
      }
      if (path === "/auth/logout" && method === "POST") {
        return await handleLogout(request, env);
      }
      if (path === "/auth/forgot" && method === "POST") {
        return await handleForgotPassword(request, env);
      }
      if (path === "/auth/set-password" && method === "POST") {
        return await handleSetPassword(request, env);
      }
      if (path === "/auth/change-password" && method === "POST") {
        return await handleChangePassword(request, env);
      }

      if (path === "/ads/request" && method === "POST") {
        return await handleAdRequest(request, env);
      }

      if (path === "/host/me" && method === "GET") {
        return await handleHostMe(request, env);
      }
      if (path === "/host/me" && method === "PATCH") {
        return await handleHostMePatch(request, env);
      }

      if (path === "/host/events" && method === "GET") {
        return await handleHostEventsList(request, env);
      }
      if (path === "/host/events" && method === "POST") {
        return await handleHostEventCreate(request, env);
      }

      const eventMatch = path.match(/^\/host\/events\/([^/]+)(\/rsvps)?$/);
      if (eventMatch) {
        const eventId = eventMatch[1];
        const isRsvps = Boolean(eventMatch[2]);
        if (isRsvps && method === "GET") {
          return await handleHostEventRsvps(request, env, eventId);
        }
        if (!isRsvps && method === "PATCH") {
          return await handleHostEventPatch(request, env, eventId);
        }
        if (!isRsvps && method === "DELETE") {
          return await handleHostEventDelete(request, env, eventId);
        }
      }

      if (path === "/rsvp" && method === "POST") {
        return await handleRsvp(request, env);
      }
      if (path === "/report" && method === "POST") {
        return await handleReport(request, env);
      }

      if (path === "/upload/sign" && method === "POST") {
        return await handleUploadSign(request, env);
      }

      if (path.startsWith("/admin/")) {
        return await handleAdmin(request, env, path, method, url);
      }

      return json({ error: "not_found" }, 404);
    } catch (err) {
      const msg = err && err.message ? err.message : "server_error";
      if (msg === "unauthorized") return json({ error: "unauthorized" }, 401);
      if (msg === "forbidden") return json({ error: "forbidden" }, 403);
      if (msg === "no_db") return json({ error: "database_not_configured" }, 503);
      console.error(err);
      return json({ error: "server_error", detail: String(msg) }, 500);
    }
  },
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function requireDb(env) {
  if (!env.DB) throw new Error("no_db");
  return env.DB;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function randomId(prefix = "x") {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return (
    prefix +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeUsername(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function isValidUsername(u) {
  return /^[a-z0-9_]{3,24}$/.test(u);
}

function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

function isValidEmail(e) {
  if (!e) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

function isValidEmailOptional(e) {
  if (!e) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

function normalizePhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0") && d.length === 10) d = "244" + d.slice(1);
  if (d.length === 9) d = "244" + d;
  return d;
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function saltFromBytes() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function bearerHost(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) throw new Error("unauthorized");
  const db = requireDb(env);
  const token = m[1].trim();
  const row = await db.prepare("SELECT host_id, exp FROM sessions WHERE token = ?").bind(token).first();
  if (!row || row.exp < Date.now()) throw new Error("unauthorized");
  const host = await db.prepare("SELECT * FROM hosts WHERE id = ?").bind(row.host_id).first();
  if (!host || host.status === "banned") throw new Error("unauthorized");
  return { host, token };
}

function requireAdmin(request, env, url) {
  const pwd =
    (url && url.searchParams.get("password")) || request.headers.get("X-Admin-Password") || "";
  const expected = env.ADMIN_PASSWORD || "";
  if (!expected || pwd !== expected) throw new Error("forbidden");
}

function derivePinState(ev, now = Date.now()) {
  const start = Date.parse(ev.start_at);
  const end = Date.parse(ev.end_at);
  if (Number.isFinite(start) && Number.isFinite(end) && now >= start && now <= end) {
    return "live";
  }
  if (ev.ticket_status === "sold_out") return "closed";
  if (ev.ticket_status === "urgent") return "urgent";
  if (Number.isFinite(start) && start - now <= 2 * 60 * 60 * 1000 && start > now) {
    return "urgent";
  }
  if (Number.isFinite(end) && now > end) return "closed";
  return "available";
}

/** Coarse public glow only — never expose raw RSVP counts. */
function glowTierFromCount(n) {
  const c = Number(n) || 0;
  if (c >= 15) return 2;
  if (c >= 5) return 1;
  return 0;
}

/**
 * @param {object} row
 * @param {{ forHost?: boolean }} [opts]
 * forHost: always include inventory fields for the owner.
 * public: ticketsAvailable only when show_ticket_count; glowTier from rsvp_count when present.
 */
function publicEvent(row, opts = {}) {
  const forHost = Boolean(opts.forHost);
  const showCount = Boolean(row.show_ticket_count);
  const rawTickets =
    row.tickets_available != null && row.tickets_available !== ""
      ? Number(row.tickets_available)
      : null;
  const ticketsAvailable =
    rawTickets != null && Number.isFinite(rawTickets) ? Math.max(0, Math.floor(rawTickets)) : null;

  const out = {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description || "",
    lat: row.lat,
    lng: row.lng,
    neighborhood: row.neighborhood || "",
    venue: row.venue || "",
    startAt: row.start_at,
    endAt: row.end_at,
    ticketStatus: row.ticket_status,
    lateEntry: Boolean(row.late_entry),
    flyerUrl: row.flyer_url || null,
    priceInfo: row.price_info || "",
    contactWhatsapp: row.contact_whatsapp || null,
    contactPhone: row.contact_phone || null,
    pinState: derivePinState(row),
    hostName: row.host_name || null,
    glowTier: glowTierFromCount(row.rsvp_count),
  };

  if (forHost) {
    out.ticketsAvailable = ticketsAvailable;
    out.showTicketCount = showCount;
  } else if (showCount && ticketsAvailable != null) {
    out.ticketsAvailable = ticketsAvailable;
  }

  return out;
}

/** Public map only shows events that have not ended (now <= end_at). Host/admin keep full history. */
function filterCatalogForPublic(payload, nowMs = Date.now()) {
  if (!payload || typeof payload !== "object") return payload;
  const events = Array.isArray(payload.events) ? payload.events : [];
  // Drop ended + refresh pinState at serve time (cache may be hours old; live must track the clock).
  const live = events
    .filter((ev) => {
      const end = Date.parse(ev.endAt);
      return Number.isFinite(end) && end >= nowMs;
    })
    .map((ev) => {
      const pinState = derivePinState(
        {
          start_at: ev.startAt,
          end_at: ev.endAt,
          ticket_status: ev.ticketStatus,
        },
        nowMs
      );
      return pinState === ev.pinState ? ev : { ...ev, pinState };
    });
  const liveIds = new Set(live.map((e) => e.id));
  const promo = Array.isArray(payload.promo)
    ? payload.promo.filter((p) => p && liveIds.has(p.eventId))
    : [];
  return { ...payload, events: live, promo };
}

async function rebuildCatalog(env) {
  const db = requireDb(env);
  const now = nowIso();
  const rows = await db
    .prepare(
      `SELECT e.*, h.name AS host_name,
              (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
       FROM events e
       JOIN hosts h ON h.id = e.host_id
       WHERE e.hidden = 0 AND h.status = 'active' AND e.end_at > ?
       ORDER BY e.start_at ASC`
    )
    .bind(now)
    .all();

  const events = (rows.results || []).map((row) => publicEvent(row));

  const promo = await db
    .prepare(
      `SELECT p.*, e.title, e.flyer_url, e.lat, e.lng
       FROM promo_slots p
       JOIN events e ON e.id = p.event_id
       WHERE p.active = 1 AND p.ends_at > ? AND e.end_at > ? AND e.hidden = 0
       ORDER BY p.priority DESC, p.starts_at ASC
       LIMIT 20`
    )
    .bind(now, now)
    .all();

  let texts = {};
  const meta = await db.prepare("SELECT value FROM site_meta WHERE key = 'texts'").first();
  if (meta && meta.value) {
    try {
      texts = JSON.parse(meta.value);
    } catch {
      texts = {};
    }
  }

  const payload = {
    updatedAt: now,
    events,
    promo: (promo.results || []).map((p) => ({
      id: p.id,
      eventId: p.event_id,
      title: p.title,
      flyerUrl: p.flyer_url,
      lat: p.lat,
      lng: p.lng,
      startsAt: p.starts_at,
      endsAt: p.ends_at,
    })),
    texts,
    categories: CATEGORIES,
  };

  await db
    .prepare(
      `INSERT INTO catalog_cache (id, payload, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    )
    .bind(JSON.stringify(payload), payload.updatedAt)
    .run();

  return payload;
}

async function handleCatalog(env) {
  const db = requireDb(env);
  const row = await db.prepare("SELECT payload, updated_at FROM catalog_cache WHERE id = 1").first();
  if (row && row.payload) {
    try {
      // Drop events that ended after the cache was written (and their promo slots).
      return json(filterCatalogForPublic(JSON.parse(row.payload)));
    } catch {
      /* rebuild */
    }
  }
  const payload = await rebuildCatalog(env);
  return json(filterCatalogForPublic(payload));
}

async function handleRegister(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const username = normalizeUsername(body.username);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  const name = String(body.name || "").trim();
  const phone = normalizePhone(body.phone);
  const whatsapp = normalizePhone(body.whatsapp) || null;

  if (!isValidUsername(username)) return json({ error: "invalid_username" }, 400);
  if (!isValidEmail(email)) return json({ error: "invalid_email" }, 400);
  if (!phone) return json({ error: "invalid_phone" }, 400);
  if (password.length < 6) return json({ error: "password_too_short" }, 400);
  if (!name || name.length < 2) return json({ error: "invalid_name" }, 400);

  const existing = await db
    .prepare("SELECT id FROM hosts WHERE username = ? OR email = ?")
    .bind(username, email)
    .first();
  if (existing) return json({ error: "username_or_email_taken" }, 409);

  const id = randomId("h");
  const salt = saltFromBytes();
  const hash = await hashPassword(password, salt);
  const ts = nowIso();

  await db
    .prepare(
      `INSERT INTO hosts (id, username, email, password_hash, password_salt, name, whatsapp, phone, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    )
    .bind(id, username, email, hash, salt, name, whatsapp, phone, ts, ts)
    .run();

  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (token, host_id, exp) VALUES (?, ?, ?)")
    .bind(token, id, Date.now() + SESSION_MS)
    .run();

  return json({
    token,
    host: { id, username, email: email || null, name, status: "active" },
  });
}

async function handleLogin(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const login = String(body.username || body.email || body.login || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  if (!login || !password) return json({ error: "missing_credentials" }, 400);

  const host = await db
    .prepare("SELECT * FROM hosts WHERE username = ? OR email = ?")
    .bind(login, login)
    .first();
  if (!host) return json({ error: "invalid_credentials" }, 401);
  if (host.status === "banned") return json({ error: "banned" }, 403);

  if (host.must_reset) {
    return json({ error: "must_reset_password", mustReset: true, username: host.username }, 403);
  }

  const hash = await hashPassword(password, host.password_salt);
  if (hash !== host.password_hash) return json({ error: "invalid_credentials" }, 401);

  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (token, host_id, exp) VALUES (?, ?, ?)")
    .bind(token, host.id, Date.now() + SESSION_MS)
    .run();

  return json({
    token,
    host: {
      id: host.id,
      username: host.username,
      email: host.email,
      name: host.name,
      status: host.status,
      phone: host.phone,
      whatsapp: host.whatsapp,
    },
  });
}

async function handleForgotPassword(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const username = normalizeUsername(body.username);
  const email = normalizeEmail(body.email);
  const phone = normalizePhone(body.phone);

  if (!username || !isValidUsername(username)) return json({ error: "invalid_username" }, 400);
  if (!email && !phone) return json({ error: "contact_required" }, 400);

  const host = await db.prepare("SELECT id, username, email, phone FROM hosts WHERE username = ?").bind(username).first();
  if (!host) {
    // Do not leak existence — still accept
    return json({ ok: true });
  }

  const id = randomId("pr");
  await db
    .prepare(
      `INSERT INTO password_reset_requests (id, username, email, phone, status, created_at)
       VALUES (?, ?, ?, ?, 'open', ?)`
    )
    .bind(id, username, email || host.email || null, phone || host.phone || null, nowIso())
    .run();

  return json({ ok: true });
}

async function handleSetPassword(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const username = normalizeUsername(body.username);
  const password = String(body.password || "");
  const email = normalizeEmail(body.email);
  const phone = normalizePhone(body.phone);

  if (!isValidUsername(username)) return json({ error: "invalid_username" }, 400);
  if (password.length < 6) return json({ error: "password_too_short" }, 400);

  const host = await db.prepare("SELECT * FROM hosts WHERE username = ?").bind(username).first();
  if (!host) return json({ error: "invalid_credentials" }, 401);
  if (!host.must_reset) return json({ error: "reset_not_allowed" }, 403);

  // Proof of contact: email or phone must match
  const emailOk = email && host.email && email === normalizeEmail(host.email);
  const phoneOk = phone && host.phone && phone === normalizePhone(host.phone);
  if (!emailOk && !phoneOk) return json({ error: "contact_mismatch" }, 403);

  const salt = saltFromBytes();
  const hash = await hashPassword(password, salt);
  await db
    .prepare(
      `UPDATE hosts SET password_hash = ?, password_salt = ?, must_reset = 0, updated_at = ? WHERE id = ?`
    )
    .bind(hash, salt, nowIso(), host.id)
    .run();

  await db
    .prepare(
      `UPDATE password_reset_requests SET status = 'closed', resolved_at = ? WHERE username = ? AND status = 'cleared'`
    )
    .bind(nowIso(), username)
    .run();

  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (token, host_id, exp) VALUES (?, ?, ?)")
    .bind(token, host.id, Date.now() + SESSION_MS)
    .run();

  return json({
    token,
    host: {
      id: host.id,
      username: host.username,
      email: host.email,
      name: host.name,
      status: host.status,
    },
  });
}

async function handleChangePassword(request, env) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const current = String(body.currentPassword || "");
  const next = String(body.newPassword || "");
  if (next.length < 6) return json({ error: "password_too_short" }, 400);

  const row = await db.prepare("SELECT password_hash, password_salt FROM hosts WHERE id = ?").bind(host.id).first();
  if (!row) return json({ error: "not_found" }, 404);
  const curHash = await hashPassword(current, row.password_salt);
  if (curHash !== row.password_hash) return json({ error: "invalid_credentials" }, 401);

  const salt = saltFromBytes();
  const hash = await hashPassword(next, salt);
  await db
    .prepare(`UPDATE hosts SET password_hash = ?, password_salt = ?, must_reset = 0, updated_at = ? WHERE id = ?`)
    .bind(hash, salt, nowIso(), host.id)
    .run();

  return json({ ok: true });
}

async function handleAdRequest(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const name = String(body.contactName || body.name || "").trim();
  const phone = normalizePhone(body.whatsapp || body.phone);
  if (!name || name.length < 2) return json({ error: "invalid_name" }, 400);
  if (!phone) return json({ error: "invalid_phone" }, 400);

  const id = randomId("ad");
  await db
    .prepare(`INSERT INTO ad_requests (id, payload, status, created_at) VALUES (?, ?, 'open', ?)`)
    .bind(id, JSON.stringify(body), nowIso())
    .run();

  return json({ ok: true, id }, 201);
}

async function handleLogout(request, env) {
  const db = requireDb(env);
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(m[1].trim()).run();
  }
  return json({ ok: true });
}

async function handleHostMe(request, env) {
  const { host } = await bearerHost(request, env);
  return json({
    id: host.id,
    username: host.username,
    email: host.email,
    name: host.name,
    whatsapp: host.whatsapp,
    phone: host.phone,
    status: host.status,
  });
}

async function handleHostMePatch(request, env) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const name = body.name != null ? String(body.name).trim() : host.name;
  const email = body.email != null ? normalizeEmail(body.email) : host.email;
  const whatsapp = body.whatsapp != null ? normalizePhone(body.whatsapp) || null : host.whatsapp;
  const phone = body.phone != null ? normalizePhone(body.phone) || null : host.phone;

  if (!name || name.length < 2) return json({ error: "invalid_name" }, 400);
  if (email && !isValidEmailOptional(email)) return json({ error: "invalid_email" }, 400);

  await db
    .prepare(`UPDATE hosts SET name = ?, email = ?, whatsapp = ?, phone = ?, updated_at = ? WHERE id = ?`)
    .bind(name, email || null, whatsapp, phone, nowIso(), host.id)
    .run();

  return json({ ok: true, name, email: email || null, whatsapp, phone });
}

function validateEventBody(body, partial = false) {
  const errors = [];
  if (!partial || body.title != null) {
    if (!String(body.title || "").trim()) errors.push("title");
  }
  if (!partial || body.category != null) {
    if (!CATEGORIES.includes(body.category)) errors.push("category");
  }
  if (!partial || body.lat != null || body.lng != null) {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) errors.push("lat_lng");
  }
  if (!partial || body.startAt != null || body.endAt != null) {
    const start = Date.parse(body.startAt);
    const end = Date.parse(body.endAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) errors.push("times");
  }
  if (body.ticketStatus != null && !["available", "urgent", "sold_out"].includes(body.ticketStatus)) {
    errors.push("ticket_status");
  }
  if (body.ticketsAvailable != null && body.ticketsAvailable !== "") {
    const n = Number(body.ticketsAvailable);
    if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n) errors.push("tickets_available");
  }
  return errors;
}

function parseTicketsAvailable(body, existing) {
  if (body.ticketsAvailable === null || body.ticketsAvailable === "") return null;
  if (body.ticketsAvailable != null) {
    const n = Number(body.ticketsAvailable);
    if (!Number.isFinite(n) || n < 0) return existing != null ? existing : null;
    return Math.floor(n);
  }
  return existing != null ? existing : null;
}

function parseShowTicketCount(body, existing) {
  if (body.showTicketCount != null) return body.showTicketCount ? 1 : 0;
  return existing != null ? existing : 0;
}

async function handleHostEventsList(request, env) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const rows = await db
    .prepare(
      `SELECT e.*,
              (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
       FROM events e
       WHERE e.host_id = ?
       ORDER BY e.start_at DESC`
    )
    .bind(host.id)
    .all();
  return json({ events: (rows.results || []).map((row) => publicEvent(row, { forHost: true })) });
}

async function handleHostEventCreate(request, env) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const errors = validateEventBody(body, false);
  if (errors.length) return json({ error: "validation", fields: errors }, 400);

  const id = randomId("e");
  const ts = nowIso();
  const ticketsAvailable = parseTicketsAvailable(body, null);
  const showTicketCount = parseShowTicketCount(body, 0);
  await db
    .prepare(
      `INSERT INTO events (
        id, host_id, title, category, description, lat, lng, neighborhood, venue,
        start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
        contact_whatsapp, contact_phone, tickets_available, show_ticket_count,
        hidden, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .bind(
      id,
      host.id,
      String(body.title).trim(),
      body.category,
      String(body.description || "").trim() || null,
      Number(body.lat),
      Number(body.lng),
      String(body.neighborhood || "").trim() || null,
      String(body.venue || "").trim() || null,
      new Date(body.startAt).toISOString(),
      new Date(body.endAt).toISOString(),
      body.ticketStatus || "available",
      body.lateEntry ? 1 : 0,
      body.flyerUrl || null,
      String(body.priceInfo || "").trim() || null,
      normalizePhone(body.contactWhatsapp) || host.whatsapp || null,
      normalizePhone(body.contactPhone) || host.phone || null,
      ticketsAvailable,
      showTicketCount,
      ts,
      ts
    )
    .run();

  await rebuildCatalog(env);
  const row = await db
    .prepare(
      `SELECT e.*, h.name AS host_name,
              (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
       FROM events e JOIN hosts h ON h.id = e.host_id WHERE e.id = ?`
    )
    .bind(id)
    .first();
  return json({ event: publicEvent(row, { forHost: true }) }, 201);
}

async function handleHostEventPatch(request, env, eventId) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const existing = await db
    .prepare("SELECT * FROM events WHERE id = ? AND host_id = ?")
    .bind(eventId, host.id)
    .first();
  if (!existing) return json({ error: "not_found" }, 404);

  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);
  const errors = validateEventBody(body, true);
  if (errors.length) return json({ error: "validation", fields: errors }, 400);

  const title = body.title != null ? String(body.title).trim() : existing.title;
  const category = body.category != null ? body.category : existing.category;
  const description =
    body.description != null ? String(body.description).trim() : existing.description;
  const lat = body.lat != null ? Number(body.lat) : existing.lat;
  const lng = body.lng != null ? Number(body.lng) : existing.lng;
  const neighborhood =
    body.neighborhood != null ? String(body.neighborhood).trim() : existing.neighborhood;
  const venue = body.venue != null ? String(body.venue).trim() : existing.venue;
  const startAt = body.startAt != null ? new Date(body.startAt).toISOString() : existing.start_at;
  const endAt = body.endAt != null ? new Date(body.endAt).toISOString() : existing.end_at;
  const ticketStatus = body.ticketStatus != null ? body.ticketStatus : existing.ticket_status;
  const lateEntry = body.lateEntry != null ? (body.lateEntry ? 1 : 0) : existing.late_entry;
  const flyerUrl = body.flyerUrl != null ? body.flyerUrl : existing.flyer_url;
  const priceInfo = body.priceInfo != null ? String(body.priceInfo).trim() : existing.price_info;
  const contactWhatsapp =
    body.contactWhatsapp != null
      ? normalizePhone(body.contactWhatsapp) || null
      : existing.contact_whatsapp;
  const contactPhone =
    body.contactPhone != null ? normalizePhone(body.contactPhone) || null : existing.contact_phone;
  const ticketsAvailable = parseTicketsAvailable(body, existing.tickets_available);
  const showTicketCount = parseShowTicketCount(body, existing.show_ticket_count);

  await db
    .prepare(
      `UPDATE events SET
        title = ?, category = ?, description = ?, lat = ?, lng = ?, neighborhood = ?, venue = ?,
        start_at = ?, end_at = ?, ticket_status = ?, late_entry = ?, flyer_url = ?, price_info = ?,
        contact_whatsapp = ?, contact_phone = ?, tickets_available = ?, show_ticket_count = ?,
        updated_at = ?
       WHERE id = ? AND host_id = ?`
    )
    .bind(
      title,
      category,
      description || null,
      lat,
      lng,
      neighborhood || null,
      venue || null,
      startAt,
      endAt,
      ticketStatus,
      lateEntry,
      flyerUrl,
      priceInfo || null,
      contactWhatsapp,
      contactPhone,
      ticketsAvailable,
      showTicketCount,
      nowIso(),
      eventId,
      host.id
    )
    .run();

  await rebuildCatalog(env);
  const row = await db
    .prepare(
      `SELECT e.*, h.name AS host_name,
              (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
       FROM events e JOIN hosts h ON h.id = e.host_id WHERE e.id = ?`
    )
    .bind(eventId)
    .first();
  return json({ event: publicEvent(row, { forHost: true }) });
}

async function handleHostEventDelete(request, env, eventId) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const existing = await db
    .prepare("SELECT id FROM events WHERE id = ? AND host_id = ?")
    .bind(eventId, host.id)
    .first();
  if (!existing) return json({ error: "not_found" }, 404);
  await db.prepare("DELETE FROM events WHERE id = ?").bind(eventId).run();
  await rebuildCatalog(env);
  return json({ ok: true });
}

async function handleHostEventRsvps(request, env, eventId) {
  const { host } = await bearerHost(request, env);
  const db = requireDb(env);
  const ev = await db
    .prepare("SELECT id FROM events WHERE id = ? AND host_id = ?")
    .bind(eventId, host.id)
    .first();
  if (!ev) return json({ error: "not_found" }, 404);
  const rows = await db
    .prepare(
      "SELECT id, name, email, phone, created_at FROM rsvps WHERE event_id = ? ORDER BY created_at DESC"
    )
    .bind(eventId)
    .all();
  return json({ rsvps: rows.results || [] });
}

async function handleRsvp(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const eventId = String(body.eventId || "").trim();
  const name = String(body.name || "").trim();
  const email = normalizeEmail(body.email);
  const phone = normalizePhone(body.phone);

  if (!eventId || !name || !email || !phone) return json({ error: "missing_fields" }, 400);
  if (!isValidEmail(email)) return json({ error: "invalid_email" }, 400);

  const ev = await db
    .prepare(
      `SELECT e.id FROM events e JOIN hosts h ON h.id = e.host_id
       WHERE e.id = ? AND e.hidden = 0 AND h.status = 'active'`
    )
    .bind(eventId)
    .first();
  if (!ev) return json({ error: "event_not_found" }, 404);

  const id = randomId("r");
  await db
    .prepare("INSERT INTO rsvps (id, event_id, name, email, phone, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, eventId, name, email, phone, nowIso())
    .run();

  // Refresh catalog so live pin glowTier updates without waiting for cache expiry
  try {
    await rebuildCatalog(env);
  } catch (err) {
    console.warn("catalog rebuild after rsvp failed", err);
  }

  return json({
    ok: true,
    id,
    message: "O organizador vai contactar-te com os dados de pagamento.",
  });
}

async function handleReport(request, env) {
  const db = requireDb(env);
  const body = await readJson(request);
  if (!body) return json({ error: "invalid_json" }, 400);

  const targetType = body.targetType === "host" ? "host" : "event";
  const targetId = String(body.targetId || "").trim();
  if (!targetId) return json({ error: "missing_target" }, 400);

  const id = randomId("rp");
  await db
    .prepare(
      `INSERT INTO reports (id, target_type, target_id, reason, reporter_info, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    )
    .bind(
      id,
      targetType,
      targetId,
      String(body.reason || "").trim() || null,
      String(body.reporterInfo || "").trim() || null,
      nowIso()
    )
    .run();

  return json({ ok: true, id });
}

async function handleUploadSign(request, env) {
  await bearerHost(request, env);

  const cloud = String(env.CLOUDINARY_CLOUD_NAME || "wnsywpbl").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = String(env.CLOUDINARY_API_SECRET || "").trim();
  if (!apiKey || !apiSecret) {
    return json({ error: "cloudinary_not_configured" }, 503);
  }

  const body = await readJson(request);
  const folder = String((body && body.folder) || "metatron/flyers").trim();
  const timestamp = Math.floor(Date.now() / 1000);

  // Authenticated browser upload — no upload_preset (avoids signed-preset mismatches).
  // Sign only params the client sends (except file + api_key), alpha-sorted, then secret.
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-1", enc.encode(toSign));
  const signature = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return json({
    cloudName: cloud,
    apiKey,
    timestamp,
    signature,
    folder,
  });
}

async function handleAdmin(request, env, path, method, url) {
  requireAdmin(request, env, url);
  const db = requireDb(env);

  if (path === "/admin/hosts" && method === "GET") {
    const rows = await db
      .prepare(
        "SELECT id, username, email, name, status, created_at FROM hosts ORDER BY created_at DESC"
      )
      .all();
    return json({ hosts: rows.results || [] });
  }

  if (path === "/admin/events" && method === "GET") {
    const rows = await db
      .prepare(
        `SELECT e.*, h.name AS host_name, h.username AS host_username
         FROM events e JOIN hosts h ON h.id = e.host_id
         ORDER BY e.start_at DESC LIMIT 200`
      )
      .all();
    return json({
      events: (rows.results || []).map((r) => ({
        ...publicEvent(r),
        hostId: r.host_id,
        hostUsername: r.host_username,
        hidden: Boolean(r.hidden),
      })),
    });
  }

  if (path === "/admin/reports" && method === "GET") {
    const rows = await db.prepare("SELECT * FROM reports ORDER BY created_at DESC LIMIT 100").all();
    return json({ reports: rows.results || [] });
  }

  if (path === "/admin/promo" && method === "GET") {
    const rows = await db
      .prepare(
        `SELECT p.*, e.title FROM promo_slots p JOIN events e ON e.id = p.event_id ORDER BY p.priority DESC`
      )
      .all();
    return json({ slots: rows.results || [] });
  }

  if (path === "/admin/promo" && method === "POST") {
    const body = await readJson(request);
    if (!body || !body.eventId) return json({ error: "missing_event" }, 400);
    const id = randomId("p");
    await db
      .prepare(
        `INSERT INTO promo_slots (id, event_id, starts_at, ends_at, active, priority, created_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(
        id,
        body.eventId,
        body.startsAt || nowIso(),
        body.endsAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        Number(body.priority) || 0,
        nowIso()
      )
      .run();
    await rebuildCatalog(env);
    return json({ ok: true, id }, 201);
  }

  if (path === "/admin/moderate" && method === "POST") {
    const body = await readJson(request);
    if (!body) return json({ error: "invalid_json" }, 400);
    const action = body.action;

    if (action === "ban_host" && body.hostId) {
      await db
        .prepare("UPDATE hosts SET status = 'banned', updated_at = ? WHERE id = ?")
        .bind(nowIso(), body.hostId)
        .run();
      await rebuildCatalog(env);
      return json({ ok: true });
    }
    if (action === "unban_host" && body.hostId) {
      await db
        .prepare("UPDATE hosts SET status = 'active', updated_at = ? WHERE id = ?")
        .bind(nowIso(), body.hostId)
        .run();
      await rebuildCatalog(env);
      return json({ ok: true });
    }
    if (action === "hide_event" && body.eventId) {
      await db
        .prepare("UPDATE events SET hidden = 1, updated_at = ? WHERE id = ?")
        .bind(nowIso(), body.eventId)
        .run();
      await rebuildCatalog(env);
      return json({ ok: true });
    }
    if (action === "unhide_event" && body.eventId) {
      await db
        .prepare("UPDATE events SET hidden = 0, updated_at = ? WHERE id = ?")
        .bind(nowIso(), body.eventId)
        .run();
      await rebuildCatalog(env);
      return json({ ok: true });
    }
    if (action === "delete_event" && body.eventId) {
      await db.prepare("DELETE FROM events WHERE id = ?").bind(body.eventId).run();
      await rebuildCatalog(env);
      return json({ ok: true });
    }
    if (action === "resolve_report" && body.reportId) {
      await db
        .prepare("UPDATE reports SET status = 'resolved', resolved_at = ? WHERE id = ?")
        .bind(nowIso(), body.reportId)
        .run();
      return json({ ok: true });
    }
    if (action === "clear_password" && body.username) {
      const username = normalizeUsername(body.username);
      const host = await db.prepare("SELECT id FROM hosts WHERE username = ?").bind(username).first();
      if (!host) return json({ error: "host_not_found" }, 404);
      // Invalidate password; host must use set-password with contact proof
      await db
        .prepare(
          `UPDATE hosts SET password_hash = '', password_salt = '', must_reset = 1, updated_at = ? WHERE id = ?`
        )
        .bind(nowIso(), host.id)
        .run();
      await db.prepare("DELETE FROM sessions WHERE host_id = ?").bind(host.id).run();
      if (body.requestId) {
        await db
          .prepare(`UPDATE password_reset_requests SET status = 'cleared', resolved_at = ? WHERE id = ?`)
          .bind(nowIso(), body.requestId)
          .run();
      } else {
        await db
          .prepare(
            `UPDATE password_reset_requests SET status = 'cleared', resolved_at = ? WHERE username = ? AND status = 'open'`
          )
          .bind(nowIso(), username)
          .run();
      }
      return json({ ok: true });
    }
    if (action === "close_reset" && body.requestId) {
      await db
        .prepare(`UPDATE password_reset_requests SET status = 'closed', resolved_at = ? WHERE id = ?`)
        .bind(nowIso(), body.requestId)
        .run();
      return json({ ok: true });
    }
    if (action === "ad_status" && body.requestId && body.status) {
      const st = String(body.status);
      if (!["open", "contacted", "closed"].includes(st)) return json({ error: "invalid_status" }, 400);
      await db
        .prepare(`UPDATE ad_requests SET status = ?, resolved_at = ? WHERE id = ?`)
        .bind(st, st === "open" ? null : nowIso(), body.requestId)
        .run();
      return json({ ok: true });
    }
    return json({ error: "unknown_action" }, 400);
  }

  if (path === "/admin/republish" && method === "POST") {
    const payload = await rebuildCatalog(env);
    return json({ ok: true, count: payload.events.length, updatedAt: payload.updatedAt });
  }

  if (path === "/admin/password-resets" && method === "GET") {
    const rows = await db
      .prepare("SELECT * FROM password_reset_requests ORDER BY created_at DESC LIMIT 100")
      .all();
    return json({ requests: rows.results || [] });
  }

  if (path === "/admin/ads" && method === "GET") {
    const rows = await db.prepare("SELECT * FROM ad_requests ORDER BY created_at DESC LIMIT 100").all();
    return json({
      requests: (rows.results || []).map((r) => {
        let payload = {};
        try {
          payload = JSON.parse(r.payload || "{}");
        } catch {
          /* ignore */
        }
        return { id: r.id, status: r.status, createdAt: r.created_at, resolvedAt: r.resolved_at, ...payload };
      }),
    });
  }

  return json({ error: "not_found" }, 404);
}
