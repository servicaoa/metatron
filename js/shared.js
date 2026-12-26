/**
 * Metatron shared constants and helpers (Phase 1).
 * API_BASE: replace after first `wrangler deploy`.
 */

(function (global) {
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

  const COLOURS = {
    available: "#22c55e",
    urgent: "#f59e0b",
    closed: "#ef4444",
    live: "#a855f7",
    liveGlow: "#22d3ee",
  };

  /** Worker origin — set real URL after first deploy */
  const API_BASE = "https://metatron-api.antilopesao.workers.dev";

  /** Cloud name only — uploads use Worker-signed authenticated params (no upload_preset). */
  const CLOUDINARY = {
    cloudName: "wnsywpbl",
  };

  function authHeaders(token) {
    const h = { "Content-Type": "application/json" };
    if (token) h.Authorization = "Bearer " + token;
    return h;
  }

  async function api(path, options) {
    const opts = options || {};
    const res = await fetch(API_BASE + path, {
      method: opts.method || "GET",
      headers: authHeaders(opts.token),
      body: opts.body != null ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error((data && data.error) || "request_failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  global.Metatron = {
    CATEGORIES,
    COLOURS,
    API_BASE,
    CLOUDINARY,
    authHeaders,
    api,
    version: "0.1.0-phase1",
  };
})(typeof window !== "undefined" ? window : globalThis);
