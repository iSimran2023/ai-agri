-- ============================================================================
-- Agricultural Market Price Prediction System - Initial Schema
-- PostgreSQL 14+
-- ============================================================================

-- Reusable trigger function to keep updated_at current on every UPDATE.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- roles
-- Small, controlled lookup table for RBAC (admin, farmer, trader, analyst...).
-- Kept separate from users instead of a CHECK/enum on users.role so new
-- roles can be added without a schema migration, and so role metadata
-- (description, future permission flags) has somewhere to live.
-- ============================================================================
CREATE TABLE roles (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(50) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_roles_name UNIQUE (name)
);

CREATE TRIGGER trg_roles_updated_at
    BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- users
-- Every human actor in the system (farmers, traders, analysts, admins).
-- Soft-deleted (deleted_at) rather than hard-deleted because users are
-- referenced by predictions/watchlists/alerts that must survive account
-- closure for audit and historical-accuracy tracking.
-- ============================================================================
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    role_id       INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    name          VARCHAR(150) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone         VARCHAR(20),
    location      VARCHAR(150),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ
);

-- Email must be unique only among live accounts, so a closed account's
-- email address can be re-registered later.
CREATE UNIQUE INDEX uq_users_email_active
    ON users (email) WHERE deleted_at IS NULL;

CREATE INDEX idx_users_role_id ON users (role_id);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- crops
-- Master list of crops the system tracks and predicts prices for.
-- Referenced by both historical prices and predictions, so it needs to
-- exist independently and be soft-deletable without breaking those links.
-- ============================================================================
CREATE TABLE crops (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    category   VARCHAR(80),
    variety    VARCHAR(120),
    season     VARCHAR(40),
    unit       VARCHAR(20) NOT NULL DEFAULT 'quintal',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_crops_name_variety_active
    ON crops (name, COALESCE(variety, '')) WHERE deleted_at IS NULL;

CREATE TRIGGER trg_crops_updated_at
    BEFORE UPDATE ON crops
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- markets
-- Master list of physical/regional markets (mandis) prices are quoted in.
-- Kept separate from crops so the crop x market combination that
-- historical_crop_prices and predictions key off can be indexed and
-- validated independently.
-- ============================================================================
CREATE TABLE markets (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    state       VARCHAR(100) NOT NULL,
    district    VARCHAR(100),
    market_type VARCHAR(50),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_markets_name_district_active
    ON markets (name, COALESCE(district, '')) WHERE deleted_at IS NULL;

CREATE INDEX idx_markets_state ON markets (state);

CREATE TRIGGER trg_markets_updated_at
    BEFORE UPDATE ON markets
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- historical_crop_prices
-- Append-only time-series fact table: one row per crop/market/day/source.
-- This is what the ML service trains on and what predictions are compared
-- against, so it is the highest-volume table in the system.
--
-- No soft delete here on purpose: filtering deleted_at on every row of a
-- table that grows daily and feeds training queries adds cost with no real
-- benefit. Duplicate ingestion is prevented by the unique constraint below;
-- genuinely bad rows are corrected via a hard delete + re-ingest, done by
-- an admin job, not a soft-delete flag.
-- ============================================================================
CREATE TABLE historical_crop_prices (
    id           BIGSERIAL PRIMARY KEY,
    crop_id      INTEGER NOT NULL REFERENCES crops(id) ON DELETE RESTRICT,
    market_id    INTEGER NOT NULL REFERENCES markets(id) ON DELETE RESTRICT,
    price_date   DATE NOT NULL,
    min_price    NUMERIC(10,2) NOT NULL CHECK (min_price >= 0),
    max_price    NUMERIC(10,2) NOT NULL CHECK (max_price >= min_price),
    modal_price  NUMERIC(10,2) NOT NULL CHECK (modal_price >= 0),
    arrival_qty  NUMERIC(12,2) CHECK (arrival_qty >= 0),
    source       VARCHAR(50) NOT NULL DEFAULT 'manual',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_price_crop_market_date_source
        UNIQUE (crop_id, market_id, price_date, source)
);

-- Primary access pattern: "give me the price history for crop X in market Y".
CREATE INDEX idx_prices_crop_market_date
    ON historical_crop_prices (crop_id, market_id, price_date DESC);

-- Supports date-range ETL/training pulls across all crops/markets.
CREATE INDEX idx_prices_date ON historical_crop_prices (price_date);

-- ============================================================================
-- predictions
-- One row per prediction request/result. user_id is nullable to allow
-- anonymous/demo predictions; logged-in users get a history.
-- Soft-deleted so a user can remove a prediction from their dashboard
-- without breaking the FK from prediction_logs, which must keep its
-- audit trail regardless of what the user does with their own history.
-- ============================================================================
CREATE TABLE predictions (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            INTEGER REFERENCES users(id) ON DELETE SET NULL,
    crop_id            INTEGER NOT NULL REFERENCES crops(id) ON DELETE RESTRICT,
    market_id          INTEGER NOT NULL REFERENCES markets(id) ON DELETE RESTRICT,
    model_version      VARCHAR(50) NOT NULL,
    predicted_for_date DATE NOT NULL,
    predicted_price    NUMERIC(10,2) NOT NULL CHECK (predicted_price >= 0),
    confidence_score   NUMERIC(5,4) CHECK (confidence_score BETWEEN 0 AND 1),
    input_snapshot     JSONB,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at         TIMESTAMPTZ
);

CREATE INDEX idx_predictions_user ON predictions (user_id);

CREATE INDEX idx_predictions_crop_market_date
    ON predictions (crop_id, market_id, predicted_for_date);

-- Speeds up "show my active predictions" without scanning soft-deleted rows.
CREATE INDEX idx_predictions_active
    ON predictions (user_id, created_at DESC) WHERE deleted_at IS NULL;

CREATE TRIGGER trg_predictions_updated_at
    BEFORE UPDATE ON predictions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- prediction_logs
-- Immutable audit trail of every prediction request/response exchanged
-- with the ML service (what was sent, what came back, timing, failures).
-- Write-once and never updated: it exists to answer "what actually
-- happened" during an incident or model-accuracy review, so no
-- updated_at/deleted_at - retention is handled by time-based archival,
-- not by flagging rows.
--
-- ON DELETE CASCADE on prediction_id is intentional: a log with no
-- surviving prediction to explain is noise. In practice this rarely
-- fires because predictions are soft-deleted, not dropped.
-- ============================================================================
CREATE TABLE prediction_logs (
    id               BIGSERIAL PRIMARY KEY,
    prediction_id    BIGINT NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
    request_payload  JSONB NOT NULL,
    response_payload JSONB,
    status           VARCHAR(20) NOT NULL CHECK (status IN ('success', 'error', 'timeout')),
    error_message    TEXT,
    latency_ms       INTEGER CHECK (latency_ms >= 0),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_prediction_logs_prediction_id ON prediction_logs (prediction_id);

-- Supports error-rate dashboards and time-windowed log retention/archival.
CREATE INDEX idx_prediction_logs_created_at ON prediction_logs (created_at);
CREATE INDEX idx_prediction_logs_status ON prediction_logs (status) WHERE status <> 'success';
