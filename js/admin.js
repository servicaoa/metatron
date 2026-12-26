/**
 * Metatron admin — Phase 4
 * Password held only in sessionStorage for this browser session.
 * Must match Worker secret ADMIN_PASSWORD. Never hardcode production password here.
 */
(function () {
  const M = window.Metatron || {};
  const API = M.API_BASE || "";
  const PW_KEY = "metatron_admin_pw";

  let adminPassword = sessionStorage.getItem(PW_KEY) || "";

  const $ = (id) => document.getElementById(id);

  document.addEventListener("DOMContentLoaded", () => {
    $("btn-unlock")?.addEventListener("click", unlock);
    $("admin-password")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") unlock();
    });
    $("btn-lock")?.addEventListener("click", lock);
    $("btn-republish")?.addEventListener("click", republish);
    $("refresh-hosts")?.addEventListener("click", loadHosts);
    $("refresh-events")?.addEventListener("click", loadEvents);
    $("refresh-reports")?.addEventListener("click", loadReports);
    $("refresh-resets")?.addEventListener("click", loadResets);
    $("refresh-ads")?.addEventListener("click", loadAds);
    $("form-promo")?.addEventListener("submit", addPromo);

    document.querySelectorAll(".pw-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = $(btn.dataset.target);
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
      });
    });

    document.querySelectorAll(".side-btn[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    if (adminPassword) {
      showAdmin();
      loadHosts();
    }
  });

  function apiOnline() {
    return API && !API.includes("example.workers.dev");
  }

  async function adminFetch(path, opts) {
    opts = opts || {};
    if (!apiOnline()) {
      const err = new Error("api_offline");
      throw err;
    }
    if (!adminPassword) {
      const err = new Error("forbidden");
      throw err;
    }
    const headers = {
      "Content-Type": "application/json",
      "X-Admin-Password": adminPassword,
    };
    const url =
      API + path + (path.includes("?") ? "&" : "?") + "password=" + encodeURIComponent(adminPassword);
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers,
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

  async function unlock() {
    const pw = ($("admin-password")?.value || "").trim();
    if (!pw) {
      lockError("Introduz a password.");
      return;
    }
    if (!apiOnline()) {
      lockError("API offline — faz deploy do Worker primeiro.");
      return;
    }
    adminPassword = pw;
    try {
      // probe with hosts list
      await adminFetch("/admin/hosts");
      sessionStorage.setItem(PW_KEY, adminPassword);
      showAdmin();
      loadHosts();
      toast("Admin desbloqueado");
    } catch (err) {
      adminPassword = "";
      sessionStorage.removeItem(PW_KEY);
      if (err.message === "forbidden" || err.status === 403) lockError("Password incorrecta.");
      else lockError("Falha de ligação ao Worker.");
    }
  }

  function lock() {
    adminPassword = "";
    sessionStorage.removeItem(PW_KEY);
    $("view-admin")?.classList.add("hidden");
    $("view-lock")?.classList.remove("hidden");
    if ($("admin-password")) $("admin-password").value = "";
  }

  function showAdmin() {
    $("view-lock")?.classList.add("hidden");
    $("view-admin")?.classList.remove("hidden");
  }

  function lockError(msg) {
    const el = $("lock-error");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function switchTab(name) {
    ["hosts", "events", "reports", "promo", "resets", "ads"].forEach((n) => {
      $("tab-" + n)?.classList.toggle("hidden", n !== name);
    });
    document.querySelectorAll(".side-btn[data-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === name);
    });
    if (name === "hosts") loadHosts();
    if (name === "events") loadEvents();
    if (name === "reports") loadReports();
    if (name === "promo") loadPromo();
    if (name === "resets") loadResets();
    if (name === "ads") loadAds();
  }

  async function loadResets() {
    const root = $("resets-table");
    if (!root) return;
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/password-resets");
      const list = data.requests || [];
      if (!list.length) {
        root.innerHTML = '<p class="muted">Sem pedidos.</p>';
        return;
      }
      root.innerHTML = "";
      list.forEach((r) => {
        const el = document.createElement("div");
        el.className = "admin-row";
        el.innerHTML = `
          <strong>@${escapeHtml(r.username)}</strong>
          <div class="meta">${escapeHtml(r.email || "—")} · ${escapeHtml(r.phone || "—")}<br/>${escapeHtml(r.status)} · ${escapeHtml(r.created_at || "")}</div>
          <div class="actions">
            ${r.status === "open" ? `<button type="button" data-act="clear">Limpar password</button>` : ""}
            ${r.status !== "closed" ? `<button type="button" data-act="close">Fechar</button>` : ""}
          </div>`;
        el.querySelector('[data-act="clear"]')?.addEventListener("click", async () => {
          try {
            await adminFetch("/admin/moderate", {
              method: "POST",
              body: { action: "clear_password", username: r.username, requestId: r.id },
            });
            toast("Password limpa — contacta o host");
            loadResets();
          } catch {
            toast("Falha");
          }
        });
        el.querySelector('[data-act="close"]')?.addEventListener("click", async () => {
          try {
            await adminFetch("/admin/moderate", {
              method: "POST",
              body: { action: "close_reset", requestId: r.id },
            });
            loadResets();
          } catch {
            toast("Falha");
          }
        });
        root.appendChild(el);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro (aplica migration 0002 se faltar).</p>';
    }
  }

  async function loadAds() {
    const root = $("ads-table");
    if (!root) return;
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/ads");
      const list = data.requests || [];
      if (!list.length) {
        root.innerHTML = '<p class="muted">Sem pedidos de anúncio.</p>';
        return;
      }
      root.innerHTML = "";
      list.forEach((r) => {
        const el = document.createElement("div");
        el.className = "admin-row";
        const brand = r.brand || r.company || r.eventTitle || "Pedido";
        el.innerHTML = `
          <strong>${escapeHtml(brand)}</strong>
          <div class="meta">${escapeHtml(r.contactName || "")} · ${escapeHtml(r.whatsapp || r.phone || "")}<br/>
          ${escapeHtml(r.goal || r.message || "")}<br/>
          ${escapeHtml(r.status)} · ${escapeHtml(r.createdAt || r.created_at || "")}</div>
          <div class="actions">
            <button type="button" data-st="contacted">Contactado</button>
            <button type="button" data-st="closed">Fechar</button>
          </div>`;
        el.querySelectorAll("[data-st]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            try {
              await adminFetch("/admin/moderate", {
                method: "POST",
                body: { action: "ad_status", requestId: r.id, status: btn.dataset.st },
              });
              loadAds();
            } catch {
              toast("Falha");
            }
          });
        });
        root.appendChild(el);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro (aplica migration 0002 se faltar).</p>';
    }
  }

  // ─── hosts ───────────────────────────────────────────────
  async function loadHosts() {
    const root = $("hosts-table");
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/hosts");
      const hosts = data.hosts || [];
      if (!hosts.length) {
        root.innerHTML = '<p class="muted">Sem organizadores.</p>';
        return;
      }
      root.innerHTML = "";
      hosts.forEach((h) => {
        const row = document.createElement("div");
        row.className = "admin-row";
        const banned = h.status === "banned";
        row.innerHTML = `
          <strong>${escapeHtml(h.name || h.username)}</strong>
          <div class="meta">
            <span class="tag ${banned ? "banned" : ""}">${banned ? "Bloqueado" : "Activo"}</span>
            @${escapeHtml(h.username)} · ${escapeHtml(h.email || "—")} · ${escapeHtml(h.created_at || "")}
          </div>
          <div class="actions">
            ${
              banned
                ? `<button type="button" data-act="unban">Reactivar</button>`
                : `<button type="button" data-act="ban">Bloquear</button>`
            }
          </div>
        `;
        row.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => moderateHost(h.id, btn.dataset.act));
        });
        root.appendChild(row);
      });
    } catch (err) {
      root.innerHTML = '<p class="muted">Erro ao carregar organizadores.</p>';
    }
  }

  async function moderateHost(hostId, act) {
    const action = act === "ban" ? "ban_host" : "unban_host";
    try {
      await adminFetch("/admin/moderate", { method: "POST", body: { action, hostId } });
      toast(act === "ban" ? "Organizador bloqueado" : "Organizador reactivado");
      loadHosts();
    } catch {
      toast("Falha na moderação");
    }
  }

  // ─── events ──────────────────────────────────────────────
  async function loadEvents() {
    const root = $("events-table");
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/events");
      const events = data.events || [];
      if (!events.length) {
        root.innerHTML = '<p class="muted">Sem eventos.</p>';
        return;
      }
      root.innerHTML = "";
      events.forEach((ev) => {
        const row = document.createElement("div");
        row.className = "admin-row";
        row.innerHTML = `
          <strong>${escapeHtml(ev.title)}</strong>
          <div class="meta">
            ${ev.hidden ? '<span class="tag hidden-ev">Oculto</span>' : ""}
            <span class="tag">${escapeHtml(ev.pinState || "")}</span>
            ${escapeHtml(ev.category)} · @${escapeHtml(ev.hostUsername || "")} · ${escapeHtml(ev.id)}
          </div>
          <div class="actions">
            ${
              ev.hidden
                ? `<button type="button" data-act="unhide">Mostrar</button>`
                : `<button type="button" data-act="hide">Ocultar</button>`
            }
            <button type="button" data-act="delete" class="danger">Apagar</button>
            <button type="button" data-act="promo">+ Promo</button>
          </div>
        `;
        row.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => onEventAct(btn.dataset.act, ev));
        });
        root.appendChild(row);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro ao carregar eventos.</p>';
    }
  }

  async function onEventAct(act, ev) {
    if (act === "promo") {
      $("promo-event-id").value = ev.id;
      switchTab("promo");
      return;
    }
    if (act === "delete") {
      if (!confirm("Apagar evento permanentemente?")) return;
      try {
        await adminFetch("/admin/moderate", {
          method: "POST",
          body: { action: "delete_event", eventId: ev.id },
        });
        toast("Evento apagado");
        loadEvents();
      } catch {
        toast("Falha ao apagar");
      }
      return;
    }
    const action = act === "hide" ? "hide_event" : "unhide_event";
    try {
      await adminFetch("/admin/moderate", { method: "POST", body: { action, eventId: ev.id } });
      toast(act === "hide" ? "Evento ocultado" : "Evento visível");
      loadEvents();
    } catch {
      toast("Falha");
    }
  }

  // ─── reports ─────────────────────────────────────────────
  async function loadReports() {
    const root = $("reports-table");
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/reports");
      const reports = data.reports || [];
      if (!reports.length) {
        root.innerHTML = '<p class="muted">Sem reports.</p>';
        return;
      }
      root.innerHTML = "";
      reports.forEach((r) => {
        const row = document.createElement("div");
        row.className = "admin-row";
        row.innerHTML = `
          <strong>${escapeHtml(r.target_type)} · ${escapeHtml(r.target_id)}</strong>
          <div class="meta">
            <span class="tag">${escapeHtml(r.status)}</span>
            ${escapeHtml(r.reason || "—")} · ${escapeHtml(r.created_at || "")}
          </div>
          <div class="actions">
            ${
              r.status === "open"
                ? `<button type="button" data-act="resolve">Resolver</button>`
                : ""
            }
          </div>
        `;
        row.querySelector("[data-act=resolve]")?.addEventListener("click", async () => {
          try {
            await adminFetch("/admin/moderate", {
              method: "POST",
              body: { action: "resolve_report", reportId: r.id },
            });
            toast("Report resolvido");
            loadReports();
          } catch {
            toast("Falha");
          }
        });
        root.appendChild(row);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro ao carregar reports.</p>';
    }
  }

  // ─── promo ───────────────────────────────────────────────
  async function loadPromo() {
    const root = $("promo-table");
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await adminFetch("/admin/promo");
      const slots = data.slots || [];
      if (!slots.length) {
        root.innerHTML = '<p class="muted">Sem slots promo.</p>';
        return;
      }
      root.innerHTML = "";
      slots.forEach((s) => {
        const row = document.createElement("div");
        row.className = "admin-row";
        row.innerHTML = `
          <strong>${escapeHtml(s.title || s.event_id)}</strong>
          <div class="meta">
            prioridade ${escapeHtml(String(s.priority))} · até ${escapeHtml(s.ends_at || "")}
            · event ${escapeHtml(s.event_id)}
          </div>
        `;
        root.appendChild(row);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro ao carregar promo.</p>';
    }
  }

  async function addPromo(e) {
    e.preventDefault();
    const eventId = $("promo-event-id").value.trim();
    const priority = parseInt($("promo-priority").value, 10) || 0;
    let endsAt = $("promo-ends").value;
    if (endsAt) endsAt = new Date(endsAt).toISOString();
    try {
      await adminFetch("/admin/promo", {
        method: "POST",
        body: { eventId, priority, endsAt: endsAt || undefined },
      });
      toast("Slot promo criado");
      $("form-promo").reset();
      loadPromo();
    } catch {
      toast("Falha ao criar promo");
    }
  }

  async function republish() {
    try {
      const data = await adminFetch("/admin/republish", { method: "POST", body: {} });
      toast("Catálogo republicado · " + (data.count || 0) + " eventos");
    } catch {
      toast("Falha ao republicar");
    }
  }

  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 3000);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
