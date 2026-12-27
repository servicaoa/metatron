/**
 * Metatron public map — Phase 2
 * Leaflet + catalog poll + filters + card + RSVP + promo + safety
 */
(function () {
  const M = window.Metatron || {};
  const API_BASE = M.API_BASE || "";
  const CATALOG_URL = API_BASE + "/catalog";
  const POLL_MS = 30000;
  const SAFETY_MS = 10000;
  const PROMO_ROTATE_MS = 12000;
  const ANUNCIE_ROTATE_MS = 20000;
  const LIVE_VIEWERS_WINDOW_MS = 10 * 60 * 1000; // 10 min — same number for all visitors in window
  /** Brand slides first, then generic organizer + business. Each 20s. */
  const ANUNCIE_SLIDES = [
    {
      logo: "images/ads/buzios.jpg",
      text: "La Casa de Ferro — ginásio + natação (piscina aquecida) · Benfica / Kifica",
      href: "https://www.buzioshealthclub.com/",
      external: true,
    },
    {
      logo: "images/ads/achados.jpeg",
      text: "Achados AO — plataforma angolana de perdidos e achados",
      href: "https://achados.ao/",
      external: true,
    },
    {
      logo: "images/ads/wakanda.jpg",
      text: "Wakanda Training — CrossFit, Hyrox, musculação · Benfica, Luanda",
      href: "https://wakandatraining.com/",
      external: true,
    },
    {
      logo: "images/ads/workersdev.png",
      text: "Workers Dev — precisa de um website? Já estamos a criar o seu",
      href: "https://workersdevangola.pages.dev/",
      external: true,
    },
    {
      logo: null,
      text: "Organizador? Destaque o seu evento no mapa e ganhe mais visibilidade.",
      href: "anunciar.html",
      external: false,
    },
    {
      logo: null,
      text: "Você tem um negócio? Coloque a sua marca aqui — lojas, serviços, entregas. Quem procura festas em Angola já está a ver este espaço.",
      href: "anunciar.html",
      external: false,
    },
  ];

  const ANGOLA_BOUNDS = [
    [-18.2, 11.5],
    [-4.3, 24.2],
  ];
  /** Soft pan limit — a bit outside Angola */
  const MAP_MAX_BOUNDS = [
    [-19.5, 10.0],
    [-3.2, 25.5],
  ];

  const PLACES = [
    { name: "Angola (todo o país)", bounds: ANGOLA_BOUNDS },
    { name: "Luanda", center: [-8.8383, 13.2344], zoom: 11 },
    { name: "Benguela", center: [-12.5763, 13.4055], zoom: 12 },
    { name: "Huambo", center: [-12.7761, 15.7393], zoom: 12 },
    { name: "Lubango (Huíla)", center: [-14.9172, 13.4925], zoom: 12 },
    { name: "Cabinda", center: [-5.55, 12.2], zoom: 11 },
    { name: "Namibe", center: [-15.1961, 12.1522], zoom: 12 },
    { name: "Malanje", center: [-9.5402, 16.341], zoom: 12 },
    { name: "Uíge", center: [-7.6087, 15.0613], zoom: 12 },
  ];

  const STATUS_LABEL = {
    available: "Bilhetes disponíveis",
    urgent: "Começa em breve",
    live: "A decorrer",
    closed: "Bilhetes esgotados",
  };

  /** Client-side pinState — defence when catalog cache was built hours ago. */
  function derivePinStateClient(ev, now = Date.now()) {
    const start = Date.parse(ev.startAt);
    const end = Date.parse(ev.endAt);
    if (Number.isFinite(start) && Number.isFinite(end) && now >= start && now <= end) {
      return "live";
    }
    if (ev.ticketStatus === "sold_out") return "closed";
    if (ev.ticketStatus === "urgent") return "urgent";
    if (Number.isFinite(start) && start - now <= 2 * 60 * 60 * 1000 && start > now) {
      return "urgent";
    }
    if (Number.isFinite(end) && now > end) return "closed";
    return "available";
  }

  let map;
  let markersLayer;
  let allEvents = [];
  let promoSlots = [];
  let selectedId = null;
  let promoIndex = 0;
  let promoTimer = null;
  let safetyTimer = null;
  let anuncieIndex = 0;
  let anuncieTimer = null;
  let catalogLoadedOnce = false;
  let lastUpdatedAt = null;

  const filters = {
    when: "any",
    state: "any",
    categories: new Set(),
    lateOnly: false,
  };

  // ─── boot ───────────────────────────────────────────────
  document.addEventListener("DOMContentLoaded", () => {
    try {
      initMap();
    } catch (err) {
      console.error("Metatron map init failed", err);
    }
    initUI();
    buildCategoryChips();
    buildGotoList();
    loadCatalog();
    setInterval(loadCatalog, POLL_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        loadCatalog();
        refreshLiveViewers();
      }
    });
    startLiveViewersClock();
    startSafetyTimer();
    syncBottomInset();
    window.addEventListener("resize", syncBottomInset);
  });

  function initMap() {
    const bounds = L.latLngBounds(ANGOLA_BOUNDS[0], ANGOLA_BOUNDS[1]);
    const maxBounds = L.latLngBounds(MAP_MAX_BOUNDS[0], MAP_MAX_BOUNDS[1]);
    map = L.map("map", {
      zoomControl: false,
      attributionControl: false,
      maxBounds,
      maxBoundsViscosity: 0.6,
      minZoom: 6,
      maxZoom: 18,
      // Avoid world-wrap / duplicate-world glitches when zooming out
      worldCopyJump: false,
    }).fitBounds(bounds, { padding: [24, 24], maxZoom: 7 });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "",
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);
    map.on("click", () => closeCard());
    // Reposition card only when gesture ends — continuous move/zoom was janking the map
    map.on("moveend", onMapMoveEnd);
    map.on("zoomend", onMapMoveEnd);
    // Leaflet often mis-sizes if layout is not final at init — fix after paint
    requestAnimationFrame(() => {
      try {
        map.invalidateSize({ animate: false });
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 7 });
      } catch {
        /* ignore */
      }
    });
    window.addEventListener("resize", () => {
      try {
        map.invalidateSize({ animate: false });
        onMapMoveEnd();
      } catch {
        /* ignore */
      }
    });
  }

  function onMapMoveEnd() {
    if (!selectedId) return;
    const ev = allEvents.find((e) => e.id === selectedId);
    if (ev) positionCardAbovePin(ev);
  }

  function refreshMapSize() {
    if (!map) return;
    try {
      map.invalidateSize({ animate: false });
    } catch {
      /* ignore */
    }
  }

  function syncBottomInset() {
    const slot = document.getElementById("bottom-slot");
    const h = slot ? Math.max(slot.offsetHeight, 52) : 52;
    document.documentElement.style.setProperty("--bottom-h", h + "px");
  }

  function initUI() {
    const $ = (id) => document.getElementById(id);

    $("menu-btn")?.addEventListener("click", openDrawer);
    $("drawer-close")?.addEventListener("click", closeDrawer);
    $("drawer-backdrop")?.addEventListener("click", closeDrawer);
    $("drawer-safety")?.addEventListener("click", () => {
      closeDrawer();
      showSafety();
    });

    $("btn-filters")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openPanel("filters-panel");
    });
    $("filters-close")?.addEventListener("click", () => closePanel("filters-panel"));
    $("filters-reset")?.addEventListener("click", resetFilters);
    $("filter-late")?.addEventListener("change", () => {
      filters.lateOnly = Boolean(document.getElementById("filter-late")?.checked);
      updateFilterBadge();
      renderMarkers();
    });

    $("btn-goto")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openPanel("goto-panel");
    });
    $("goto-close")?.addEventListener("click", () => closePanel("goto-panel"));

    $("card-close")?.addEventListener("click", closeCard);
    $("card-rsvp")?.addEventListener("click", () => {
      const ev = allEvents.find((e) => e.id === selectedId);
      if (ev) openDetail(ev, true);
    });
    $("card-more")?.addEventListener("click", () => {
      const ev = allEvents.find((e) => e.id === selectedId);
      if (ev) openDetail(ev, false);
    });
    $("card-report")?.addEventListener("click", reportSelected);
    $("card-flyer-btn")?.addEventListener("click", () => {
      const img = $("card-flyer");
      if (img && img.getAttribute("src")) openLightbox(img.src);
    });

    // X always closes detail without confirm (clears typed fields via re-open)
    $("detail-close")?.addEventListener("click", () => closeDetail({ force: true }));
    $("lightbox-close")?.addEventListener("click", closeLightbox);
    $("lightbox")?.addEventListener("click", (e) => {
      if (e.target.id === "lightbox") closeLightbox();
    });

    $("confirm-yes")?.addEventListener("click", () => resolveConfirm(true));
    $("confirm-no")?.addEventListener("click", () => resolveConfirm(false));

    $("safety-close")?.addEventListener("click", hideSafety);
    $("promo-cta")?.addEventListener("click", () => {
      const slot = promoSlots[promoIndex];
      if (!slot) return;
      const ev = allEvents.find((e) => e.id === slot.eventId);
      if (ev && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
        map.setView([ev.lat, ev.lng], 14);
        openCard(ev);
      }
    });
    $("anuncie-bar")?.addEventListener("click", onAnuncieBarClick);

    // Outside tap closes panels / card / detail (detail may confirm if dirty)
    document.addEventListener("pointerdown", onOutsidePointerDown, true);

    // chip exclusive groups — apply immediately
    bindChipGroup("filter-when", "when", "data-when");
    bindChipGroup("filter-state", "state", "data-state");
  }

  function bindChipGroup(containerId, key, attr) {
    const root = document.getElementById(containerId);
    if (!root) return;
    root.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      root.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      filters[key] = btn.getAttribute(attr);
      updateFilterBadge();
      renderMarkers();
    });
  }

  function buildCategoryChips() {
    const root = document.getElementById("filter-category");
    if (!root) return;
    root.innerHTML = "";
    (M.CATEGORIES || []).forEach((cat) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = cat;
      b.dataset.cat = cat;
      b.addEventListener("click", () => {
        if (filters.categories.has(cat)) {
          filters.categories.delete(cat);
          b.classList.remove("active");
        } else {
          filters.categories.add(cat);
          b.classList.add("active");
        }
        updateFilterBadge();
        renderMarkers();
      });
      root.appendChild(b);
    });
  }

  /** Count every non-default filter chip (when + state + each category + late). */
  function activeFilterCount() {
    let n = 0;
    if (filters.when && filters.when !== "any") n += 1;
    if (filters.state && filters.state !== "any") n += 1;
    n += filters.categories.size;
    const lateChecked = Boolean(document.getElementById("filter-late")?.checked);
    if (filters.lateOnly || lateChecked) n += 1;
    return n;
  }

  function updateFilterBadge() {
    const badge = document.getElementById("filter-badge");
    const btn = document.getElementById("btn-filters");
    if (!badge) return;
    const n = activeFilterCount();
    if (n > 0) {
      badge.textContent = String(n);
      badge.classList.remove("hidden");
      badge.setAttribute("aria-hidden", "false");
      if (btn) btn.setAttribute("aria-label", "Filtros, " + n + " ativo" + (n === 1 ? "" : "s"));
    } else {
      badge.textContent = "0";
      badge.classList.add("hidden");
      badge.setAttribute("aria-hidden", "true");
      if (btn) btn.setAttribute("aria-label", "Filtros");
    }
  }

  function buildGotoList() {
    const root = document.getElementById("goto-list");
    if (!root) return;
    root.innerHTML = "";
    PLACES.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "goto-item";
      b.textContent = p.name;
      b.addEventListener("click", () => {
        closePanel("goto-panel");
        showMapLoading();
        if (p.bounds) {
          map.fitBounds(L.latLngBounds(p.bounds[0], p.bounds[1]), {
            padding: [24, 24],
            maxZoom: 7,
          });
        } else {
          map.setView(p.center, p.zoom || 12);
        }
        waitForMapTilesThenHide();
      });
      root.appendChild(b);
    });
  }

  let mapLoadingTimer = null;
  function showMapLoading() {
    const el = document.getElementById("map-loading");
    if (!el) return;
    el.classList.remove("hidden");
    el.setAttribute("aria-hidden", "false");
  }
  function hideMapLoading() {
    const el = document.getElementById("map-loading");
    if (!el) return;
    el.classList.add("hidden");
    el.setAttribute("aria-hidden", "true");
    if (mapLoadingTimer) {
      clearTimeout(mapLoadingTimer);
      mapLoadingTimer = null;
    }
  }
  /** Full-map cover until tiles settle (or timeout on slow networks). */
  function waitForMapTilesThenHide() {
    if (mapLoadingTimer) clearTimeout(mapLoadingTimer);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      map.off("load", finish);
      map.off("moveend", onMoveEnd);
      // brief hold so tiles can paint
      mapLoadingTimer = setTimeout(hideMapLoading, 350);
    };
    const onMoveEnd = () => {
      // After pan/zoom ends, wait for Leaflet tile load or fallback
      map.once("load", finish);
      mapLoadingTimer = setTimeout(finish, 4500);
    };
    map.once("moveend", onMoveEnd);
    // Hard max so overlay never sticks
    mapLoadingTimer = setTimeout(finish, 6000);
  }

  // ─── catalog ─────────────────────────────────────────────
  async function loadCatalog() {
    if (!API_BASE || API_BASE.includes("example.workers.dev")) {
      if (!catalogLoadedOnce) {
        setCount("API offline");
        showLiveViewers(false);
        catalogLoadedOnce = true;
      }
      return;
    }
    try {
      const res = await fetch(CATALOG_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("catalog " + res.status);
      const data = await res.json();
      const now = Date.now();
      // Defence-in-depth: drop ended events and re-derive pinState (cache is not clock-aware).
      const nextEvents = (Array.isArray(data.events) ? data.events : [])
        .filter((ev) => {
          const end = Date.parse(ev.endAt);
          return Number.isFinite(end) && end >= now;
        })
        .map((ev) => ({
          ...ev,
          pinState: derivePinStateClient(ev, now),
        }));
      const liveIds = new Set(nextEvents.map((e) => e.id));
      const nextPromo = (Array.isArray(data.promo) ? data.promo : []).filter(
        (p) => p && liveIds.has(p.eventId)
      );
      const pinSig = (list) =>
        list
          .map((e) => e.id + ":" + (e.pinState || "") + ":" + (e.glowTier ?? ""))
          .sort()
          .join("|");
      const sameStamp = data.updatedAt && data.updatedAt === lastUpdatedAt && catalogLoadedOnce;
      const sameShape =
        sameStamp &&
        nextEvents.length === allEvents.length &&
        nextPromo.length === promoSlots.length &&
        pinSig(nextEvents) === pinSig(allEvents);
      if (sameShape) return;
      lastUpdatedAt = data.updatedAt || null;
      allEvents = nextEvents;
      promoSlots = nextPromo;
      catalogLoadedOnce = true;
      showLiveViewers(true);
      renderMarkers();
      updatePromo();
      // Keep open card/detail badges in sync when event flips to live
      if (selectedId) {
        const sel = allEvents.find((e) => e.id === selectedId);
        if (sel) {
          const card = document.getElementById("event-card");
          if (card && !card.classList.contains("hidden")) openCard(sel);
        }
      }
    } catch (err) {
      console.warn("catalog load failed", err);
      if (!catalogLoadedOnce) {
        setCount("Sem ligação");
        showLiveViewers(false);
        catalogLoadedOnce = true;
      }
    }
  }

  function resetFilters() {
    filters.when = "any";
    filters.state = "any";
    filters.categories.clear();
    filters.lateOnly = false;
    const late = document.getElementById("filter-late");
    if (late) late.checked = false;
    document.querySelectorAll("#filter-when .chip, #filter-state .chip").forEach((c, i) => {
      c.classList.toggle("active", i === 0);
    });
    document.querySelectorAll("#filter-category .chip").forEach((c) => c.classList.remove("active"));
    updateFilterBadge();
    renderMarkers();
  }

  function passesFilters(ev) {
    const now = Date.now();
    const start = Date.parse(ev.startAt);
    const end = Date.parse(ev.endAt);
    const state = ev.pinState || "available";

    // Public map: ended events never appear (server also filters; this is defence-in-depth).
    if (!Number.isFinite(end) || end < now) return false;

    if (filters.state !== "any" && state !== filters.state) return false;
    if (filters.lateOnly && !ev.lateEntry) return false;
    if (filters.categories.size && !filters.categories.has(ev.category)) return false;

    if (filters.when === "now") {
      if (!(Number.isFinite(start) && Number.isFinite(end) && now >= start && now <= end)) return false;
    } else if (filters.when === "today") {
      const d0 = new Date();
      d0.setHours(0, 0, 0, 0);
      const d1 = new Date(d0);
      d1.setDate(d1.getDate() + 1);
      if (!(Number.isFinite(start) && start < d1.getTime() && end > d0.getTime())) return false;
    } else if (filters.when === "weekend") {
      // next Sat–Sun window from today
      const d = new Date();
      const day = d.getDay();
      const toSat = (6 - day + 7) % 7;
      const sat = new Date(d);
      sat.setHours(0, 0, 0, 0);
      sat.setDate(sat.getDate() + toSat);
      const mon = new Date(sat);
      mon.setDate(mon.getDate() + 2);
      if (!(Number.isFinite(start) && start < mon.getTime() && end > sat.getTime())) return false;
    } else if (filters.when === "week") {
      const d0 = new Date();
      d0.setHours(0, 0, 0, 0);
      const d7 = new Date(d0);
      d7.setDate(d7.getDate() + 7);
      if (!(Number.isFinite(start) && start < d7.getTime() && end > d0.getTime())) return false;
    }
    return true;
  }

  function renderMarkers() {
    markersLayer.clearLayers();
    const visible = allEvents.filter(
      (ev) => Number.isFinite(ev.lat) && Number.isFinite(ev.lng) && passesFilters(ev)
    );
    visible.forEach((ev) => {
      const state = ev.pinState || "available";
      const isLive = state === "live";
      const tier = isLive ? Math.min(2, Math.max(0, Number(ev.glowTier) || 0)) : 0;
      const classes = ["pin-marker"];
      if (isLive) {
        classes.push("live");
        classes.push("glow-" + tier);
      }
      const icon = L.divIcon({
        className: "",
        html: `<div class="${classes.join(" ")}"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker([ev.lat, ev.lng], { icon, riseOnHover: true });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        openCard(ev);
      });
      markersLayer.addLayer(marker);
    });
    setCount(visible.length + " evento" + (visible.length === 1 ? "" : "s"));
  }

  function setCount(text) {
    const el = document.getElementById("event-count");
    if (el) el.textContent = text;
  }

  /** Deterministic live viewers for the current 10-min UTC window.
   *  Same window → same number for every visitor in Angola (21–252). */
  function liveViewersForWindow(nowMs) {
    const window = Math.floor((nowMs || Date.now()) / LIVE_VIEWERS_WINDOW_MS);
    // simple integer hash (stable across browsers)
    let h = window | 0;
    h = Math.imul((h >>> 16) ^ h, 0x45d9f3b);
    h = Math.imul((h >>> 16) ^ h, 0x45d9f3b);
    h = (h >>> 16) ^ h;
    return 21 + (Math.abs(h) % 232); // inclusive 21..252
  }

  function showLiveViewers(show) {
    const el = document.getElementById("live-viewers");
    if (!el) return;
    if (show) {
      el.classList.remove("hidden");
      refreshLiveViewers();
    } else {
      el.classList.add("hidden");
    }
  }

  function refreshLiveViewers() {
    const num = document.getElementById("live-viewers-num");
    if (num) num.textContent = String(liveViewersForWindow());
  }

  function startLiveViewersClock() {
    refreshLiveViewers();
    // Align next tick to the next 10-min boundary, then every 10 min
    const now = Date.now();
    const msIntoWindow = now % LIVE_VIEWERS_WINDOW_MS;
    const msToNext = LIVE_VIEWERS_WINDOW_MS - msIntoWindow;
    setTimeout(() => {
      refreshLiveViewers();
      setInterval(refreshLiveViewers, LIVE_VIEWERS_WINDOW_MS);
    }, msToNext + 50);
  }

  // ─── card / detail ───────────────────────────────────────
  function formatPriceInfo(raw) {
    if (!raw) return "";
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        return parsed
          .map((t) => {
            const label = (t.label || "Bilhete").trim();
            const amt = t.amount != null ? String(t.amount) : "";
            return amt ? label + ": " + amt + " Kz" : label;
          })
          .join(" · ");
      }
    } catch {
      /* plain text */
    }
    return String(raw);
  }

  function openCard(ev) {
    selectedId = ev.id;
    const state = ev.pinState || "available";
    const $ = (id) => document.getElementById(id);

    $("card-title").textContent = ev.title || "Evento";
    $("card-category").textContent = ev.category || "";
    const st = $("card-status");
    st.textContent = STATUS_LABEL[state] || state;
    st.className = "badge-status " + state;
    if (state === "live" && ev.ticketStatus === "sold_out") {
      st.textContent = "Esgotado · a decorrer";
    }

    $("card-meta").textContent = formatTimeRange(ev.startAt, ev.endAt);
    const place = [ev.venue, ev.neighborhood].filter(Boolean).join(" · ") || "Local no mapa";
    $("card-place").textContent = place;
    const priceText = formatPriceInfo(ev.priceInfo);
    $("card-price").textContent = priceText;
    $("card-price").classList.toggle("hidden", !priceText);
    // Optional public ticket count (only present when host enabled show)
    let ticketsEl = $("card-tickets");
    if (!ticketsEl) {
      ticketsEl = document.createElement("p");
      ticketsEl.id = "card-tickets";
      ticketsEl.className = "card-tickets hidden";
      $("card-price")?.parentNode?.insertBefore(ticketsEl, $("card-price")?.nextSibling || null);
    }
    if (ev.ticketsAvailable != null && Number.isFinite(Number(ev.ticketsAvailable))) {
      const n = Math.max(0, Math.floor(Number(ev.ticketsAvailable)));
      ticketsEl.textContent = n + " bilhete" + (n === 1 ? "" : "s");
      ticketsEl.classList.remove("hidden");
    } else {
      ticketsEl.textContent = "";
      ticketsEl.classList.add("hidden");
    }

    const flyer = $("card-flyer");
    const flyerBtn = $("card-flyer-btn");
    if (ev.flyerUrl) {
      flyer.src = ev.flyerUrl;
      flyerBtn.classList.remove("hidden");
    } else {
      flyer.removeAttribute("src");
      flyerBtn.classList.add("hidden");
    }

    const wa = $("card-wa");
    if (ev.contactWhatsapp) {
      wa.href = "https://wa.me/" + String(ev.contactWhatsapp).replace(/\D/g, "");
      wa.classList.remove("hidden");
    } else {
      wa.classList.add("hidden");
    }
    const call = $("card-call");
    if (ev.contactPhone) {
      call.href = "tel:+" + String(ev.contactPhone).replace(/\D/g, "");
      call.classList.remove("hidden");
    } else {
      call.classList.add("hidden");
    }

    const card = $("event-card");
    card.classList.remove("hidden");
    positionCardAbovePin(ev);
  }

  function positionCardAbovePin(ev) {
    const card = document.getElementById("event-card");
    if (!card || !map || !Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) {
      card?.classList.remove("card-anchored", "card-below");
      return;
    }
    const pt = map.latLngToContainerPoint([ev.lat, ev.lng]);
    const mapEl = document.getElementById("map");
    const mapRect = mapEl.getBoundingClientRect();
    const cardW = Math.min(22 * 16, window.innerWidth - 20);
    const cardH = card.offsetHeight || 200;
    const tipGap = 14; // space for pointy tip + pin clearance
    let left = mapRect.left + pt.x - cardW / 2;
    let top = mapRect.top + pt.y - cardH - tipGap; // above pin
    let below = false;
    left = Math.max(8, Math.min(left, window.innerWidth - cardW - 8));
    if (top < 56) {
      top = mapRect.top + pt.y + tipGap + 4; // flip below pin
      below = true;
    }
    // Tip X relative to card so the point aims at the pin even when edge-clamped
    const pinScreenX = mapRect.left + pt.x;
    let tipX = pinScreenX - left;
    tipX = Math.max(16, Math.min(tipX, cardW - 16));
    card.classList.add("card-anchored");
    card.classList.toggle("card-below", below);
    card.style.setProperty("--tip-x", tipX + "px");
    card.style.width = cardW + "px";
    card.style.left = left + "px";
    card.style.top = top + "px";
    card.style.bottom = "auto";
    card.style.transform = "none";
  }

  function closeCard() {
    selectedId = null;
    const card = document.getElementById("event-card");
    if (card) {
      card.classList.add("hidden");
      card.classList.remove("card-anchored", "card-below");
      card.style.left = "";
      card.style.top = "";
      card.style.bottom = "";
      card.style.width = "";
      card.style.transform = "";
      card.style.removeProperty("--tip-x");
    }
  }

  function openDetail(ev, focusRsvp) {
    const body = document.getElementById("detail-body");
    if (!body) return;
    const state = ev.pinState || "available";
    const flyer = ev.flyerUrl
      ? `<img class="flyer-lg" src="${escapeAttr(ev.flyerUrl)}" alt="Flyer" />`
      : "";
    body.innerHTML = `
      ${flyer}
      <div class="card-badges">
        <span class="badge-status ${state}">${escapeHtml(STATUS_LABEL[state] || state)}</span>
        <span class="badge-cat">${escapeHtml(ev.category || "")}</span>
      </div>
      <h2>${escapeHtml(ev.title || "")}</h2>
      <p class="card-meta">${escapeHtml(formatTimeRange(ev.startAt, ev.endAt))}</p>
      <p class="card-place">${escapeHtml([ev.venue, ev.neighborhood].filter(Boolean).join(" · "))}</p>
      ${ev.priceInfo ? `<p class="card-price">${escapeHtml(formatPriceInfo(ev.priceInfo))}</p>` : ""}
      ${
        ev.ticketsAvailable != null && Number.isFinite(Number(ev.ticketsAvailable))
          ? `<p class="card-tickets">${escapeHtml(
              Math.max(0, Math.floor(Number(ev.ticketsAvailable))) +
                " bilhete" +
                (Math.max(0, Math.floor(Number(ev.ticketsAvailable))) === 1 ? "" : "s")
            )}</p>`
          : ""
      }
      ${ev.lateEntry ? `<p class="card-meta">Entrada tardia permitida</p>` : ""}
      <p class="desc">${escapeHtml(ev.description || "Sem descrição.")}</p>
      <form class="rsvp-form" id="rsvp-form">
        <h3 style="margin:1rem 0 0.25rem;font-size:1rem">Confirmar presença</h3>
        <label>Nome</label>
        <input name="name" required autocomplete="name" />
        <label>Email</label>
        <input name="email" type="email" required autocomplete="email" />
        <label>Telefone / WhatsApp</label>
        <input name="phone" type="tel" required autocomplete="tel" />
        <p class="rsvp-note">O organizador vai contactar-te com os dados de pagamento.</p>
        <button type="submit" class="btn-primary">Confirmar presença</button>
      </form>
    `;
    // Desktop: sheet is a side panel — hide floating card to avoid dual UI fighting the map
    if (window.matchMedia("(min-width: 900px)").matches) {
      const card = document.getElementById("event-card");
      if (card) {
        card.classList.add("hidden");
        card.classList.remove("card-anchored", "card-below");
      }
    }
    document.getElementById("detail-sheet")?.classList.remove("hidden");
    requestAnimationFrame(refreshMapSize);
    const form = document.getElementById("rsvp-form");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      await submitRsvp(ev.id, {
        name: String(fd.get("name") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        phone: String(fd.get("phone") || "").trim(),
      });
    });
    if (focusRsvp) {
      setTimeout(() => form?.querySelector("input[name=name]")?.focus(), 100);
    }
  }

  function isDetailDirty() {
    const form = document.getElementById("rsvp-form");
    if (!form) return false;
    const name = String(form.querySelector('[name="name"]')?.value || "").trim();
    const email = String(form.querySelector('[name="email"]')?.value || "").trim();
    const phone = String(form.querySelector('[name="phone"]')?.value || "").trim();
    return Boolean(name || email || phone);
  }

  let confirmResolver = null;

  function showConfirmModal() {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      document.getElementById("confirm-modal")?.classList.remove("hidden");
    });
  }

  function resolveConfirm(yes) {
    document.getElementById("confirm-modal")?.classList.add("hidden");
    const r = confirmResolver;
    confirmResolver = null;
    if (r) r(Boolean(yes));
  }

  function isConfirmOpen() {
    const m = document.getElementById("confirm-modal");
    return m && !m.classList.contains("hidden");
  }

  async function closeDetail(opts) {
    const force = Boolean(opts && opts.force);
    const sheet = document.getElementById("detail-sheet");
    if (!sheet || sheet.classList.contains("hidden")) return;

    if (!force && isDetailDirty()) {
      const leave = await showConfirmModal();
      if (!leave) return;
    }

    sheet.classList.add("hidden");
    requestAnimationFrame(() => {
      refreshMapSize();
      // Restore floating card if pin still selected (mobile / after sheet close)
      if (selectedId) {
        const ev = allEvents.find((e) => e.id === selectedId);
        if (ev) {
          const card = document.getElementById("event-card");
          if (card) {
            card.classList.remove("hidden");
            positionCardAbovePin(ev);
          }
        }
      }
    });
  }

  function isPanelOpen(id) {
    const el = document.getElementById(id);
    return el && !el.classList.contains("hidden");
  }

  function isCardOpen() {
    const card = document.getElementById("event-card");
    return card && !card.classList.contains("hidden");
  }

  function onOutsidePointerDown(e) {
    if (isConfirmOpen()) {
      // clicks outside the dialog itself are ignored while modal is up
      if (!e.target.closest(".confirm-dialog")) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    const t = e.target;
    if (!(t instanceof Element)) return;

    // Don't treat tool buttons / panel chrome as outside
    if (
      t.closest("#btn-filters") ||
      t.closest("#btn-goto") ||
      t.closest("#filters-panel") ||
      t.closest("#goto-panel") ||
      t.closest("#event-card") ||
      t.closest("#detail-sheet") ||
      t.closest("#confirm-modal") ||
      t.closest("#drawer") ||
      t.closest("#drawer-backdrop") ||
      t.closest("#lightbox") ||
      t.closest(".leaflet-control")
    ) {
      return;
    }

    if (isPanelOpen("filters-panel")) closePanel("filters-panel");
    if (isPanelOpen("goto-panel")) closePanel("goto-panel");
    if (isPanelOpen("detail-sheet") || (document.getElementById("detail-sheet") && !document.getElementById("detail-sheet").classList.contains("hidden"))) {
      // async close may show modal
      closeDetail({ force: false });
      return;
    }
    if (isCardOpen()) closeCard();
  }

  async function submitRsvp(eventId, fields) {
    if (!API_BASE || API_BASE.includes("example.workers.dev")) {
      toast("API ainda não está ligada. Tenta mais tarde.");
      return;
    }
    try {
      const res = await fetch(API_BASE + "/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, ...fields }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "falhou");
      toast(data.message || "Presença confirmada.");
      closeDetail({ force: true });
      closeCard();
    } catch (err) {
      toast("Não foi possível confirmar. Tenta de novo.");
      console.warn(err);
    }
  }

  async function reportSelected() {
    if (!selectedId) return;
    const reason = window.prompt("Motivo do report (opcional):") || "";
    if (!API_BASE || API_BASE.includes("example.workers.dev")) {
      toast("API offline — report não enviado.");
      return;
    }
    try {
      await fetch(API_BASE + "/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "event", targetId: selectedId, reason }),
      });
      toast("Report enviado. Obrigado.");
    } catch {
      toast("Falha ao enviar report.");
    }
  }

  // ─── promo / safety / anuncie ─────────────────────────────
  function isSafetyVisible() {
    const s = document.getElementById("safety-banner");
    return s && !s.classList.contains("hidden");
  }

  function isPromoVisible() {
    const p = document.getElementById("promo-bar");
    return p && !p.classList.contains("hidden");
  }

  function applyAnuncieSlide() {
    const slide = ANUNCIE_SLIDES[anuncieIndex % ANUNCIE_SLIDES.length];
    if (!slide) return;
    const bar = document.getElementById("anuncie-bar");
    const msg = document.getElementById("anuncie-msg");
    const logo = document.getElementById("anuncie-logo");
    const tag = document.getElementById("anuncie-tag");
    const cta = document.getElementById("anuncie-cta");
    const isBrand = !!slide.logo;

    if (msg) msg.textContent = slide.text;

    if (logo) {
      if (isBrand) {
        logo.src = slide.logo;
        logo.alt = "";
        logo.classList.remove("hidden");
      } else {
        logo.removeAttribute("src");
        logo.classList.add("hidden");
      }
    }

    // Brands: logo + phrase only. Generic: ANUNCIE tag + Quero anunciar CTA.
    if (tag) tag.classList.toggle("hidden", isBrand);
    if (cta) {
      cta.classList.toggle("hidden", isBrand);
      cta.href = slide.href || "anunciar.html";
    }

    if (bar) {
      bar.dataset.href = slide.href;
      bar.dataset.external = slide.external ? "1" : "0";
      bar.classList.toggle("is-brand", isBrand);
    }
  }

  function onAnuncieBarClick(e) {
    // Let the CTA <a> handle its own navigation
    if (e.target.closest && e.target.closest("#anuncie-cta")) return;
    const bar = e.currentTarget;
    const href = bar.dataset.href;
    if (!href) return;
    const external = bar.dataset.external === "1";
    if (external) {
      e.preventDefault();
      window.open(href, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = href;
    }
  }

  function startAnuncieRotate() {
    if (anuncieTimer) return;
    anuncieTimer = setInterval(() => {
      anuncieIndex = (anuncieIndex + 1) % ANUNCIE_SLIDES.length;
      applyAnuncieSlide();
      syncBottomInset();
    }, ANUNCIE_ROTATE_MS);
  }

  function stopAnuncieRotate() {
    if (anuncieTimer) {
      clearInterval(anuncieTimer);
      anuncieTimer = null;
    }
  }

  function hideAnuncie() {
    document.getElementById("anuncie-bar")?.classList.add("hidden");
    stopAnuncieRotate();
  }

  /** Show anuncie only when safety is gone and no paid promo is up. */
  function showAnuncieIfAllowed() {
    if (isSafetyVisible() || isPromoVisible()) {
      hideAnuncie();
      return;
    }
    const bar = document.getElementById("anuncie-bar");
    if (!bar) return;
    applyAnuncieSlide();
    bar.classList.remove("hidden");
    startAnuncieRotate();
    syncBottomInset();
  }

  function updatePromo() {
    if (promoTimer) {
      clearInterval(promoTimer);
      promoTimer = null;
    }
    if (!promoSlots.length) {
      const bar = document.getElementById("promo-bar");
      if (bar) bar.classList.add("hidden");
      // safety gone + no promo → fall back to anuncie
      if (!isSafetyVisible()) showAnuncieIfAllowed();
      return;
    }
    promoIndex = 0;
    showPromoSlot();
    promoTimer = setInterval(() => {
      promoIndex = (promoIndex + 1) % promoSlots.length;
      showPromoSlot();
    }, PROMO_ROTATE_MS);
  }

  function showPromoSlot() {
    const slot = promoSlots[promoIndex];
    const bar = document.getElementById("promo-bar");
    if (!slot || !bar) return;
    if (isSafetyVisible()) return;
    document.getElementById("promo-title").textContent = slot.title || "Evento em destaque";
    document.getElementById("promo-sub").textContent = "Toque para ver no mapa";
    const thumb = document.getElementById("promo-thumb");
    if (slot.flyerUrl) {
      thumb.src = slot.flyerUrl;
      thumb.classList.remove("hidden");
    } else {
      thumb.classList.add("hidden");
    }
    // paid promo wins over anuncie
    hideAnuncie();
    bar.classList.remove("hidden");
    syncBottomInset();
  }

  function startSafetyTimer() {
    safetyTimer = setTimeout(hideSafety, SAFETY_MS);
  }

  function hideSafety() {
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    document.getElementById("safety-banner")?.classList.add("hidden");
    if (promoSlots.length) {
      showPromoSlot();
    } else {
      showAnuncieIfAllowed();
    }
    syncBottomInset();
  }

  function showSafety() {
    document.getElementById("promo-bar")?.classList.add("hidden");
    hideAnuncie();
    const s = document.getElementById("safety-banner");
    s?.classList.remove("hidden");
    if (safetyTimer) clearTimeout(safetyTimer);
    safetyTimer = setTimeout(hideSafety, SAFETY_MS);
    syncBottomInset();
  }

  // ─── chrome helpers ──────────────────────────────────────
  function openDrawer() {
    document.getElementById("drawer")?.classList.remove("hidden");
    document.getElementById("drawer-backdrop")?.classList.remove("hidden");
    document.getElementById("drawer")?.setAttribute("aria-hidden", "false");
  }
  function closeDrawer() {
    document.getElementById("drawer")?.classList.add("hidden");
    document.getElementById("drawer-backdrop")?.classList.add("hidden");
    document.getElementById("drawer")?.setAttribute("aria-hidden", "true");
  }
  function openPanel(id) {
    closePanel("filters-panel");
    closePanel("goto-panel");
    const el = document.getElementById(id);
    el?.classList.remove("hidden");
    el?.setAttribute("aria-hidden", "false");
  }
  function closePanel(id) {
    const el = document.getElementById(id);
    el?.classList.add("hidden");
    el?.setAttribute("aria-hidden", "true");
  }
  function openLightbox(src) {
    const img = document.getElementById("lightbox-img");
    if (img) img.src = src;
    document.getElementById("lightbox")?.classList.remove("hidden");
  }
  function closeLightbox() {
    document.getElementById("lightbox")?.classList.add("hidden");
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 3200);
  }

  function formatTimeRange(startAt, endAt) {
    try {
      const s = new Date(startAt);
      const e = new Date(endAt);
      const opts = { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" };
      return s.toLocaleString("pt-PT", opts) + " → " + e.toLocaleString("pt-PT", opts);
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
  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }
})();
