CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(30) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "role_id" INTEGER NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "email" CITEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crops" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "variety" VARCHAR(100),
    "unit" VARCHAR(20) NOT NULL DEFAULT 'quintal',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "markets" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "district" VARCHAR(100),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "markets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historical_crop_prices" (
    "id" BIGSERIAL NOT NULL,
    "crop_id" INTEGER NOT NULL,
    "market_id" INTEGER NOT NULL,
    "price_date" DATE NOT NULL,
    "min_price" DECIMAL(12,2) NOT NULL,
    "max_price" DECIMAL(12,2) NOT NULL,
    "modal_price" DECIMAL(12,2) NOT NULL,
    "source" VARCHAR(100),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historical_crop_prices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "historical_crop_prices_price_check" CHECK ("min_price" <= "modal_price" AND "modal_price" <= "max_price")
);

-- CreateTable
CREATE TABLE "predictions" (
    "id" UUID NOT NULL,
    "crop_id" INTEGER NOT NULL,
    "market_id" INTEGER NOT NULL,
    "requested_by" UUID,
    "target_date" DATE NOT NULL,
    "predicted_price" DECIMAL(12,2) NOT NULL,
    "confidence_score" DECIMAL(5,4),
    "model_version" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "predictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prediction_logs" (
    "id" BIGSERIAL NOT NULL,
    "prediction_id" UUID,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "status" VARCHAR(20) NOT NULL,
    "error_message" TEXT,
    "latency_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prediction_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "prediction_logs_status_check" CHECK ("status" IN ('success', 'failure', 'timeout'))
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "crops_name_idx" ON "crops"("name");

-- CreateIndex
CREATE UNIQUE INDEX "crops_name_variety_key" ON "crops"("name", "variety");

-- CreateIndex
CREATE INDEX "markets_state_idx" ON "markets"("state");

-- CreateIndex
CREATE UNIQUE INDEX "markets_name_state_district_key" ON "markets"("name", "state", "district");

-- CreateIndex
CREATE INDEX "historical_crop_prices_crop_id_market_id_price_date_idx" ON "historical_crop_prices"("crop_id", "market_id", "price_date" DESC);

-- CreateIndex
CREATE INDEX "historical_crop_prices_price_date_idx" ON "historical_crop_prices"("price_date");

-- CreateIndex
CREATE UNIQUE INDEX "historical_crop_prices_crop_id_market_id_price_date_key" ON "historical_crop_prices"("crop_id", "market_id", "price_date");

-- CreateIndex
CREATE INDEX "predictions_crop_id_market_id_target_date_idx" ON "predictions"("crop_id", "market_id", "target_date" DESC);

-- CreateIndex
CREATE INDEX "predictions_requested_by_idx" ON "predictions"("requested_by");

-- CreateIndex
CREATE INDEX "prediction_logs_prediction_id_idx" ON "prediction_logs"("prediction_id");

-- CreateIndex
CREATE INDEX "prediction_logs_status_idx" ON "prediction_logs"("status");

-- CreateIndex
CREATE INDEX "prediction_logs_created_at_idx" ON "prediction_logs"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_crop_prices" ADD CONSTRAINT "historical_crop_prices_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_crop_prices" ADD CONSTRAINT "historical_crop_prices_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "markets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "markets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediction_logs" ADD CONSTRAINT "prediction_logs_prediction_id_fkey" FOREIGN KEY ("prediction_id") REFERENCES "predictions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
