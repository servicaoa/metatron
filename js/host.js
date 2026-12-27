/**
 * Metatron host portal — Phase 3
 */
(function () {
  const M = window.Metatron || {};
  const API = M.API_BASE || "";
  const TOKEN_KEY = "metatron_host_token";
  const REMEMBER_KEY = "metatron_host_remember";

  let token = readToken();
  let me = null;
  let pinMap = null;
  let pinMarker = null;
  let editingId = null;

  const $ = (id) => document.getElementById(id);

  document.addEventListener("DOMContentLoaded", () => {
    fillCategories();
    bindAuth();
    bindApp();
    if (token) {
      // Optimistic: show app shell immediately so login form does not flash on reload
      showApp();
      bootSession();
    } else {
      showAuth();
    }
  });

  // ─── storage ─────────────────────────────────────────────
  function readToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
  }
  function writeToken(value, remember) {
    if (remember) {
      localStorage.setItem(TOKEN_KEY, value);
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.setItem(REMEMBER_KEY, "1");
    } else {
      sessionStorage.setItem(TOKEN_KEY, value);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REMEMBER_KEY);
    }
  }
  function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    token = null;
    me = null;
  }

  function apiOnline() {
    return API && !API.includes("example.workers.dev");
  }

  async function api(path, opts) {
    opts = opts || {};
    if (!apiOnline()) {
      const err = new Error("api_offline");
      err.status = 0;
      throw err;
    }
    const headers = { "Content-Type": "application/json" };
    if (opts.token !== false && token) headers.Authorization = "Bearer " + token;
    const res = await fetch(API + path, {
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

  // ─── auth UI ─────────────────────────────────────────────
  function showAuth() {
    $("view-auth")?.classList.remove("hidden");
    $("view-app")?.classList.add("hidden");
  }
  function showApp() {
    $("view-auth")?.classList.add("hidden");
    $("view-app")?.classList.remove("hidden");
    if (me) $("host-label").textContent = me.name || me.username || "Organizador";
  }

  function hideAuthForms() {
    ["form-login", "form-register", "form-forgot", "form-set-password"].forEach((id) => {
      $(id)?.classList.add("hidden");
    });
  }

  function bindAuth() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const which = tab.dataset.tab;
        hideAuthForms();
        $(which === "login" ? "form-login" : "form-register")?.classList.remove("hidden");
        $("auth-error").classList.add("hidden");
      });
    });

    document.querySelectorAll(".pw-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = $(btn.dataset.target);
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
      });
    });

    $("reg-username")?.addEventListener("input", (e) => {
      e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "");
    });

    $("form-login")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await doLogin(String(fd.get("login") || ""), String(fd.get("password") || ""), fd.get("remember") === "on");
    });

    $("form-register")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await doRegister({
        name: String(fd.get("name") || "").trim(),
        username: String(fd.get("username") || "").trim().toLowerCase(),
        email: String(fd.get("email") || "").trim(),
        password: String(fd.get("password") || ""),
        whatsapp: String(fd.get("whatsapp") || ""),
        phone: String(fd.get("phone") || ""),
        remember: fd.get("remember") === "on",
      });
    });

    $("btn-show-forgot")?.addEventListener("click", () => {
      hideAuthForms();
      $("form-forgot")?.classList.remove("hidden");
      $("auth-error").classList.add("hidden");
    });
    $("btn-back-login")?.addEventListener("click", () => {
      hideAuthForms();
      $("form-login")?.classList.remove("hidden");
    });
    $("btn-back-login-2")?.addEventListener("click", () => {
      hideAuthForms();
      $("form-login")?.classList.remove("hidden");
    });

    $("form-forgot")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api("/auth/forgot", {
          method: "POST",
          token: false,
          body: {
            username: String(fd.get("username") || "").trim().toLowerCase(),
            email: String(fd.get("email") || "").trim(),
            phone: String(fd.get("phone") || "").trim(),
          },
        });
        authError("");
        toast("Pedido enviado. O admin vai contactar-te.");
        hideAuthForms();
        $("form-login")?.classList.remove("hidden");
      } catch (err) {
        if (err.message === "contact_required") authError("Indica email ou telefone.");
        else authError("Não foi possível enviar o pedido.");
      }
    });

    $("form-set-password")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const data = await api("/auth/set-password", {
          method: "POST",
          token: false,
          body: {
            username: String(fd.get("username") || "").trim().toLowerCase(),
            email: String(fd.get("email") || "").trim(),
            phone: String(fd.get("phone") || "").trim(),
            password: String(fd.get("password") || ""),
          },
        });
        token = data.token;
        writeToken(token, true);
        me = data.host;
        showApp();
        showSection("list");
        loadEvents();
        toast("Password actualizada");
      } catch (err) {
        if (err.message === "contact_mismatch") authError("Email/telefone não coincidem com a conta.");
        else if (err.message === "reset_not_allowed") authError("Ainda não podes definir password — espera o admin limpar.");
        else authError("Não foi possível guardar a password.");
      }
    });
  }

  function authError(msg) {
    const el = $("auth-error");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  async function doLogin(login, password, remember) {
    try {
      const data = await api("/auth/login", {
        method: "POST",
        token: false,
        body: { login, password },
      });
      token = data.token;
      writeToken(token, remember);
      me = data.host;
      showApp();
      showSection("list");
      loadEvents();
      toast("Sessão iniciada");
    } catch (err) {
      if (err.message === "api_offline") authError("API ainda não está ligada (deploy do Worker em falta).");
      else if (err.message === "banned") authError("Conta bloqueada.");
      else if (err.message === "must_reset_password") {
        hideAuthForms();
        $("form-set-password")?.classList.remove("hidden");
        if (err.data && err.data.username) $("set-username").value = err.data.username;
        authError("Password foi limpa pelo admin. Define uma nova.");
      } else authError("Credenciais inválidas.");
    }
  }

  async function doRegister(fields) {
    try {
      const data = await api("/auth/register", {
        method: "POST",
        token: false,
        body: fields,
      });
      token = data.token;
      writeToken(token, fields.remember);
      me = data.host;
      showApp();
      showSection("list");
      loadEvents();
      toast("Conta criada — já podes publicar eventos");
    } catch (err) {
      if (err.message === "api_offline") authError("API ainda não está ligada (deploy do Worker em falta).");
      else if (err.message === "username_or_email_taken") authError("Username ou email já existe.");
      else if (err.message === "invalid_username") authError("Username inválido (3–24: a-z, 0-9, _).");
      else if (err.message === "invalid_email") authError("Email obrigatório e válido.");
      else if (err.message === "invalid_phone") authError("Telefone obrigatório.");
      else authError("Não foi possível criar a conta.");
    }
  }

  async function bootSession() {
    try {
      me = await api("/host/me");
      showApp();
      showSection("list");
      loadEvents();
      fillProfile();
    } catch {
      clearToken();
      showAuth();
    }
  }

  // ─── app chrome ──────────────────────────────────────────
  function bindApp() {
    document.querySelectorAll(".side-btn[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.view === "form") startNewEvent();
        else showSection(btn.dataset.view);
      });
    });
    $("btn-logout")?.addEventListener("click", async () => {
      try {
        await api("/auth/logout", { method: "POST" });
      } catch {
        /* ignore */
      }
      clearToken();
      showAuth();
      toast("Sessão terminada");
    });
    $("btn-new-event")?.addEventListener("click", startNewEvent);
    $("btn-cancel-form")?.addEventListener("click", () => showSection("list"));
    $("btn-back-list")?.addEventListener("click", () => showSection("list"));
    $("form-event")?.addEventListener("submit", saveEvent);
    $("form-profile")?.addEventListener("submit", saveProfile);
    $("form-change-pw")?.addEventListener("submit", changePassword);
    $("ev-flyer-file")?.addEventListener("change", onFlyerPicked);
    $("btn-add-tier")?.addEventListener("click", () => addTicketTier());
  }

  function showSection(name) {
    ["list", "form", "rsvps", "profile"].forEach((n) => {
      $("sec-" + n)?.classList.toggle("hidden", n !== name);
    });
    document.querySelectorAll(".side-btn[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === name || (name === "form" && btn.dataset.view === "form"));
    });
    if (name === "form") {
      setTimeout(initPinMap, 50);
    }
    if (name === "profile") fillProfile();
  }

  function addTicketTier(label, amount) {
    const root = $("ticket-tiers");
    if (!root) return;
    if (root.children.length >= 10) {
      toast("Máximo 10 preços");
      return;
    }
    const row = document.createElement("div");
    row.className = "tier-row";
    row.innerHTML = `
      <input type="text" class="tier-label" placeholder="Ex. Pista / VIP" value="${escapeAttr(label || "")}" maxlength="40" />
      <div class="tier-amount-wrap">
        <input type="text" inputmode="numeric" class="tier-amount" placeholder="50000" value="${escapeAttr(amount != null ? String(amount) : "")}" />
        <span class="tier-unit">Kz</span>
      </div>
      <button type="button" class="tier-remove" aria-label="Remover">×</button>
    `;
    const amountInput = row.querySelector(".tier-amount");
    amountInput.addEventListener("input", () => {
      amountInput.value = amountInput.value.replace(/[^\d]/g, "");
    });
    row.querySelector(".tier-remove").addEventListener("click", () => row.remove());
    root.appendChild(row);
  }

  function collectTicketTiers() {
    const rows = document.querySelectorAll("#ticket-tiers .tier-row");
    const tiers = [];
    rows.forEach((row) => {
      const label = (row.querySelector(".tier-label")?.value || "").trim() || "Bilhete";
      const amount = (row.querySelector(".tier-amount")?.value || "").replace(/\D/g, "");
      if (amount) tiers.push({ label, amount: Number(amount) });
    });
    return tiers;
  }

  function loadTicketTiers(raw) {
    const root = $("ticket-tiers");
    if (!root) return;
    root.innerHTML = "";
    let tiers = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) tiers = parsed;
      } catch {
        const digits = String(raw).replace(/\D/g, "");
        if (digits) tiers = [{ label: "Bilhete", amount: Number(digits) }];
        else if (String(raw).trim()) tiers = [{ label: String(raw).trim(), amount: 0 }];
      }
    }
    if (!tiers.length) addTicketTier("Geral", "");
    else tiers.forEach((t) => addTicketTier(t.label, t.amount));
  }

  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function fillCategories() {
    const sel = $("ev-category");
    if (!sel) return;
    sel.innerHTML = "";
    (M.CATEGORIES || []).forEach((c) => {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      sel.appendChild(o);
    });
  }

  // ─── events list ─────────────────────────────────────────
  async function loadEvents() {
    const root = $("events-list");
    if (!root) return;
    root.innerHTML = '<p class="muted">A carregar…</p>';
    try {
      const data = await api("/host/events");
      const events = data.events || [];
      if (!events.length) {
        root.innerHTML = '<p class="muted" id="events-empty">Ainda sem eventos. Cria o primeiro.</p>';
        return;
      }
      root.innerHTML = "";
      events.forEach((ev) => {
        const el = document.createElement("article");
        el.className = "event-item";
        el.innerHTML = `
          <h3>${escapeHtml(ev.title)}</h3>
          <div class="meta">${escapeHtml(ev.category)} · ${escapeHtml(ev.pinState || "")} · ${formatWhen(ev.startAt)}</div>
          <div class="actions">
            <button type="button" data-act="edit">Editar</button>
            <button type="button" data-act="rsvps">Presenças</button>
            <button type="button" data-act="available">Disponível</button>
            <button type="button" data-act="urgent">Urgente</button>
            <button type="button" data-act="sold_out">Esgotado</button>
            <button type="button" data-act="delete" class="danger">Apagar</button>
          </div>
        `;
        el.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => onEventAction(btn.dataset.act, ev));
        });
        root.appendChild(el);
      });
    } catch (err) {
      root.innerHTML =
        err.message === "api_offline"
          ? '<p class="muted">API offline — faz deploy do Worker para gerir eventos.</p>'
          : '<p class="muted">Erro ao carregar eventos.</p>';
    }
  }

  async function onEventAction(act, ev) {
    if (act === "edit") {
      fillEventForm(ev);
      showSection("form");
      return;
    }
    if (act === "rsvps") {
      await loadRsvps(ev);
      return;
    }
    if (act === "delete") {
      if (!confirm("Apagar este evento?")) return;
      try {
        await api("/host/events/" + ev.id, { method: "DELETE" });
        toast("Evento apagado");
        loadEvents();
      } catch {
        toast("Falha ao apagar");
      }
      return;
    }
    if (["available", "urgent", "sold_out"].includes(act)) {
      try {
        await api("/host/events/" + ev.id, {
          method: "PATCH",
          body: { ticketStatus: act },
        });
        toast("Estado atualizado");
        loadEvents();
      } catch {
        toast("Falha ao atualizar");
      }
    }
  }

  async function loadRsvps(ev) {
    $("rsvps-title").textContent = "Presenças — " + (ev.title || "");
    const root = $("rsvps-list");
    root.innerHTML = '<p class="muted">A carregar…</p>';
    showSection("rsvps");
    try {
      const data = await api("/host/events/" + ev.id + "/rsvps");
      const list = data.rsvps || [];
      if (!list.length) {
        root.innerHTML = '<p class="muted">Ainda sem confirmações.</p>';
        return;
      }
      root.innerHTML = "";
      list.forEach((r) => {
        const el = document.createElement("div");
        el.className = "rsvp-item";
        el.innerHTML = `<strong>${escapeHtml(r.name)}</strong><div class="muted">${escapeHtml(r.email)} · ${escapeHtml(r.phone)}<br/>${escapeHtml(r.created_at || "")}</div>`;
        root.appendChild(el);
      });
    } catch {
      root.innerHTML = '<p class="muted">Erro ao carregar presenças.</p>';
    }
  }

  // ─── event form + pin map ────────────────────────────────
  function startNewEvent() {
    editingId = null;
    $("form-title").textContent = "Novo evento";
    $("form-event").reset();
    $("ev-id").value = "";
    $("ev-flyer-url").value = "";
    $("ev-flyer-preview").classList.add("hidden");
    $("form-error").classList.add("hidden");
    if ($("ev-tickets-available")) $("ev-tickets-available").value = "";
    if ($("ev-show-tickets")) $("ev-show-tickets").checked = false;
    loadTicketTiers(null);
    // default times: tonight 20:00–02:00
    const start = new Date();
    start.setHours(20, 0, 0, 0);
    if (start.getTime() < Date.now()) start.setDate(start.getDate() + 1);
    const end = new Date(start.getTime() + 6 * 60 * 60 * 1000);
    $("ev-start").value = toLocalInput(start);
    $("ev-end").value = toLocalInput(end);
    $("ev-lat").value = "-8.8383";
    $("ev-lng").value = "13.2344";
    showSection("form");
  }

  function fillEventForm(ev) {
    editingId = ev.id;
    $("form-title").textContent = "Editar evento";
    $("ev-id").value = ev.id;
    $("ev-title").value = ev.title || "";
    $("ev-category").value = ev.category || "";
    $("ev-description").value = ev.description || "";
    $("ev-start").value = toLocalInput(new Date(ev.startAt));
    $("ev-end").value = toLocalInput(new Date(ev.endAt));
    $("ev-lat").value = ev.lat;
    $("ev-lng").value = ev.lng;
    $("ev-neighborhood").value = ev.neighborhood || "";
    $("ev-venue").value = ev.venue || "";
    loadTicketTiers(ev.priceInfo || "");
    $("ev-ticket").value = ev.ticketStatus || "available";
    const ticketsInput = $("ev-tickets-available");
    if (ticketsInput) {
      ticketsInput.value =
        ev.ticketsAvailable != null && Number.isFinite(Number(ev.ticketsAvailable))
          ? String(Math.max(0, Math.floor(Number(ev.ticketsAvailable))))
          : "";
    }
    const showTickets = $("ev-show-tickets");
    if (showTickets) showTickets.checked = Boolean(ev.showTicketCount);
    $("ev-late").checked = Boolean(ev.lateEntry);
    $("ev-wa").value = ev.contactWhatsapp || "";
    $("ev-phone").value = ev.contactPhone || "";
    $("ev-flyer-url").value = ev.flyerUrl || "";
    const prev = $("ev-flyer-preview");
    if (ev.flyerUrl) {
      prev.src = ev.flyerUrl;
      prev.classList.remove("hidden");
    } else {
      prev.classList.add("hidden");
    }
    $("form-error").classList.add("hidden");
  }

  function initPinMap() {
    const el = $("pin-map");
    if (!el) return;
    const lat = parseFloat($("ev-lat").value) || -8.8383;
    const lng = parseFloat($("ev-lng").value) || 13.2344;
    if (pinMap) {
      pinMap.setView([lat, lng], pinMap.getZoom());
      if (pinMarker) pinMarker.setLatLng([lat, lng]);
      setTimeout(() => pinMap.invalidateSize(), 100);
      return;
    }
    pinMap = L.map(el, { zoomControl: true }).setView([lat, lng], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OSM",
    }).addTo(pinMap);
    pinMarker = L.marker([lat, lng], { draggable: true }).addTo(pinMap);
    pinMarker.on("dragend", () => {
      const p = pinMarker.getLatLng();
      $("ev-lat").value = p.lat.toFixed(6);
      $("ev-lng").value = p.lng.toFixed(6);
    });
    pinMap.on("click", (e) => {
      pinMarker.setLatLng(e.latlng);
      $("ev-lat").value = e.latlng.lat.toFixed(6);
      $("ev-lng").value = e.latlng.lng.toFixed(6);
    });
    setTimeout(() => pinMap.invalidateSize(), 100);
  }

  async function saveEvent(e) {
    e.preventDefault();
    const errEl = $("form-error");
    errEl.classList.add("hidden");
    const body = {
      title: $("ev-title").value.trim(),
      category: $("ev-category").value,
      description: $("ev-description").value.trim(),
      startAt: new Date($("ev-start").value).toISOString(),
      endAt: new Date($("ev-end").value).toISOString(),
      lat: parseFloat($("ev-lat").value),
      lng: parseFloat($("ev-lng").value),
      neighborhood: $("ev-neighborhood").value.trim(),
      venue: $("ev-venue").value.trim(),
      priceInfo: JSON.stringify(collectTicketTiers()),
      ticketStatus: $("ev-ticket").value,
      ticketsAvailable: (() => {
        const raw = ($("ev-tickets-available")?.value || "").trim();
        if (!raw) return null;
        const n = Number(raw);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
      })(),
      showTicketCount: Boolean($("ev-show-tickets")?.checked),
      lateEntry: $("ev-late").checked,
      contactWhatsapp: $("ev-wa").value.trim(),
      contactPhone: $("ev-phone").value.trim(),
      flyerUrl: $("ev-flyer-url").value.trim() || null,
    };
    try {
      if (editingId) {
        await api("/host/events/" + editingId, { method: "PATCH", body });
        toast("Evento atualizado");
      } else {
        await api("/host/events", { method: "POST", body });
        toast("Evento publicado");
      }
      showSection("list");
      loadEvents();
    } catch (err) {
      let msg = "Não foi possível guardar.";
      if (err.message === "api_offline") msg = "API offline — faz deploy do Worker.";
      else if (err.message === "validation") msg = "Campos inválidos: " + ((err.data && err.data.fields) || []).join(", ");
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    }
  }

  async function onFlyerPicked(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!apiOnline()) {
      toast("API offline — não é possível enviar flyer.");
      return;
    }
    if (!token) {
      toast("Sessão expirada — entra de novo.");
      return;
    }
    try {
      toast("A carregar flyer…");
      const sign = await api("/upload/sign", { method: "POST", body: { folder: "metatron/flyers" } });
      if (!sign.apiKey || !sign.signature || !sign.timestamp) {
        throw new Error("cloudinary_not_configured");
      }
      // Authenticated upload — do NOT send upload_preset.
      const fd = new FormData();
      fd.append("file", file);
      fd.append("api_key", sign.apiKey);
      fd.append("timestamp", String(sign.timestamp));
      fd.append("signature", sign.signature);
      fd.append("folder", sign.folder || "metatron/flyers");

      const cloud = sign.cloudName || (M.CLOUDINARY && M.CLOUDINARY.cloudName) || "wnsywpbl";
      const up = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
        method: "POST",
        body: fd,
      });
      const result = await up.json().catch(() => ({}));
      if (!up.ok || !result.secure_url) {
        const detail =
          (result.error && (result.error.message || result.error)) ||
          "upload_failed_" + up.status;
        throw new Error(String(detail));
      }
      $("ev-flyer-url").value = result.secure_url;
      const prev = $("ev-flyer-preview");
      prev.src = result.secure_url;
      prev.classList.remove("hidden");
      toast("Flyer carregado");
    } catch (err) {
      console.warn("flyer upload", err);
      const msg = (err && err.message) || "";
      if (msg === "unauthorized" || err.status === 401) toast("Sessão expirada — entra de novo.");
      else if (msg === "cloudinary_not_configured")
        toast("Cloudinary não configurado no Worker (secrets em falta).");
      else if (/signature|Invalid/i.test(msg)) toast("Assinatura Cloudinary inválida — redeploy Worker.");
      else if (msg && msg.length < 80) toast("Flyer: " + msg);
      else toast("Falha no upload do flyer");
    }
  }

  // ─── profile ─────────────────────────────────────────────
  function fillProfile() {
    if (!me) return;
    $("pf-name").value = me.name || "";
    $("pf-email").value = me.email || "";
    $("pf-wa").value = me.whatsapp || "";
    $("pf-phone").value = me.phone || "";
    $("pf-username").textContent = "Username: " + (me.username || "");
  }

  async function changePassword(e) {
    e.preventDefault();
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: {
          currentPassword: $("pf-cur-pw").value,
          newPassword: $("pf-new-pw").value,
        },
      });
      $("pf-cur-pw").value = "";
      $("pf-new-pw").value = "";
      toast("Password alterada");
    } catch (err) {
      if (err.message === "invalid_credentials") toast("Password actual incorrecta");
      else toast("Não foi possível alterar a password");
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    try {
      const data = await api("/host/me", {
        method: "PATCH",
        body: {
          name: $("pf-name").value.trim(),
          email: $("pf-email").value.trim(),
          whatsapp: $("pf-wa").value.trim(),
          phone: $("pf-phone").value.trim(),
        },
      });
      me = { ...me, ...data };
      $("host-label").textContent = me.name || me.username;
      toast("Perfil guardado");
    } catch {
      toast("Falha ao guardar perfil");
    }
  }

  // ─── helpers ─────────────────────────────────────────────
  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 3000);
  }

  function toLocalInput(d) {
    if (!(d instanceof Date) || isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      "T" +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function formatWhen(iso) {
    try {
      return new Date(iso).toLocaleString("pt-PT", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
