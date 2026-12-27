-- Metatron temporary demo seed: ticket.ao events that fit curated categories
-- Run once against remote D1:
--   npx wrangler d1 execute metatron --remote --file=seed-ticket-ao.sql
-- After run, next GET /catalog rebuilds (cache deleted below).
-- Remove later:
--   DELETE FROM events WHERE host_id = 'h_ticket_ao_import';
--   DELETE FROM hosts WHERE id = 'h_ticket_ao_import';
--   DELETE FROM catalog_cache WHERE id = 1;

PRAGMA foreign_keys = ON;

-- System host (password: demo-import-only-2026 — not for public use)
INSERT OR IGNORE INTO hosts (
  id, username, email, password_hash, password_salt, name, whatsapp, phone, status, created_at, updated_at
) VALUES (
  'h_ticket_ao_import',
  'ticket-ao-import',
  'import@metatron.local',
  '5d14c07ee480c33f64c8171e656febc444b8cc77ba2ae583e7468151fc1d946a',
  'a1b2c3d4e5f60718293a4b5c6d7e8f90',
  'Importados',
  NULL,
  NULL,
  'active',
  datetime('now'),
  datetime('now')
);

-- 1. Blue & White Party — Night party — 26 Dec 16:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_01',
  'h_ticket_ao_import',
  'Blue & White Party',
  'Night party',
  'Demo importado · Lux Luanda Events. Experiência premium ao pôr do sol, dress code azul & branco. Organizador: Ticket Angola / Lux Lad Events · giovani.afonso@ticket.ao',
  -8.9200, 13.1800,
  'Luanda',
  'Luanda (local a confirmar)',
  '2026-12-26T16:00:00.000Z',
  '2026-12-26T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":22000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 2. Domingos à Nossa Maneira – Conjunto Dizu Dietu — Concerts — 27 Dec 17:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_02',
  'h_ticket_ao_import',
  'Domingos à Nossa Maneira – Conjunto Dizu Dietu (5 Anos)',
  'Concerts',
  'Demo importado · 5 anos de história do Conjunto Dizu Dietu. Organizador: Prova DArt Miramar · ruinereujr@gmail.com',
  -8.8205, 13.2510,
  'Miramar',
  'Espaço Prova de Arte (Parque Miramar)',
  '2026-12-27T17:00:00.000Z',
  '2026-12-27T20:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Ingresso","amount":5000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 3. Reveillion El Mar Dourado — Réveillon — 31 Dec 17:00 Namibe
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_03',
  'h_ticket_ao_import',
  'Reveillion El Mar Dourado 2026',
  'Réveillon',
  'Demo importado · Réveillon no Namibe. Área em pé / mesas. Organizador: Grupo Liopa · prostageangola2020@gmail.com',
  -15.1961, 12.1522,
  'Namibe',
  'Namibe',
  '2026-12-31T17:00:00.000Z',
  '2027-01-01T02:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Área em Pé","amount":50000},{"label":"Mesa 6 Pax","amount":600000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 4. Reveilon White Edition — Night party — 31 Dec 18:00 GAMEK
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_04',
  'h_ticket_ao_import',
  'Reveilon White Edition',
  'Night party',
  'Demo importado · Shopping Nosso Centro – GAMEK. Organizador: Selox Magico Eventos · lauriocelsiofrederico121844@gmail.com',
  -8.9200, 13.1750,
  'GAMEK',
  'Shopping Nosso Centro - GAMEK',
  '2026-12-31T18:00:00.000Z',
  '2027-01-01T02:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Normal","amount":10000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 5. RÉVEILLON DE QUINTAL — Réveillon — 31 Dec 18:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_05',
  'h_ticket_ao_import',
  'RÉVEILLON DE QUINTAL',
  'Réveillon',
  'Demo importado · Entrada free (ver bilhetes no organizador). Organizador: Durinho Eventos · durinhocv18@gmail.com',
  -8.8383, 13.2344,
  'Luanda',
  'Luanda (local a confirmar)',
  '2026-12-31T18:00:00.000Z',
  '2027-01-01T02:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Entrada","amount":0}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 6. Resenha de Samba – Réveillon — Night party — 31 Dec 20:00 Mandala Beach
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_06',
  'h_ticket_ao_import',
  'Resenha de Samba – Réveillon',
  'Night party',
  'Demo importado · Mercado dos Trapalhões (Mandala Beach). Organizador: United Eventos · unitedeventos2021@outlook.com',
  -8.7850, 13.2750,
  'Mandala Beach',
  'Mercado dos Trapalhões (Mandala Beach)',
  '2026-12-31T20:00:00.000Z',
  '2027-01-01T03:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Ingresso","amount":15000},{"label":"Casal","amount":20000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 7. Tapete Vermelho – O Reveillon by Zona — Réveillon — 31 Dec 20:00 Ilha
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_07',
  'h_ticket_ao_import',
  'Tapete Vermelho – O Reveillon by Zona',
  'Réveillon',
  'Demo importado · Ilha de Luanda, Av. Murtala Mohammed. Organizador: Tapete Vermelho · plenitudebusiness24@gmail.com',
  -8.7860, 13.2360,
  'Ilha de Luanda',
  'Av. Murtala Mohammed, Ilha de Luanda',
  '2026-12-31T20:00:00.000Z',
  '2027-01-01T03:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Normal","amount":10000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 8. The Sky is Ours — Réveillon — 31 Dec 20:00 Food Court Ilha
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_08',
  'h_ticket_ao_import',
  'The Sky is Ours',
  'Réveillon',
  'Demo importado · Noite de branco · Food Court, por trás da Casa do Desportista. Welcome drink incluído. Organizador: Modularte · sandrafortunas@gmail.com',
  -8.7880, 13.2340,
  'Ilha de Luanda',
  'Food Court (por trás da Casa do Desportista)',
  '2026-12-31T20:00:00.000Z',
  '2027-01-01T03:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Ingresso","amount":3000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 9. Reveillon Luanda — Réveillon — 31 Dec 21:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_09',
  'h_ticket_ao_import',
  'Reveillon Luanda',
  'Réveillon',
  'Demo importado · Normal / VIP / mesas. Organizador: Cruzeiro Produções / Genilson Eventos · antoniomuxica.05@gmail.com',
  -8.8383, 13.2344,
  'Luanda',
  'Luanda (local a confirmar)',
  '2026-12-31T21:00:00.000Z',
  '2027-01-01T04:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Normal","amount":10000},{"label":"VIP","amount":20000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 10. Reveillon Branco d’Neve — Réveillon — 31 Dec 22:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_10',
  'h_ticket_ao_import',
  'Reveillon Branco d’Neve',
  'Réveillon',
  'Demo importado · Dress code branco. Organizador: Ticket Angola, LDA · giovani.afonso@ticket.ao',
  -8.8383, 13.2444,
  'Luanda',
  'Luanda (local a confirmar)',
  '2026-12-31T22:00:00.000Z',
  '2027-01-01T04:00:00.000Z',
  'available', 1, NULL,
  '[{"label":"Individual","amount":25000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 11. Afropulse Baia 2027 (4 Fev) — Festival
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_11',
  'h_ticket_ao_import',
  'Afropulse Baia 2027 (4 Fev)',
  'Festival',
  'Demo importado · Dia 1 · Baía de Luanda. Fonte: ticket.ao',
  -8.8050, 13.2300,
  'Baía de Luanda',
  'Baía de Luanda',
  '2027-02-04T15:00:00.000Z',
  '2027-02-04T23:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":15000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 12. Afropulse Baia 2027 (5 Fev) — Festival
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_12',
  'h_ticket_ao_import',
  'Afropulse Baia 2027 (5 Fev)',
  'Festival',
  'Demo importado · Dia 2 · Baía de Luanda. Fonte: ticket.ao',
  -8.8055, 13.2305,
  'Baía de Luanda',
  'Baía de Luanda',
  '2027-02-05T15:00:00.000Z',
  '2027-02-05T23:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":15000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 13. Afropulse Baia 2027 (6 Fev) — Festival
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_13',
  'h_ticket_ao_import',
  'Afropulse Baia 2027 (6 Fev)',
  'Festival',
  'Demo importado · Dia 3 · Baía de Luanda. Fonte: ticket.ao',
  -8.8060, 13.2310,
  'Baía de Luanda',
  'Baía de Luanda',
  '2027-02-06T15:00:00.000Z',
  '2027-02-06T23:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":15000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 14. Corações em Concerto – Edgar Domingos — Concerts — 13 Fev 18:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_14',
  'h_ticket_ao_import',
  'Corações em Concerto – Edgar Domingos (10 Anos)',
  'Concerts',
  'Demo importado · Tenda no CCB. Organizador: Puzzle Entretenimento · maurocelsomigueis@gmail.com',
  -8.8250, 13.2350,
  'Luanda',
  'Tenda no CCB',
  '2027-02-13T18:00:00.000Z',
  '2027-02-13T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Ingresso","amount":25000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 15. NGOLA CINE | CONDA GRANDE CAÇADORA — Artes e teatro — 30 Jan 19:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_15',
  'h_ticket_ao_import',
  'NGOLA CINE | CONDA GRANDE CAÇADORA',
  'Artes e teatro',
  'Demo importado · Ngola Cine Teatro. Fonte: ticket.ao',
  -8.8330, 13.2340,
  'Luanda',
  'Ngola Cine Teatro',
  '2027-01-30T19:00:00.000Z',
  '2027-01-30T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":2000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 16. NGOLA CINE | O QUINTAL COMUM — Artes e teatro — 7 Fev 19:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_16',
  'h_ticket_ao_import',
  'NGOLA CINE | O QUINTAL COMUM',
  'Artes e teatro',
  'Demo importado · Ngola Cine Teatro. Fonte: ticket.ao',
  -8.8332, 13.2342,
  'Luanda',
  'Ngola Cine Teatro',
  '2027-02-07T19:00:00.000Z',
  '2027-02-07T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":3000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 17. NGOLA CINE | BANDIDA É A VIDA — Artes e teatro — 26 Fev 19:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_17',
  'h_ticket_ao_import',
  'NGOLA CINE | BANDIDA É A VIDA',
  'Artes e teatro',
  'Demo importado · Ngola Cine Teatro. Fonte: ticket.ao',
  -8.8334, 13.2344,
  'Luanda',
  'Ngola Cine Teatro',
  '2027-02-26T19:00:00.000Z',
  '2027-02-26T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":3000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- 18. NGOLA CINE | A CIUMENTA — Artes e teatro — 28 Fev 19:00
INSERT OR IGNORE INTO events (
  id, host_id, title, category, description, lat, lng, neighborhood, venue,
  start_at, end_at, ticket_status, late_entry, flyer_url, price_info,
  contact_whatsapp, contact_phone, hidden, created_at, updated_at
) VALUES (
  'e_tao_18',
  'h_ticket_ao_import',
  'NGOLA CINE | A CIUMENTA',
  'Artes e teatro',
  'Demo importado · Ngola Cine Teatro. Fonte: ticket.ao',
  -8.8336, 13.2346,
  'Luanda',
  'Ngola Cine Teatro',
  '2027-02-28T19:00:00.000Z',
  '2027-02-28T22:00:00.000Z',
  'available', 0, NULL,
  '[{"label":"Desde","amount":3000}]',
  NULL, NULL, 0, datetime('now'), datetime('now')
);

-- Force catalog rebuild on next GET /catalog
DELETE FROM catalog_cache WHERE id = 1;
