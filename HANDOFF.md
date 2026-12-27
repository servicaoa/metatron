# Metatron — Handoff (read this first if you are a new AI)

**Last updated:** 2026-12-27 (A+B+C: purple pins, glow tiers, immediate filters, ticket inventory)

## Free-tier continuity (mandatory)

This project is built on **AI free tier**. Sessions can end at any time.

**Every AI must:**
1. Treat `STATUS.md` as the single source of truth for **where we were, where we are, and what is next**.
2. Update docs **in the same change** as the work.
3. Before ending: leave STATUS, HANDOFF, README, and BLUEPRINT accurate enough that a cold AI can resume without guessing.

## What this project is
**Metatron** — live map of events/parties in Angola. Map-first PWA. Separate from Tem Gelo (`../temgelo/`).

Live site: `https://metatronangola.pages.dev`  
Worker: `https://metatron-api.antilopesao.workers.dev`

## Where the code lives
```
/home/workdir/artifacts/metatron/
```

Production deploys from the **GitHub** tree, not automatically from artifacts. After changes here: copy → Worker deploy + Pages publish.

## Current product rules (locked 2026-12-27)

### Pins
- **All pins are purple** (electric colour). No green/amber/red pin fills.
- **Live** events (`pinState === "live"`): electric gradient + pulse.
- **Glow strength** (secret, not explained in UI):
  - `glowTier` 0 → 0–4 RSVPs (soft)
  - `glowTier` 1 → 5–14 (medium)
  - `glowTier` 2 → 15+ (strong)
- Status colours live **only on card/detail badges** (available green, urgent amber, closed red, live electric).

### Filters
- Chips + late checkbox **apply immediately** (no Aplicar button).
- Only **Limpar** remains.
- Badge on Filtros button still counts active chips.
- Estado filter row kept (filters by `pinState` even though pins share colour).

### Outside click
- Closes: filters panel, goto panel, floating event card, detail sheet.
- Detail sheet: if Nome/Email/Telefone have text → in-app modal (“Tens dados por enviar…”).
- **X** on detail sheet always closes with **no** confirm.
- Confirm modal: `#confirm-modal` in `index.html`.

### Host ticket inventory (manual)
- Columns: `tickets_available` (INTEGER nullable), `show_ticket_count` (0|1).
- Host form: optional number + “Mostrar quantidade no mapa”.
- Does **not** auto-decrement on RSVP.
- Public catalog includes `ticketsAvailable` **only** when `show_ticket_count = 1` and value set.
- Host list/create/patch always return `ticketsAvailable` + `showTicketCount`.

### Worker notes
- `rebuildCatalog` selects `rsvp_count` subquery → maps to `glowTier` only (never raw count public).
- `POST /rsvp` calls `rebuildCatalog` so glow updates on next client poll.
- Migration: `worker/migrations/0003_ticket_inventory.sql` — **must run remote before relying on new columns in production**.

## Files changed in A+B+C
- `index.html` — removed Aplicar; confirm modal
- `js/app.js` — immediate filters, outside-click, dirty modal, purple/live/glow pins, ticket line on card
- `css/styles.css` — purple pins, pulse-glow-0/1/2, confirm modal, `.card-tickets`
- `host.html` / `js/host.js` — ticket inventory fields
- `worker/index.js` — publicEvent opts, glowTier, inventory parse, RSVP rebuild
- `worker/migrations/0003_ticket_inventory.sql`
- `sw.js` — `metatron-v5-4-pins`
- Docs: STATUS, HANDOFF, BLUEPRINT, README

## Next for the next AI
1. Run migration 0003 remote.
2. Deploy Worker + publish Pages (copy from artifacts → GitHub first).
3. Smoke catalog for `glowTier`; host form save/load inventory; filter chips without Aplicar; dirty detail modal.

## Do not
- Put secrets in client JS or git.
- Send `upload_preset` on Cloudinary flyer upload.
- Merge with Tem Gelo.
- Expose raw RSVP counts on public catalog.
- List completed deploy steps as “next” after they are live-verified.

## Credentials (non-secret parts only)
| Service | Value |
|---------|--------|
| Cloudflare email | antilopesao@gmail.com |
| Cloudinary cloud name | wnsywpbl |
| Cloudinary upload | Authenticated sign; folder `metatron/flyers` |
| Cloudinary API Key | 912531786721936 (Worker env only) |
| D1 | `metatron` · id `99a94a97-f99a-474b-8f6a-e94d7416975a` · binding `DB` |
