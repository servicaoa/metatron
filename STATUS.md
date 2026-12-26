# Metatron — STATUS

**Updated:** 2026-12-26
**Phase:** UI polish + auth/ads/password-reset · deploy migration 0002 + redeploy Worker + Pages

> **Free-tier rule:** This file is the single source of truth for the next AI. Update it in the same change as any work. Sessions can end without warning.

## One-liner
PWA ready: service worker (network-first HTML, never cache API), manifest icons, install from drawer (native + iOS guided sheet). Admin + map + host shells from prior phases. Docs now state free-tier continuity (every AI must keep STATUS / HANDOFF / README / BLUEPRINT current).

## Done
- [x] Phase 0–3
- [x] Phase 4 admin
- [x] Phase 5 PWA:
  - [x] `sw.js` — network-first HTML; cache-first static; never cache catalog/API; aggressive skipWaiting + clients.claim
  - [x] `manifest.json` — 192 / 512 PNG icons, scope `/`
  - [x] `icons/icon-180.png`, `icon-192.png`, `icon-512.png` from logo-mark
  - [x] `js/install.js` — beforeinstallprompt + iOS sheet; SW register
  - [x] Drawer “Instalar app” wired (drawer only)
  - [x] apple-touch-icon + favicon PNG

## Done (this pass)
- [x] Free-tier continuity docs
- [x] Map: legend labels, thin OSM attribution, card above pin, compact flyer thumb, smaller secondary buttons, ANUNCIE bar
- [x] `anunciar.html` (ad request → Worker → admin)
- [x] Host: left sidebar, username rules, email+phone required, SVG password toggles, multi-price tiers (JSON in price_info), change password
- [x] Admin: left sidebar, SVG eye on login, tabs Password + Anúncios
- [x] Worker: register requires email/phone; `/auth/forgot`, `/auth/set-password`, `/auth/change-password`; `/ads/request`; admin password-resets + ads; migration `0002_resets_ads.sql`

## In progress
- Deploy migration 0002 remote + Worker redeploy + Pages publish

## Live endpoints
- Worker: `https://metatron-api.antilopesao.workers.dev` (`/health` → hasDb:true)
- D1 id: `99a94a97-f99a-474b-8f6a-e94d7416975a` · binding `DB` · name `metatron`

## Next task (Deploy finish)

1. Confirm remote D1 migration applied (`npx wrangler d1 migrations apply metatron --remote` if needed). Binding + database_id already in `worker/wrangler.toml`.
2. Set Worker secrets (if not set): `ADMIN_PASSWORD`, `CLOUDINARY_API_SECRET` (and Key / cloud name if missing)
3. Confirm Worker deploy is current; `API_BASE` already set in `js/shared.js`
4. Deploy static site to Cloudflare Pages (`metatron` project)
5. Smoke-test: map catalog, host auth, admin unlock, PWA install, offline HTML shell

## Security note
Admin password is **not** committed. User types it; stored in sessionStorage for the tab session. Worker secret `ADMIN_PASSWORD` is source of truth. No Cloudinary secret in client.

## Verify Phase 5
```bash
test -f /home/workdir/artifacts/metatron/sw.js
test -f /home/workdir/artifacts/metatron/js/install.js
test -f /home/workdir/artifacts/metatron/icons/icon-192.png
test -f /home/workdir/artifacts/metatron/icons/icon-512.png
grep -q "serviceWorker" /home/workdir/artifacts/metatron/js/install.js
grep -q "skipWaiting" /home/workdir/artifacts/metatron/sw.js
grep -q "install.js" /home/workdir/artifacts/metatron/index.html
grep -q "icon-192.png" /home/workdir/artifacts/metatron/manifest.json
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
