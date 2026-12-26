# Metatron — Blueprint

Live map of events in Angola. Map is the product.

**Live:** https://metatronangola.pages.dev  
**Updated:** 2026-12-26 (UI polish · password reset · anunciar · migration 0002)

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

| State | Colour | Meaning |
|-------|--------|---------|
| Available | Green | Tickets / spots still open |
| Urgent | Amber | Selling out **or** starts within ~2h |
| Closed | Red | Sold out **or** ended / no more entry |
| Live | Electric (purple–cyan glow / pulse) | Between start and end. If also sold out → keep electric + badge “Esgotado · a decorrer” |

### Filters (v1)

- **Quando:** Agora · Hoje · Este fim-de-semana · Esta semana · Qualquer data  
- **Estado:** Com bilhetes · A começar · A decorrer · Esgotado  
- **Categoria:** multi from list above  
- **Entrada:** Ainda aceita entrada (late entry)  

### Map behaviour

- Default: whole Angola  
- Control: “Ir para Luanda” / other provinces (list TBD; start major provinces)  
- Clustering or slight offset when pins overlap (decide at Phase 2)  
- Paid amplify / extra exposure = later monetisation  

### Card (compact)

- Title + category chip  
- Status badge (colour)  
- Time + neighbourhood / venue  
- Flyer thumbnail → lightbox  
- Primary: **Confirmar presença** / **Ver mais**  
- Secondary: WhatsApp / Ligar if published  
- Report  

### Detail

- Mobile: sheet or full page  
- Desktop: map left + panel right  
- Large flyer, description, start–end, late-entry rule  
- RSVP form → “O organizador vai contactar-te com os dados de pagamento”  

### Promo bar

- One paid slot at a time, 10–30s  
- Mini flyer + short line → tap = fly to pin + open card  

### Safety

- Safety banner (same mindset as Tem Gelo)  
- Report event / report host  
- Admin can hide, suspend, delete  

## Stack

| Layer | Choice |
|-------|--------|
| Site | Cloudflare Pages (static HTML/CSS/JS) |
| API | Cloudflare Worker |
| DB | D1 |
| Media | Cloudinary signed uploads (`metatron_signed`, cloud `wnsywpbl`) |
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
│   └── logo-mark-white.png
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
- Signed preset: `metatron_signed`  
- API Key / Secret: Worker secrets only  
- Flow: Worker signs → client uploads with signature + preset  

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

## Deploy (later)

1. Create D1, put database_id in wrangler.toml  
2. `npx wrangler d1 migrations apply … --remote`  
3. `wrangler secret put` ADMIN_PASSWORD, CLOUDINARY_*  
4. `npx wrangler deploy`  
5. Deploy static files to Pages  
6. Smoke-test catalog, register, RSVP, admin  

## Relation to Tem Gelo

Reuse patterns only. Separate D1, Worker name, Pages project, and secrets. Do not share catalog or sessions.
