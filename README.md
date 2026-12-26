# Metatron

Live map of what’s happening in Angola — parties, concerts, réveillon, and more.

**Map first.** Pins show events with colour-coded status. Tap → card → confirm presence. Hosts publish in minutes. Promo bar is paid.

**Status:** UI polish + password-reset + anunciar in code. Next: remote migration 0002 + Worker redeploy + Pages.  
**Live URL:** https://metatronangola.pages.dev  
**Worker:** https://metatron-api.antilopesao.workers.dev

## Documentation rule (standing order)

**Built on AI free tier.** Chats can end at any time. Docs are the only continuity between AIs.

**After every important change, update README.md, BLUEPRINT.md, STATUS.md, and HANDOFF.md in the same change** — not later.

- `STATUS.md` = where we were / are / next task (single source of truth for the next AI)
- `HANDOFF.md` = cold-start entry for a new AI
- `BLUEPRINT.md` = architecture, schema, API, product rules
- `README.md` = orientation

Important = auth, map rules, colours, categories, API routes, host/admin flows, PWA, deploy, or any user-facing behaviour described in the docs. If the next AI would otherwise guess, document it now.

## Quick start (when deployed)

| App | URL |
|-----|-----|
| Public map | `/` or `/index.html` |
| Host portal | `/host.html` |
| Admin | `/admin.html` |

Full architecture, data model, API, colours, filters: **[BLUEPRINT.md](./BLUEPRINT.md)**.  
Progress and exact next task: **[STATUS.md](./STATUS.md)**.  
New AI entry point: **[HANDOFF.md](./HANDOFF.md)**.

## Core idea

1. Anyone opens the map (full Angola) and sees colour-coded event pins.
2. **Electric** glow/pulse = happening right now.
3. Tap pin → card (flyer thumb, status, time, place) → **Confirmar presença** (name, email, phone).
4. Host receives the lead and sends Multicaixa/bank details off-platform (v1).
5. Paid promo strip rotates event flyers; tap flies to pin + opens card.
6. Hosts register and can publish immediately (no pending gate). Admin moderates.

## Stack

- HTML / CSS / JS (no framework)
- Leaflet + OpenStreetMap
- Cloudflare Pages (static site)
- Cloudflare Worker (API)
- Cloudflare D1 (source of truth)
- Cloudinary (flyers, signed uploads — preset `metatron_signed`, cloud `wnsywpbl`)
- PWA (`sw.js`, `manifest.json`, install from drawer)

## Logos / icons

- Mark (transparent neon): `images/logo-mark.png`
- Mark white mono: `images/logo-mark-white.png`
- Wordmark (horizontal, electric type): `images/logo-wordmark.png`
- PWA icons: `icons/icon-180.png`, `icon-192.png`, `icon-512.png`

## Relation to Tem Gelo

Sibling project at `../temgelo/`. Same architectural patterns (static + Worker + D1 + PWA), **separate** folder, D1 database, Worker, and deploy. Do not share runtime state.

## Current phase

See **STATUS.md**. Phase 5 done → next is **deploy finish** (secrets, remote D1 check, Pages, smoke tests). Worker + `API_BASE` already live.
