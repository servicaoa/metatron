# Metatron

Live map of what’s happening in Angola — parties, concerts, réveillon, and more.

**Map first.** All pins are purple; live events pulse (glow strength is internal). Status colours appear on the card. Tap → card → confirm presence. Hosts publish in minutes. Promo bar is paid.

**Status:** Live / stable on Cloudflare Pages + Worker + D1. Artifacts may include pending publish (see STATUS.md).  
**Live URL:** https://metatronangola.pages.dev  
**Worker:** https://metatron-api.antilopesao.workers.dev  

Top bar: event count + deterministic **espectadores ao vivo** (21–252, same for every visitor in each 10-min window).

## Documentation rule (standing order)

**Built on AI free tier.** Chats can end at any time. Docs are the only continuity between AIs.

**After every important change, update README.md, BLUEPRINT.md, STATUS.md, and HANDOFF.md in the same change** — not later.

- `STATUS.md` = where we were / are / next task (single source of truth for the next AI)
- `HANDOFF.md` = cold-start entry for a new AI
- `BLUEPRINT.md` = architecture, schema, API, product rules
- `README.md` = orientation

Important = auth, map rules, colours, categories, API routes, host/admin flows, PWA, deploy, or any user-facing behaviour described in the docs. If the next AI would otherwise guess, document it now. **Do not leave completed deploy steps listed as “next.”**

## Quick start (when deployed)

| App | URL |
|-----|-----|
| Public map | `/` or `/index.html` |
| Host portal | `/host.html` |
| Admin | `/admin.html` |
| Anunciar | `/anunciar.html` |

Full architecture, data model, API, colours, filters: **[BLUEPRINT.md](./BLUEPRINT.md)**.  
Progress and exact next task: **[STATUS.md](./STATUS.md)**.  
New AI entry point: **[HANDOFF.md](./HANDOFF.md)**.

## Core idea

1. Anyone opens the map (full Angola) and sees colour-coded event pins.
2. **Electric** glow/pulse = happening right now.
3. Tap pin → card (flyer thumb, status, time, place) → **Confirmar presença** (name, email, phone).
4. Host receives the lead and sends Multicaixa/bank details off-platform (v1).
5. Paid promo strip rotates event flyers; tap flies to pin + opens card.
6. Anuncie strip (after safety): brands rotate every 20s (logo + copy → brand URL); generics show ANUNCIE + Quero anunciar.
7. Hosts register and can publish immediately (no pending gate). Admin moderates.

## Stack

- HTML / CSS / JS (no framework)
- Leaflet + OpenStreetMap
- Cloudflare Pages (static site)
- Cloudflare Worker (API)
- Cloudflare D1 (source of truth)
- Cloudinary (flyers, authenticated upload — cloud `wnsywpbl`, folder `metatron/flyers`; no client preset)
- PWA (`sw.js`, `manifest.json`, install from drawer)

## Logos / icons

- Mark (transparent neon): `images/logo-mark.png`
- Mark white mono: `images/logo-mark-white.png`
- Wordmark (horizontal, electric type): `images/logo-wordmark.png`
- PWA icons: `icons/icon-180.png`, `icon-192.png`, `icon-512.png`

## Relation to Tem Gelo

Sibling project at `../temgelo/`. Same architectural patterns (static + Worker + D1 + PWA), **separate** folder, D1 database, Worker, and deploy. Do not share runtime state.

## Current phase

See **STATUS.md**. App is **live / stable** on Pages + Worker + D1.

**Artifacts may be ahead of live.** Pending deploy (copy from this folder → GitHub → Worker deploy + Pages) is listed in **STATUS.md** (ended events off public map, live viewers, filter badge, card tip, host login flash fix, UI z-index / SW v5-3, anuncie carousel, etc.). After publish: hard-refresh; if UI chrome is missing, unregister the service worker and reload.

**Product rule (2026-12-27):** when an event’s `end_at` is in the past, it disappears from the public map, event count, and paid promo. Host portal and admin keep full history.
