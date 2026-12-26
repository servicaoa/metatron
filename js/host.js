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

  function bindAuth() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const which = tab.dataset.tab;
        $("form-login").classList.toggle("hidden", which !== "login");
        $("form-register").classList.toggle("hidden", which !== "register");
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
        username: String(fd.get("username") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        password: String(fd.get("password") || ""),
        whatsapp: String(fd.get("whatsapp") || ""),
        phone: String(fd.get("phone") || ""),
        remember: fd.get("remember") === "on",
      });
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
      else authError("Credenciais inválidas.");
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
    document.querySelectorAll(".host-nav-btn[data-view]").forEach((btn) => {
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
    $("ev-flyer-file")?.addEventListener("change", onFlyerPicked);
  }

  function showSection(name) {
    ["list", "form", "rsvps", "profile"].forEach((n) => {
      $("sec-" + n)?.classList.toggle("hidden", n !== name);
    });
    document.querySelectorAll(".host-nav-btn[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === name || (name === "form" && btn.dataset.view === "form"));
    });
    if (name === "form") {
      setTimeout(initPinMap, 50);
    }
    if (name === "profile") fillProfile();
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
    $("ev-price").value = ev.priceInfo || "";
    $("ev-ticket").value = ev.ticketStatus || "available";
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
      priceInfo: $("ev-price").value.trim(),
      ticketStatus: $("ev-ticket").value,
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
    try {
      const sign = await api("/upload/sign", { method: "POST", body: { folder: "metatron/flyers" } });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("api_key", sign.apiKey);
      fd.append("timestamp", sign.timestamp);
      fd.append("signature", sign.signature);
      fd.append("folder", sign.folder);
      // preset is signed mode; Cloudinary may also accept upload_preset
      if (sign.preset) fd.append("upload_preset", sign.preset);

      const cloud = sign.cloudName || (M.CLOUDINARY && M.CLOUDINARY.cloudName) || "wnsywpbl";
      const up = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
        method: "POST",
        body: fd,
      });
      const result = await up.json();
      if (!up.ok || !result.secure_url) throw new Error(result.error?.message || "upload_failed");
      $("ev-flyer-url").value = result.secure_url;
      const prev = $("ev-flyer-preview");
      prev.src = result.secure_url;
      prev.classList.remove("hidden");
      toast("Flyer carregado");
    } catch (err) {
      console.warn(err);
      toast("Falha no upload do flyer");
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
