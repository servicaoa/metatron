# Metatron — STATUS

**Updated:** 2026-12-27
**Phase:** Live / stable — deploy finish verified

> **Free-tier rule:** This file is the single source of truth for the next AI. Update it in the same change as any work. Sessions can end without warning.

## One-liner
PWA live on Cloudflare Pages + Worker + D1. Map, host portal, admin, anunciar, password-reset, and ads request flows are deployed and responding. Catalog returns only non-ended events (public map drops events after `end_at`). Top-bar shows deterministic “espectadores ao vivo” (21–252, same for all visitors per 10-min window).

## Done
- [x] Phase 0–3 (scaffold, schema/API, map, host)
- [x] Phase 4 admin
- [x] Phase 5 PWA (sw.js network-first HTML / never cache API, manifest, install drawer, icons)
- [x] UI polish: sidebars, map card, ANUNCIE bar, multi-price tiers, password toggles
- [x] Auth: register (email+phone), forgot / set-password / change-password, must_reset
- [x] Anunciar: public form → Worker → admin ads queue
- [x] Migration `0002_resets_ads.sql` (must_reset, password_reset_requests, ad_requests)
- [x] Cloudinary flyer upload: authenticated sign (folder+timestamp only) — **no** `upload_preset` (`worker/index.js` `handleUploadSign`, `js/host.js` `onFlyerPicked`)
- [x] **Deploy finish (verified live 2026-12-26):**
  - Worker `https://metatron-api.antilopesao.workers.dev` — `/health` → `{ok, hasDb:true}`
  - D1 binding live; migration-dependent routes return domain validation / auth errors (not 404 / schema errors)
  - Catalog serves events with flyer URLs + priceInfo JSON
  - Pages `https://metatronangola.pages.dev` — index / host / admin / anunciar / sw / manifest all reachable
  - Secrets in use (Cloudinary uploads working on live events)
- [x] **Demo seed SQL prepared (2026-12-27):** `worker/seed-ticket-ao.sql` — 18 ticket.ao events (curated categories only) + system host `ticket-ao-import` / “Importados”. Flyers null; approximate pins; no ticket.ao links. **Not applied to live D1 until you run wrangler.**
- [x] **Ended events leave the public map (2026-12-27):** `/catalog` excludes `end_at <= now` (rebuild + serve-time filter); promo slots for ended events dropped; client defence-in-depth in `passesFilters` + `loadCatalog`. Host portal + admin keep full history. Artifacts only until Worker + Pages publish.

## In progress
- None

## Live endpoints
- Site: `https://metatronangola.pages.dev`
- Worker: `https://metatron-api.antilopesao.workers.dev` (`/health` → hasDb:true)
- D1 id: `99a94a97-f99a-474b-8f6a-e94d7416975a` · binding `DB` · name `metatron`
- `API_BASE` in `js/shared.js` points at the live Worker

## Next task
1. **Apply demo seed** (if desired): from deploy machine with wrangler + D1 access:
   ```bash
   cd worker
   npx wrangler d1 execute metatron --remote --file=seed-ticket-ao.sql
   ```
   Then `curl https://metatron-api.antilopesao.workers.dev/catalog` (cache is deleted by the SQL so next GET rebuilds).
2. Otherwise: no queued product work beyond the pending Pages publish list below.

**Remove demo later:**
```sql
DELETE FROM events WHERE host_id = 'h_ticket_ao_import';
DELETE FROM hosts WHERE id = 'h_ticket_ao_import';
DELETE FROM catalog_cache WHERE id = 1;
```

**Pending deploy** (done in artifacts; not live until GitHub copy + Worker deploy + Pages):
- **Ended events off the public map:** `worker/index.js` `rebuildCatalog` (`e.end_at > now`), promo join same; `handleCatalog` + `filterCatalogForPublic` strip ended from cache; `js/app.js` client filter in `loadCatalog` / `passesFilters`. Host/admin unchanged.
- **Bottom slot:** safety alone first (~10s); then anuncie; anuncie hidden while paid `#promo-bar` is visible
- **Anuncie carousel** (`ANUNCIE_SLIDES` in `js/app.js`, 20s each, loops):
  1–4 brands (Búzios, Achados, Wakanda, Workers Dev) — logo 36×36 + phrase only; whole bar → brand URL (new tab)
  5–6 generic organizer + business — **ANUNCIE** tag + phrase + **Quero anunciar** → `anunciar.html`
- Bar max-height 64px, no border-top; logos in `images/ads/`
- **Live viewers (2026-12-27):** under top-bar event count — `espectadores ao vivo: N` (N = deterministic 21–252 from 10-min UTC window; same for every visitor). Shown after successful catalog; hidden on offline/API error.
- **Host login flash fix:** optimistic `showApp()` when token present on reload (`js/host.js`)
- **Filter badge:** `#filter-badge` on Filtros pill counts every active chip (when + state + each category + late); hidden when 0
- **Ir para loading:** full-map cover with logo-mark pulse until tiles settle / timeout (`#map-loading`)
- **Card tip:** pointy callout toward pin (CSS triangle + `--tip-x`; flips with `.card-below`)
- **UI chrome z-fix:** `--z-ui: 1200` (above Leaflet marker/popup panes), `isolation: isolate` on `.map-root`, map-loading z=2, SW `metatron-v5-3-zfix`, `map.invalidateSize` after init
- **Desktop map zoom fix:** card repositions only on `moveend`/`zoomend`; hide floating card when detail sheet open on desktop. **Tile `noWrap` + tile `bounds` reverted** (black frame on wide viewports). **Tighter Angola focus:** slight `ANGOLA_BOUNDS` tighten, `minZoom: 6`, `fitBounds` `{ maxZoom: 7, padding: 24 }`; `MAP_MAX_BOUNDS` a bit outside country + viscosity 0.6.
- Touched: `index.html`, `js/app.js`, `js/host.js`, `css/styles.css`, `sw.js`, `images/ads/*`, `worker/index.js`

When starting work: read this file + HANDOFF + BLUEPRINT, implement the asked task only, then update STATUS / HANDOFF / README / BLUEPRINT in the same change.


## Deploy path (critical)

Code in this workspace is:

`/home/workdir/artifacts/metatron/`

Production is deployed from the **GitHub** tree (e.g. local clone under `GitHub/metatron/`), not automatically from artifacts.

**After any Worker or static fix here:** copy the changed files into the GitHub deploy tree, then:

1. `cd worker && npx wrangler deploy`
2. Publish Cloudflare Pages (so `js/host.js` etc. update)
3. Hard-refresh the host page

If artifacts and GitHub diverge, live keeps the old behaviour. Flyer upload failures after a sign change usually mean the Worker or Pages still run the previous build.

## Security note
Admin password is **not** committed. User types it; stored in sessionStorage for the tab session. Worker secret `ADMIN_PASSWORD` is source of truth. No Cloudinary secret in client.

## Verify live (smoke)
```bash
curl -sS https://metatron-api.antilopesao.workers.dev/health
curl -sS https://metatron-api.antilopesao.workers.dev/catalog | head -c 200
curl -sS -o /dev/null -w "%{http_code}\n" https://metatronangola.pages.dev/
curl -sS -o /dev/null -w "%{http_code}\n" https://metatronangola.pages.dev/sw.js
# forgot / ads should validate body, not 404:
curl -sS -X POST https://metatron-api.antilopesao.workers.dev/auth/forgot -H "Content-Type: application/json" -d '{"username":"x"}'
curl -sS -X POST https://metatron-api.antilopesao.workers.dev/ads/request -H "Content-Type: application/json" -d '{"name":"x"}'
```

## History
| Date | Change |
|------|--------|
| 2026-12-26 | Phases 0–3 |
| 2026-12-26 | Phase 4: admin panel |
| 2026-12-26 | Phase 5: PWA (SW, manifest, install) |
| 2026-12-26 | Logo refinement: transparent PNGs, electric wordmark, white mono, PWA icons regenerated |
| 2026-12-26 | Docs: free-tier continuity rule (STATUS / HANDOFF / README / BLUEPRINT must stay current across AI chats) |
| 2026-12-26 | UI polish: sidebars, map card, ANUNCIE, multi-price, password reset + anunciar page + migration 0002 |
| 2026-12-26 | Fix map: bottom-slot layout, hide Leaflet attribution, SW cache v5-2, dynamic --bottom-h |
| 2026-12-26 | **Docs correction:** deploy finish (migration 0002 + Worker + Pages) confirmed live; removed from “next” |
| 2026-12-26 | Cloudinary: switch to authenticated upload (no `upload_preset`); docs + deploy-path note (artifacts ≠ GitHub) |
| 2026-12-26 | Bottom slot: safety-only first; anuncie after dismiss; 20s rotate organizer↔business; anuncie hidden under paid promo |
| 2026-12-26 | Anuncie brand carousel: Búzios, Achados, Wakanda, Workers Dev (logo+URL) then generic; bar max 64px |
| 2026-12-27 | Anuncie UX: brands = logo+phrase only (tap → brand URL); generic = ANUNCIE + Quero anunciar; no bar border |
| 2026-12-27 | Live viewers under event count: deterministic 21–252 per 10-min window (same for all visitors); hide on offline |
| 2026-12-27 | Host: no login flash on reload (optimistic showApp). Filters: active-count badge. Ir para: map loading cover with pin logo |
| 2026-12-27 | Event card: Tem Gelo–style pointy tip toward pin (`--tip-x`, `card-below` flip) |
| 2026-12-27 | UI chrome fix: --z-ui 1200 above Leaflet panes, map isolation, SW v5-3, invalidateSize |
| 2026-12-27 | Desktop map: end-only card reposition, padded maxBounds, card hides under detail sheet |
| 2026-12-27 | **Revert** tile `noWrap` + tile `bounds` (black frame / non-full-bleed on wide viewports); map-level maxBounds + viscosity 0.6 kept |
| 2026-12-27 | Map closer on Angola: tighter bounds, minZoom 6, fitBounds maxZoom 7; soft maxBounds just outside country |
| 2026-12-27 | **Ended events leave public map:** catalog + promo exclude `end_at <= now`; client defence-in-depth; host/admin keep history |
