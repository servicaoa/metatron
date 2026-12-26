/**
 * Metatron PWA install helpers (Phase 5).
 * - Chromium: capture beforeinstallprompt; trigger from drawer button
 * - iOS: guided sheet (Add to Home Screen)
 * PT copy only.
 */
(function () {
  let deferredPrompt = null;
  const isIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  function $(id) {
    return document.getElementById(id);
  }

  function ensureIosSheet() {
    if ($("ios-install-sheet")) return;
    const sheet = document.createElement("div");
    sheet.id = "ios-install-sheet";
    sheet.className = "ios-install-sheet hidden";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "ios-install-title");
    sheet.innerHTML =
      '<div class="ios-install-card">' +
      '<button type="button" class="ios-install-close" id="ios-install-close" aria-label="Fechar">×</button>' +
      '<h2 id="ios-install-title">Instalar Metatron</h2>' +
      "<ol>" +
      "<li>Toca no botão <strong>Partilhar</strong> <span aria-hidden=\"true\">⎋</span> na barra do Safari.</li>" +
      "<li>Desliza e escolhe <strong>Adicionar ao ecrã principal</strong>.</li>" +
      "<li>Confirma com <strong>Adicionar</strong>.</li>" +
      "</ol>" +
      '<p class="ios-install-note">Disponível no Safari em iPhone e iPad.</p>' +
      "</div>";
    document.body.appendChild(sheet);
    $("ios-install-close")?.addEventListener("click", closeIosSheet);
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) closeIosSheet();
    });
  }

  function openIosSheet() {
    ensureIosSheet();
    $("ios-install-sheet")?.classList.remove("hidden");
  }

  function closeIosSheet() {
    $("ios-install-sheet")?.classList.add("hidden");
  }

  function setInstallVisibility() {
    const btn = $("drawer-install");
    if (!btn) return;
    if (isStandalone) {
      btn.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");
  }

  async function onInstallClick(e) {
    e.preventDefault();
    const drawer = $("drawer");
    const backdrop = $("drawer-backdrop");
    if (drawer) {
      drawer.classList.add("hidden");
      drawer.setAttribute("aria-hidden", "true");
    }
    backdrop?.classList.add("hidden");

    if (isIos) {
      openIosSheet();
      return;
    }

    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (_) {
        /* ignore */
      }
      deferredPrompt = null;
      setInstallVisibility();
      return;
    }

    // Unsupported or already dismissed — soft message via toast if present
    const toast = $("toast");
    if (toast) {
      toast.textContent =
        "Para instalar, usa o menu do browser (Instalar aplicação / Adicionar ao ecrã inicial).";
      toast.classList.remove("hidden");
      setTimeout(() => toast.classList.add("hidden"), 4000);
    }
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        // Aggressive: if a waiting worker exists, activate it
        if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              // New version ready — claim on next navigation via skipWaiting already in SW
            }
          });
        });
      })
      .catch(() => {
        /* offline or path issue — non-fatal */
      });

    // Reload when controller changes after skipWaiting (aggressive)
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    setInstallVisibility();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setInstallVisibility();
  });

  document.addEventListener("DOMContentLoaded", () => {
    setInstallVisibility();
    $("drawer-install")?.addEventListener("click", onInstallClick);
    registerServiceWorker();
  });
})();
