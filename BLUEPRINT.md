# Metatron — Blueprint

Live map of events in Angola. Map is the product.

**Live:** https://metatronangola.pages.dev  
**Updated:** 2026-12-27 (purple pins · glow tiers · immediate filters · ticket inventory · SW v5-4-pins)


## Documentation rule

**AI free tier:** sessions can end at any time. Docs are continuity between chats.

After every important change, update **STATUS.md**, **HANDOFF.md**, **README.md**, and **BLUEPRINT.md** in the same change. STATUS is the single source of truth for was / is / next. HANDOFF is the cold-start entry for a new AI.

## Product decisions (locked)

| Decision | Choice |
|----------|--------|
| Identity | New app **Metatron** (not a Tem Gelo mode) |
| Folder | `artifacts/metatron/` separate from day one |
| Stack | Static + CF Pages + Worker + D1 + Leaflet + PWA + Cloudinary (free tier) |
| Tickets v1 | RSVP only (name, email, phone) → host sends payment details off-platform |
| Late entry | Host can allow entry while event is live |
| Promo bar | **Paid only**, single rotating slot 10–30s |
| Host onboarding | Active immediately (no pending approval gate) |
| Map default | Full Angola; user can “pull into” Luanda or other provinces |
| RSVP CTA | **Confirmar presença** |
| Live colour | **Electric** (distinct glow / pulse) — never confused with sold-out |
| Flyer | Thumbnail on card → lightbox |

### Categories (v1 curated)

- Réveillon  
- House party  
- Festival  
- Night party  
- Stand-up comedy  
- Brunch  
- Artes e teatro  
- Concerts  

Filters will use this list. Do not open “any category” without product approval.

### Colour system

**Map pins (2026-12-27):** every pin is **purple** (electric). Only **live** events pulse. Glow strength is a secret `glowTier` (0/1/2) derived from RSVP count (0–4 / 5–14 / 15+); raw counts are never public.

**Card / detail badges only:**

| State | Colour | Meaning |
|-------|--------|---------|
| Available | Green | Tickets / spots still open |
| Urgent | Amber | Selling out **or** starts within ~2h |
| Closed | Red | Sold out / no more entry (while event is still within its time window) |
| Live | Electric | Between start and end. If also sold out → badge “Esgotado · a decorrer” |

### Ended events (public map)

- **Rule:** as soon as `now > end_at`, the event **disappears** from the public map, catalog count, and paid promo bar.
- **Server:** `rebuildCatalog` only selects `e.end_at > now`; promo join requires the same. `handleCatalog` also runs `filterCatalogForPublic` so a stale `catalog_cache` cannot re-show ended pins.
- **Client:** `loadCatalog` + `passesFilters` drop ended events (defence-in-depth; applies even if “Quando = Qualquer data”).
- **Host portal + admin:** full history kept (including ended). No change to host list / admin event APIs.

### Filters (v1)

- **Quando:** Agora · Hoje · Este fim-de-semana · Esta semana · Qualquer data  
- **Estado:** Com bilhetes · A começar · A decorrer · Esgotado  
- **Categoria:** multi from list above  
- **Entrada:** Ainda aceita entrada (late entry)  
- **Apply model (2026-12-27):** chips and late checkbox apply **immediately** to the map. Only **Limpar** button remains (Aplicar removed). Outside tap closes the filters panel.
- **Filter badge:** still counts every non-default chip; updates on each toggle  

### Ticket inventory (host, manual)

- Host may set optional `tickets_available` (integer ≥ 0) and `show_ticket_count` (bool).
- Count does **not** auto-decrement on RSVP.
- Public map card/detail show “N bilhetes” only when host enabled show and value is set.
- Schema: migration `0003_ticket_inventory.sql`.

### Outside click / detail dirty

- Outside tap closes filters, goto, floating card, and detail sheet.
- Detail sheet with non-empty RSVP fields → in-app confirm modal; **X** closes without confirm.

### Map behaviour

- Default: whole Angola  
- Control: “Ir para Luanda” / other provinces (list TBD; start major provinces)  
- Clustering or slight offset when pins overlap (decide at Phase 2)  
- Paid amplify / extra exposure = later monetisation  
- **Bounds:** fit uses `ANGOLA_BOUNDS`; hard `maxBounds` is slightly padded (`MAP_MAX_BOUNDS`) with viscosity 0.6 so zoom-out does not rubber-band hard  
- **Tiles:** OSM with `noWrap: true` + bounds to avoid ocean seam/grid artifacts  
- **Card while panning/zooming:** reposition only on `moveend` / `zoomend` (not every frame — was janking desktop zoom)  
- **Desktop detail (≥900px):** opening the side sheet hides the floating pin card; closing the sheet restores it if a pin is still selected  

### Live viewers (social proof)

- Top bar under event count: `espectadores ao vivo: N`  
- **N** is deterministic from the current 10-minute UTC window (`Math.floor(Date.now() / 600000)` → stable hash → range **21–252**)  
- Same window → **identical number for every visitor** (no per-browser random, no Worker call)  
- Shown after successful catalog load; hidden on offline / API error  
- Clock aligns to window boundaries so all clients roll over together  
- Implementation: `js/app.js` (`liveViewersForWindow`, `startLiveViewersClock`); markup in `index.html` `#live-viewers`  

### Filter badge

- `#btn-filters` shows a numeric badge when any non-default filter is active  
- Count = every selected chip: `when` ≠ any + `state` ≠ any + each category + late-entry  
- Hidden when count is 0; updates on chip toggle, late checkbox, reset (immediate apply — no apply step)
  

### Ir para (province jump)

- On province select: full-map `#map-loading` cover (bg + pulsing `logo-mark.png` + “A carregar mapa…”)  
- Hides after Leaflet settle (`moveend` + `load`) or timeout (~4.5–6s) so slow OSM tiles never leave a black void  

### Host session boot

- If token in storage: **optimistic** `showApp()` before `/host/me` resolves — prevents login form flash on reload  
- On `/host/me` failure: clear token and `showAuth()`  

### UI stacking (chrome must never disappear under the map)

| Token | Value | Role |
|-------|-------|------|
| `--z-map` | 1 | `#map` / `.map-root` only |
| `--z-ui` | 1200 | top bar, legend, map-tools, bottom slot |
| `--z-panel` | 1400 | filters / goto drawers |
| `--z-card` | 1500 | event card |
| `--z-sheet` | 1600 | detail sheet |
| `--z-lightbox` | 1700 | flyer lightbox / install |

- `.map-root` uses `isolation: isolate` so Leaflet internal panes (marker ~600, popup ~700) cannot paint over chrome  
- `#map-loading` stays at z-index **2** (above map, below chrome)  
- After map init: `invalidateSize` + re-`fitBounds` on next frame; also on window resize  
- PWA cache version: `metatron-v5-3-zfix` in `sw.js` — bump on any chrome/layout CSS change  

### Card (compact)

- Title + category chip  
- Status badge (colour)  
- Time + neighbourhood / venue  
- Flyer thumbnail → lightbox  
- Primary: **Confirmar presença** / **Ver mais**  
- Secondary: WhatsApp / Ligar if published  
- Report  
- **Callout tip:** when anchored to a pin, CSS triangle points at the pin (Tem Gelo–style). Tip X tracks pin via `--tip-x`; flips with `.card-below` when card is under the pin  

### Detail

- Mobile: sheet or full page  
- Desktop: map left + panel right  
- Large flyer, description, start–end, late-entry rule  
- RSVP form → “O organizador vai contactar-te com os dados de pagamento”  

### Promo bar (paid event highlight)

- One paid slot at a time, 10–30s  
- Mini flyer + short line → tap = fly to pin + open card  
- When visible, **hides** the anuncie bar  

### Anuncie bar (bottom strip — not the paid promo)

- Shown after safety banner dismisses; hidden while paid promo is up  
- Rotates every **20s** (`ANUNCIE_SLIDES` in `js/app.js`):  
  - **Brand slides:** logo (36×36, `images/ads/`) + short phrase only — no ANUNCIE tag, no CTA button — tap whole bar → brand URL (new tab)  
  - **Generic slides:** **ANUNCIE** tag + phrase + **Quero anunciar** → `anunciar.html`  
- Current presentation brands: Búzios / La Casa de Ferro, Achados AO, Wakanda Training, Workers Dev (then organizer + business generics)  
- Bar max-height **64px**; no top border  

### Safety

- Safety banner alone first (~10s or dismiss) — not stacked with anuncie  
- Report event / report host  
- Admin can hide, suspend, delete  

## Stack

| Layer | Choice |
|-------|--------|
| Site | Cloudflare Pages (static HTML/CSS/JS) |
| API | Cloudflare Worker |
| DB | D1 |
| Media | Cloudinary authenticated uploads (cloud `wnsywpbl`, folder `metatron/flyers`) |
| Map | Leaflet + OSM |
| App shell | PWA |

No Node-only APIs in the Worker. No secrets in client bundles.


## PWA (Phase 5)

| Piece | Behaviour |
|-------|-----------|
| `sw.js` | Scope `/`. Network-first HTML (offline fallback). Cache-first CSS/JS/images/icons. **Never** cache `/api/*`, catalog, or `workers.dev`. Aggressive: `skipWaiting` + `clients.claim`; client reloads on `controllerchange`. |
| `manifest.json` | `standalone`, theme `#0a0a0f`, icons 192/512 PNG |
| Install | Drawer only. Chromium: `beforeinstallprompt`. iOS: guided “Adicionar ao ecrã principal” sheet. PT copy. |
| Icons | `icons/icon-180.png` (apple-touch), `icon-192.png`, `icon-512.png` |

## Folders

```
metatron/
├── README.md
├── BLUEPRINT.md
├── STATUS.md
├── HANDOFF.md
├── index.html          # Public map
├── host.html           # Host register / login / events / RSVPs
├── admin.html          # Moderate + promo slots + reports
├── manifest.json
├── sw.js
├── css/styles.css
├── js/
│   ├── shared.js       # API base, auth helpers, colours, categories
│   ├── app.js          # Map (Phase 2)
│   ├── host.js         # Host portal (Phase 3)
│   ├── admin.js        # Admin (Phase 4)
│   └── install.js      # PWA
├── icons/
├── images/
│   ├── logo-wordmark.png
│   ├── logo-mark.png
│   ├── logo-mark-white.png
│   └── ads/                 # Anuncie brand logos (buzios, achados, wakanda, workersdev)
└── worker/
    ├── index.js
    ├── wrangler.toml
    └── migrations/
        └── 0001_init.sql   # Phase 1
```

## Data model (Phase 1 target)

### hosts
id, username, email (optional), password_hash, password_salt, name, whatsapp, phone, status (`active` \| `banned`), created_at, updated_at

### events
id, host_id, title, category, description, lat, lng, neighborhood, venue, start_at, end_at,  
status (`available` \| `urgent` \| `sold_out` \| `live` \| `ended` — or derive live from times),  
late_entry (0/1), flyer_url, price_info, contact_whatsapp, contact_phone,  
created_at, updated_at

### rsvps
id, event_id, name, email, phone, created_at

### promo_slots
id, event_id, starts_at, ends_at, active, priority

### reports
id, target_type (`event` \| `host`), target_id, reason, reporter_info, created_at, resolved

### sessions
token, host_id, expires_at

### site_meta
key, value (texts, safety copy, images)

Optional later: `catalog_cache` single-row public payload (Tem Gelo strategy A).

## API surface (target)

| Method | Path | Auth |
|--------|------|------|
| GET | /catalog | public |
| POST | /rsvp | public |
| POST | /report | public |
| POST | /auth/register | public |
| POST | /auth/login | public |
| POST | /auth/logout | Bearer |
| GET/PATCH | /host/me | Bearer |
| CRUD | /host/events | Bearer |
| GET | /host/events/:id/rsvps | Bearer |
| Admin routes | /admin/* | admin password |

Auth: PBKDF2-SHA256 + Bearer session (same pattern as Tem Gelo).  
Admin password: Worker secret only; never commit real value.

## Cloudinary

- Cloud name: `wnsywpbl`  
- API Key / Secret: Worker secrets only (`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_CLOUD_NAME`)  
- **Upload mode (current):** authenticated signature — **no** `upload_preset`  
  1. Host calls `POST /upload/sign` with Bearer token and optional `{ folder }` (default `metatron/flyers`)  
  2. Worker signs `folder=…&timestamp=…` + API secret (SHA-1), returns `apiKey`, `timestamp`, `signature`, `folder`, `cloudName`  
  3. Host `POST`s to `https://api.cloudinary.com/v1_1/{cloud}/image/upload` with only: `file`, `api_key`, `timestamp`, `signature`, `folder`  
- Preset `metatron_signed` may still exist in the Cloudinary dashboard but is **not** used by app code (avoids signed-preset / eval-script edge cases)  
- Never put API secret in client JS, HTML, or git  

## Phases

| Phase | Scope |
|-------|--------|
| 0 | Scaffold, docs, logos — **done** |
| 1 | D1 schema, Worker API (auth, events, rsvp, catalog, admin, upload sign) — **done** |
| 2 | Public map, pins, card, lightbox, filters, promo bar, safety — **done** |
| 3 | Host portal (create/edit event, flyer, RSVP inbox) — **done** |
| 4 | Admin moderation + promo management — **done** |
| 5 | PWA polish, final docs |

## Edge cases

- No end time → reject or require duration  
- Overlapping pins → cluster or offset  
- Live + sold out → electric colour + clear badge  
- Host banned → events out of catalog  
- Missing flyer → placeholder  
- RSVP always stored; warn host if no contact published  

## Deploy (done)

1. D1 created — `database_id` in `worker/wrangler.toml`  
2. Migrations applied remote (`0001_init`, `0002_resets_ads`)  
3. Worker secrets set (`ADMIN_PASSWORD`, `CLOUDINARY_*`)  
4. Worker deployed: `https://metatron-api.antilopesao.workers.dev`  
5. Static site on Pages: `https://metatronangola.pages.dev`  
6. Smoke-tested: catalog, host auth routes, admin routes, anunciar, PWA assets  

Re-run only if something is broken; do not list this checklist as “next” in STATUS.  

## Relation to Tem Gelo

Reuse patterns only. Separate D1, Worker name, Pages project, and secrets. Do not share catalog or sessions.
