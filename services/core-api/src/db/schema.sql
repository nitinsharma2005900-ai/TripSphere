-- ==============================================================================
-- TripSphere – PostgreSQL Production Schema DDL
-- Assessment 03 & 07: Reservation Database & Consistency Engine
-- ==============================================================================

-- 1. Users & RBAC
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role VARCHAR(50) NOT NULL CHECK (role IN ('TRAVELER', 'PROPERTY_MANAGER', 'BOOKING_SUPPORT_AGENT', 'PLATFORM_ADMINISTRATOR')),
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. Properties
CREATE TABLE IF NOT EXISTS properties (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    manager_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    category VARCHAR(50) NOT NULL,
    headline VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    star_rating NUMERIC(3, 1) DEFAULT 5.0,
    guest_review_score NUMERIC(3, 1) DEFAULT 9.5,
    review_count INTEGER DEFAULT 0,
    featured BOOLEAN DEFAULT false,
    street VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100),
    country VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    hero_image TEXT NOT NULL,
    images JSONB DEFAULT '[]'::jsonb,
    amenities JSONB DEFAULT '[]'::jsonb,
    check_in_time VARCHAR(10) DEFAULT '15:00',
    check_out_time VARCHAR(10) DEFAULT '11:00',
    cancellation_policy_hours INTEGER DEFAULT 48,
    cancellation_fee_percent NUMERIC(5, 2) DEFAULT 15.00,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_properties_city ON properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_category ON properties(category);
CREATE INDEX IF NOT EXISTS idx_properties_manager_id ON properties(manager_id);

-- 3. Room Types
CREATE TABLE IF NOT EXISTS room_types (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    max_guests INTEGER NOT NULL DEFAULT 2,
    bed_config VARCHAR(100) NOT NULL,
    room_size_sqm INTEGER NOT NULL DEFAULT 45,
    total_rooms INTEGER NOT NULL DEFAULT 5,
    base_price_per_night NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    images JSONB DEFAULT '[]'::jsonb,
    features JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_property_room_code UNIQUE (property_id, code)
);

CREATE INDEX IF NOT EXISTS idx_room_types_property_id ON room_types(property_id);

-- 4. Rate Plans
CREATE TABLE IF NOT EXISTS rate_plans (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_type_id TEXT NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('STANDARD_FLEXIBLE', 'NON_REFUNDABLE', 'SEASONAL_SPECIAL', 'EXTENDED_STAY')),
    discount_percent NUMERIC(5, 2) DEFAULT 0.00,
    free_cancellation BOOLEAN DEFAULT true,
    breakfast_included BOOLEAN DEFAULT false,
    min_nights INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_plans_room_type ON rate_plans(room_type_id);

-- 5. Date Inventory (System of Record for Inventory Locking)
CREATE TABLE IF NOT EXISTS date_inventories (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_type_id TEXT NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_inventory INTEGER NOT NULL,
    booked_count INTEGER NOT NULL DEFAULT 0,
    held_count INTEGER NOT NULL DEFAULT 0,
    base_price NUMERIC(10, 2) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_room_date UNIQUE (room_type_id, date),
    CONSTRAINT chk_inventory_bounds CHECK (booked_count + held_count <= total_inventory),
    CONSTRAINT chk_positive_inventory CHECK (booked_count >= 0 AND held_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_date_inventory_lookup ON date_inventories(room_type_id, date);

-- 6. Inventory Holds (Ephemeral Locks with Countdown)
CREATE TABLE IF NOT EXISTS inventory_holds (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    room_type_id TEXT NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(255) UNIQUE NOT NULL,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    rooms_count INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CONFIRMED', 'EXPIRED', 'RELEASED')),
    rate_plan_id TEXT REFERENCES rate_plans(id) ON DELETE SET NULL,
    quoted_price_per_night NUMERIC(10, 2) NOT NULL,
    quoted_tax_amount NUMERIC(10, 2) NOT NULL,
    quoted_total_amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_holds_status_expires ON inventory_holds(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_holds_user_id ON inventory_holds(user_id);

-- 7. Reservations
CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    booking_reference VARCHAR(50) UNIQUE NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
    room_type_id TEXT NOT NULL REFERENCES room_types(id) ON DELETE RESTRICT,
    rate_plan_id TEXT REFERENCES rate_plans(id) ON DELETE SET NULL,
    hold_id TEXT REFERENCES inventory_holds(id) ON DELETE SET NULL,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    rooms_count INTEGER NOT NULL DEFAULT 1,
    guests_count INTEGER NOT NULL DEFAULT 2,
    guest_details JSONB NOT NULL,
    pricing JSONB NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'FAILED')),
    payment_status VARCHAR(50) NOT NULL DEFAULT 'SUCCEEDED' CHECK (payment_status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED')),
    payment_intent_id VARCHAR(255),
    payment_provider VARCHAR(50) DEFAULT 'sandbox',
    cancellation_reason TEXT,
    cancellation_date TIMESTAMPTZ,
    refund_amount NUMERIC(10, 2) DEFAULT 0.00,
    refund_status VARCHAR(50) DEFAULT 'NONE' CHECK (refund_status IN ('NONE', 'REQUESTED', 'PROCESSED', 'REJECTED')),
    refund_reference VARCHAR(255),
    voucher_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_property ON reservations(property_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_reference ON reservations(booking_reference);

-- 8. Payments & Transactions
CREATE TABLE IF NOT EXISTS payment_records (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    reservation_id TEXT REFERENCES reservations(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(255) UNIQUE NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    provider VARCHAR(50) NOT NULL,
    provider_transaction_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED')),
    error_message TEXT,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Audit Logs (Enterprise Compliance)
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    actor_id VARCHAR(255) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    previous_state JSONB,
    new_state JSONB,
    ip_address VARCHAR(50),
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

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
