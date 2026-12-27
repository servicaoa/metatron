# Metatron — Handoff (read this first if you are a new AI)

**Last updated:** 2026-12-27 (ended events off public map; Angola-tighter bounds; noWrap revert)

## Free-tier continuity (mandatory)

This project is built on **AI free tier**. Sessions can end at any time (rate limits, context cuts, chat resets). There is no shared memory between chats.

**Every AI must:**
1. Treat `STATUS.md` as the single source of truth for **where we were, where we are, and what is next**.
2. Update docs **in the same change** as the work — never “I’ll document later.”
3. Before ending (or when limits may hit): leave STATUS, HANDOFF, README, and BLUEPRINT accurate enough that a cold AI can resume without guessing.

Files to keep in sync: `STATUS.md` · `HANDOFF.md` · `README.md` · `BLUEPRINT.md`.

## What this project is
**Metatron** — live map of events/parties in Angola. Map-first PWA. New app, completely separate from Tem Gelo.

Live site: `https://metatronangola.pages.dev`  
Worker: `https://metatron-api.antilopesao.workers.dev`

## Where the code lives
```
/home/workdir/artifacts/metatron/
```

Tem Gelo is a **sibling** at `/home/workdir/artifacts/temgelo/` — reuse patterns only, never mix runtimes or D1 databases.

## Current phase
**Live / stable.** Deploy finish is done (migration 0002 applied remotely, Worker + Pages published, secrets in use). Catalog, host auth, admin, anunciar, password-reset, and PWA are live.

**Demo seed (artifacts, not live until wrangler run):**
- File: `worker/seed-ticket-ao.sql`
- 18 events from ticket.ao that fit curated categories (Réveillon, Night party, Concerts, Festival, Artes e teatro)
- System host: `h_ticket_ao_import` / username `ticket-ao-import` / display “Importados”
- Flyers null; approximate pins; descriptions mark “Demo importado”; no ticket.ao links
- Apply: `npx wrangler d1 execute metatron --remote --file=seed-ticket-ao.sql` (from deploy machine)
- Remove: `DELETE FROM events WHERE host_id = 'h_ticket_ao_import';` + host row + `catalog_cache`

**Artifacts-only (not live until GitHub copy + Worker deploy + Pages):**
- **Ended events leave the public map:** as soon as `now > end_at`, event is excluded from `/catalog` and promo. Server: `rebuildCatalog` (`e.end_at > now`) + `filterCatalogForPublic` on serve (stale cache safe). Client: `loadCatalog` + `passesFilters`. Host portal + admin keep full history.
- Bottom-slot UX: safety alone first (~10s); anuncie after dismiss; anuncie hidden under paid promo
- Carousel 20s: 4 brands (logo + phrase, tap → brand URL) → generic organizer → generic business (ANUNCIE + Quero anunciar → anunciar.html)
- **Live viewers:** top-bar under event count — `espectadores ao vivo: N` (deterministic 21–252 from 10-min UTC window; identical for all visitors in the same window). Shown after catalog success; hidden on offline/API error.
- **Host reload:** if token exists, `showApp()` immediately then `bootSession()` — no login form flash (`js/host.js`)
- **Filter badge:** count every non-default chip on `#btn-filters` (when + state + each category + late)
- **Ir para:** `#map-loading` full cover with `images/logo-mark.png` pulse until map tiles settle
- **Card tip:** pointy end toward pin (`card-anchored` + `--tip-x` + optional `card-below`)
- **UI chrome z-fix:** `--z-ui: 1200` (above Leaflet marker/popup panes), `isolation: isolate` on `.map-root`, map-loading z=2, `map.invalidateSize` after init
- **SW cache:** `metatron-v5-3-zfix` (bump forces clients off stale mixed HTML/CSS)
- **Desktop map zoom:** reposition card only on moveend/zoomend; floating card hidden while detail sheet open (≥900px). Tile `noWrap`/`bounds` **reverted**. **Angola focus:** tighter `ANGOLA_BOUNDS`, `minZoom: 6`, `fitBounds` `{ maxZoom: 7, padding: 24 }`; `MAP_MAX_BOUNDS` a bit outside country + viscosity 0.6.
- Files: `index.html`, `js/app.js`, `js/host.js`, `css/styles.css`, `sw.js`, `images/ads/*`, `worker/index.js`

**Next:** (1) deploy Worker (`cd worker && npx wrangler deploy`) so catalog filter is live, (2) publish Pages for client filter, (3) optionally apply `seed-ticket-ao.sql` to live D1.

## Do not
- Put Cloudinary API Secret (or any secret) in client JS, HTML, wrangler.toml, or git.
- Send `upload_preset` on flyer upload — current flow is authenticated `file` + `api_key` + `timestamp` + `signature` + `folder` only.
- Merge this repo with Tem Gelo.
- Add a JS framework unless product complexity forces it later.
- Invent open event categories outside the curated list without product approval.
- Leave docs stale after a change (free-tier continuity breaks).
- List completed deploy steps as “next” — verify live before writing STATUS.

## Credentials (non-secret parts only)
| Service | Value |
|---------|--------|
| Cloudflare email | antilopesao@gmail.com |
| Cloudinary cloud name | wnsywpbl |
| Cloudinary upload | Authenticated sign (no preset); folder `metatron/flyers` |
| Cloudinary API Key | 912531786721936 (Worker env only) |
| Cloudinary API Secret | **Worker secret only** — never write to disk in this project |

## Logos / icons
- `images/logo-mark.png` — neon outline pin, transparent (primary mark)
- `images/logo-mark-white.png` — monochrome white mark (overlays)
- `images/logo-wordmark.png` — horizontal lockup: mark + electric gradient METATRON
- `icons/icon-source.png` — same as logo-mark (PWA source)
- `icons/icon-180.png`, `icon-192.png`, `icon-512.png` — PWA / apple-touch (dark plate)
- Legacy JPEGs kept for reference; UI uses PNGs


## Deploy path (artifacts vs GitHub)

Edits in `/home/workdir/artifacts/metatron/` are **not** live until copied into the GitHub deploy tree and published:

- Worker: copy `worker/index.js` → `npx wrangler deploy` from that repo’s `worker/`
- Static: copy HTML/CSS/JS → Cloudflare Pages publish for `metatronangola.pages.dev`

Always verify live after deploy. Flyer sign changes require both Worker **and** Pages (`js/host.js`).

## How to continue
1. Read `STATUS.md` (exact next task — start here).
2. Read `BLUEPRINT.md` (architecture, schema, colours, API).
3. Read `README.md` (quick orientation).
4. Implement only the task the user asked for.
5. **In the same change:** update STATUS + HANDOFF + README + BLUEPRINT so the next AI stays current.

## Stack reminder
Static HTML/CSS/JS · Cloudflare Pages · Worker · D1 · Leaflet · PWA · Cloudinary authenticated uploads. Free tier.
