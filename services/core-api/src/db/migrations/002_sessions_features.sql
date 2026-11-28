-- Migration 002: session revocation, authoritative quote snapshots and user features.
ALTER TABLE inventory_holds ADD COLUMN IF NOT EXISTS pricing JSONB;
ALTER TABLE inventory_holds ADD COLUMN IF NOT EXISTS guests_count INTEGER NOT NULL DEFAULT 2;
ALTER TABLE inventory_holds ADD COLUMN IF NOT EXISTS promo_code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reservation_hold ON reservations(hold_id) WHERE hold_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reservation_payment ON reservations(payment_intent_id) WHERE payment_intent_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at TIMESTAMPTZ NOT NULL,
 refresh_hash TEXT NOT NULL UNIQUE, revoked BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wishlists (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), property_id TEXT NOT NULL REFERENCES properties(id),
 active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ DEFAULT now(), UNIQUE(user_id,property_id)
);
CREATE TABLE IF NOT EXISTS notifications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL, message TEXT NOT NULL,
 reservation_id TEXT REFERENCES reservations(id), read BOOLEAN NOT NULL DEFAULT false, delivery_status TEXT NOT NULL DEFAULT 'IN_APP',
 created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id,created_at);
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now());
INSERT INTO schema_migrations(version) VALUES(1),(2) ON CONFLICT DO NOTHING;
