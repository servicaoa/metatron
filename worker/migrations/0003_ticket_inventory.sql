-- 0003: optional ticket inventory + public show toggle (manual count, host-controlled)

ALTER TABLE events ADD COLUMN tickets_available INTEGER;
ALTER TABLE events ADD COLUMN show_ticket_count INTEGER NOT NULL DEFAULT 0;
