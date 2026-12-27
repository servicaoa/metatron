# Metatron — STATUS

**Updated:** 2026-12-27  
**Phase:** Live / stable — A+B+C map/filter/inventory work in artifacts (pending deploy)

> **Free-tier rule:** This file is the single source of truth for the next AI. Update it in the same change as any work. Sessions can end without warning.

## One-liner
PWA on Cloudflare Pages + Worker + D1. Map pins are **all purple**; **live** events pulse with secret RSVP-based glow tiers. Filters apply **immediately** (Limpar only). Hosts can set manual ticket count + show-on-map toggle. Detail sheet outside-tap confirms if RSVP form is dirty.

## Done
- [x] Phase 0–5 (scaffold through PWA), admin, auth, anunciar, Cloudinary authenticated upload
- [x] Deploy finish verified live (Worker + Pages + D1)
- [x] Ended events leave public map
- [x] **Slice A (2026-12-27):** immediate filters (no Aplicar); outside-click closes filters / goto / card / detail; dirty detail → in-app confirm modal; X never confirms; all pins purple; live = electric pulse
- [x] **Slice B (2026-12-27):** catalog `glowTier` 0|1|2 from RSVP count (0–4 / 5–14 / 15+); never raw count public; CSS pulse-glow-0/1/2; rebuildCatalog after POST /rsvp
- [x] **Slice C (2026-12-27):** migration `0003_ticket_inventory.sql` (`tickets_available`, `show_ticket_count`); host form fields; public card shows count only when host enables; host APIs always return both fields
- [x] SW cache bumped to `metatron-v5-4-pins`

## In progress
- None in artifacts

## Hotfix (2026-12-27 evening)
- **Stale pinState on live events:** catalog cache baked pinState at rebuild; Domingos event was within start/end but stayed `available`. Fixed: Worker `filterCatalogForPublic` re-derives pinState on every serve; client `derivePinStateClient` + pinSig so poll re-renders when an event flips to live. Legend updated for purple pins. SW `metatron-v5-5-livepin`. **Still needs Pages + Worker deploy.**

## Live endpoints
- Site: `https://metatronangola.pages.dev`
- Worker: `https://metatron-api.antilopesao.workers.dev` (`/health` → hasDb:true)
- D1 id: `99a94a97-f99a-474b-8f6a-e94d7416975a` · binding `DB` · name `metatron`
- `API_BASE` in `js/shared.js` points at the live Worker

## Next task (deploy — artifacts ≠ live until published)
1. **Migration 0003 remote** (run first):
   ```bash
   cd worker
   npx wrangler d1 execute metatron --remote --file=migrations/0003_ticket_inventory.sql
   ```
2. **Deploy Worker:** `cd worker && npx wrangler deploy`
3. **Publish Pages** after copying from artifacts → GitHub:
   - `index.html`, `host.html`, `sw.js`
   - `js/app.js`, `js/host.js`
   - `css/styles.css`
   - `worker/index.js`, `worker/migrations/0003_ticket_inventory.sql`
   - docs
4. Hard-refresh; if chrome stale, unregister SW and reload.

**Smoke after deploy:**
```bash
curl -sS https://metatron-api.antilopesao.workers.dev/health
curl -sS https://metatron-api.antilopesao.workers.dev/catalog | head -c 400
```

## Security note
Admin password is **not** committed. No Cloudinary secret in client. Raw RSVP counts are **not** in public catalog (only `glowTier`).

## History
| Date | Change |
|------|--------|
| 2026-12-26 | Phases 0–5, deploy finish, Cloudinary auth upload, anuncie, live viewers, UI polish |
| 2026-12-27 | Ended events off public map; map bounds / z-index / card tip |
| 2026-12-27 | **A+B+C:** purple pins, live glow tiers, immediate filters, outside-click + dirty modal, host ticket inventory (manual) |
