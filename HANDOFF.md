# Metatron — Handoff (read this first if you are a new AI)

**Last updated:** 2026-12-26

## What this project is
**Metatron** — live map of events/parties in Angola. Map-first PWA. New app, completely separate from Tem Gelo.

Live (planned): `metatron.pages.dev` (not deployed yet).

## Where the code lives
```
/home/workdir/artifacts/metatron/
```

Tem Gelo is a **sibling** at `/home/workdir/artifacts/temgelo/` — reuse patterns only, never mix runtimes or D1 databases.

## Current phase
**Phase 5 complete.** PWA (SW, manifest, install) + docs.
**Worker live:** `https://metatron-api.antilopesao.workers.dev`
**Next:** Finish secrets, ensure **remote** D1 migration, Pages, push `API_BASE`.

## Do not
- Put Cloudinary API Secret (or any secret) in client JS, HTML, wrangler.toml, or git.
- Merge this repo with Tem Gelo.
- Add a JS framework unless product complexity forces it later.
- Invent open event categories outside the curated list without product approval.

## Credentials (non-secret parts only)
| Service | Value |
|---------|--------|
| Cloudflare email | antilopesao@gmail.com |
| Cloudinary cloud name | wnsywpbl |
| Cloudinary signed preset | metatron_signed |
| Cloudinary API Key | 912531786721936 (Worker env only) |
| Cloudinary API Secret | **Worker secret only** — never write to disk in this project |

## Logos / icons
- `images/logo-mark.png` — neon outline pin, transparent (primary mark)
- `images/logo-mark-white.png` — monochrome white mark (overlays)
- `images/logo-wordmark.png` — horizontal lockup: mark + electric gradient METATRON
- `icons/icon-source.png` — same as logo-mark (PWA source)
- `icons/icon-180.png`, `icon-192.png`, `icon-512.png` — PWA / apple-touch (dark plate)
- Legacy JPEGs kept for reference; UI uses PNGs

## How to continue
1. Read `STATUS.md` (exact next task).
2. Read `BLUEPRINT.md` (architecture, schema, colours, API).
3. Read `README.md` (quick orientation).
4. Implement only the next task listed in STATUS. Update STATUS + BLUEPRINT + README in the same change.

## Stack reminder
Static HTML/CSS/JS · Cloudflare Pages · Worker · D1 · Leaflet · PWA · Cloudinary signed uploads. Free tier.
