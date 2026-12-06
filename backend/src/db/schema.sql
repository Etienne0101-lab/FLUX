
-- FLUX PostgreSQL 15 + PostGIS schema (spec section 6). In-memory store mirrors these tables for tests.
CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TYPE user_role AS ENUM ('dancer','venue','producer','admin');
CREATE TYPE escrow_status AS ENUM ('created','funded','released','disputed','refunded','cancelled');
CREATE TYPE signal_status AS ENUM ('published','pending_review','discarded','expired','venue_claimed','converted_to_gig','taken_down');
CREATE TABLE users(id TEXT PRIMARY KEY, phone TEXT UNIQUE, email TEXT, role user_role NOT NULL, stage_name TEXT, handle TEXT, home GEOGRAPHY(POINT), borough_coverage TEXT[] DEFAULT '{}', travel_radius_km NUMERIC DEFAULT 25, styles TEXT[] DEFAULT '{}', availability JSONB DEFAULT '[]', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE fpr_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id), reliability INT DEFAULT 100, completed_gigs INT DEFAULT 0, no_shows INT DEFAULT 0, avg_rating NUMERIC, styles TEXT[] DEFAULT '{}', source TEXT DEFAULT 'flux', verified BOOLEAN DEFAULT false, updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE venues(id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT, borough TEXT, neighborhood TEXT, location GEOGRAPHY(POINT), provisional BOOLEAN DEFAULT false, claimed BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX venues_name_trgm ON venues USING gin (name gin_trgm_ops);
CREATE TABLE gigs(id TEXT PRIMARY KEY, venue_id TEXT REFERENCES venues(id), title TEXT, borough TEXT, location GEOGRAPHY(POINT), styles TEXT[] DEFAULT '{}', starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ, amount_cents INT, status TEXT DEFAULT 'published', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE bookings(id TEXT PRIMARY KEY, gig_id TEXT REFERENCES gigs(id), dancer_id TEXT REFERENCES users(id), venue_id TEXT REFERENCES venues(id), status TEXT, starts_at TIMESTAMPTZ, checked_in_at TIMESTAMPTZ, checked_out_at TIMESTAMPTZ, amount_cents INT, escrow_id TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE escrows(id TEXT PRIMARY KEY, booking_id TEXT REFERENCES bookings(id), amount_cents INT NOT NULL, status escrow_status DEFAULT 'created', mode TEXT DEFAULT 'sandbox', history JSONB DEFAULT '[]', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE webhook_events(id TEXT PRIMARY KEY, type TEXT, payload JSONB, processed_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE reviews(id TEXT PRIMARY KEY, booking_id TEXT, author_id TEXT, subject_id TEXT, rating INT CHECK(rating BETWEEN 1 AND 5), body TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE incidents(id TEXT PRIMARY KEY, booking_id TEXT, reporter_id TEXT, kind TEXT, body TEXT, status TEXT DEFAULT 'open', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE sources(id TEXT PRIMARY KEY, name TEXT, tier TEXT CHECK(tier IN ('T1','T2','T3','T4','T5')), kind TEXT, url TEXT, enabled BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE signals(id TEXT PRIMARY KEY, source_id TEXT REFERENCES sources(id), tier TEXT, raw_text TEXT, content_hash TEXT, cluster_key TEXT, source_count INT DEFAULT 1, sources TEXT[] DEFAULT '{}', extracted JSONB, status signal_status, venue_id TEXT, gig_id TEXT, expires_at TIMESTAMPTZ, takedown JSONB, label TEXT DEFAULT 'Unverified', created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX signals_hash_time ON signals(content_hash, created_at);
CREATE TABLE community_posts(id TEXT PRIMARY KEY, author_id TEXT REFERENCES users(id), body TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE analytics_events(id BIGSERIAL PRIMARY KEY, type TEXT NOT NULL, payload JSONB DEFAULT '{}', at TIMESTAMPTZ DEFAULT now());
CREATE TABLE audit_log(id BIGSERIAL PRIMARY KEY, action TEXT, entity_id TEXT, detail JSONB, at TIMESTAMPTZ DEFAULT now());
CREATE TABLE federation_imports(id TEXT PRIMARY KEY, source TEXT, external_id TEXT, user_id TEXT, raw JSONB, UNIQUE(source, external_id));
