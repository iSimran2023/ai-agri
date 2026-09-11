-- The ML service now trains and selects across multiple algorithms
-- (ARIMA/SARIMA/XGBoost) per crop/market. model_version already records
-- *when* a model was trained; this records *which algorithm* produced the
-- prediction, so "model used" is queryable without parsing prediction_logs JSON.
ALTER TABLE "predictions" ADD COLUMN "model_name" VARCHAR(20);
