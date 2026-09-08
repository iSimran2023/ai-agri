const predictionsService = require("../predictions/predictions.service");
const AppError = require("../../utils/AppError");

// A forecast is only actionable when the expected move is bigger than the
// noise the price makes anyway. Everything below is calibrated against that
// single idea; the numbers are the knobs, the idea is the logic.
const MIN_SIGNAL_TO_NOISE = 1.0; // expected move must clear one day's volatility
const MIN_CONFIDENCE = 0.6; // below this the forecast is not worth acting on
const FLAT_PCT = 1.0; // moves under this are rounding, whatever the volatility
const HIGH_VOLATILITY_PCT = 8.0; // a mandi this jumpy deserves a caveat either way

function pct(n) {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

/**
 * Pure decision function — no I/O, so it is trivially testable and can be
 * reused by the batch/alerting path later without dragging HTTP along.
 */
function recommend({
  currentPrice,
  predictedPrice,
  volatilityPct,
  confidence = 1,
}) {
  if (!(currentPrice > 0)) {
    throw new AppError(
      "currentPrice must be greater than zero",
      400,
      "ValidationError",
    );
  }

  const expectedChangePct =
    ((predictedPrice - currentPrice) / currentPrice) * 100;
  // Guard the divide: a perfectly flat series has zero volatility, and any
  // move at all is then infinitely significant — which is true, but Infinity
  // is a bad thing to hand a farmer.
  const signalToNoise =
    volatilityPct > 0 ? Math.abs(expectedChangePct) / volatilityPct : Infinity;
  const noisy = volatilityPct >= HIGH_VOLATILITY_PCT;

  const facts = {
    expectedChangePct,
    signalToNoise,
    volatilityPct,
    confidence,
    noisy,
  };

  if (confidence < MIN_CONFIDENCE) {
    return {
      action: "MONITOR",
      ...facts,
      reason:
        `The forecast for this crop is not reliable enough to act on ` +
        `(confidence ${(confidence * 100).toFixed(0)}%, below the ${MIN_CONFIDENCE * 100}% bar). ` +
        `Watch the mandi for a few more days before committing.`,
    };
  }

  if (
    Math.abs(expectedChangePct) < FLAT_PCT ||
    signalToNoise < MIN_SIGNAL_TO_NOISE
  ) {
    return {
      action: "MONITOR",
      ...facts,
      reason:
        `Price is expected to move ${pct(expectedChangePct)}, which is within this market's ` +
        `normal day-to-day swing of ${volatilityPct.toFixed(1)}%. There is no real signal here — ` +
        `holding or selling is a coin flip, so wait for a clearer move.`,
    };
  }

  if (expectedChangePct < 0) {
    return {
      action: "SELL",
      ...facts,
      reason:
        `Price is expected to fall ${pct(expectedChangePct)} (from ₹${currentPrice.toFixed(2)} to ` +
        `₹${predictedPrice.toFixed(2)}), a drop ${signalToNoise.toFixed(1)}x larger than normal ` +
        `price movement here. Selling now avoids the decline.` +
        (noisy
          ? ` This market is volatile (${volatilityPct.toFixed(1)}% daily), so do not wait for a better peak.`
          : ""),
    };
  }

  return {
    action: "HOLD",
    ...facts,
    reason:
      `Price is expected to rise ${pct(expectedChangePct)} (from ₹${currentPrice.toFixed(2)} to ` +
      `₹${predictedPrice.toFixed(2)}), a gain ${signalToNoise.toFixed(1)}x larger than normal ` +
      `price movement here. Holding should earn more than selling today.` +
      (noisy
        ? ` This market is volatile (${volatilityPct.toFixed(1)}% daily), so the gain is not guaranteed — consider selling part of the stock.`
        : ""),
  };
}

const advisoryService = {
  recommend,

  getAdvisory: async ({ cropId, marketId, horizon }) => {
    const p = await predictionsService.getPrediction({
      cropId,
      marketId,
      horizon,
      persist: false,
    });

    const advice = recommend({
      currentPrice: p.current_price,
      predictedPrice: p.predicted_price,
      volatilityPct: p.volatility_pct,
      confidence: p.confidence,
    });

    return {
      crop_id: p.crop_id,
      market_id: p.market_id,
      current_price: p.current_price,
      predicted_price: p.predicted_price,
      forecast_date: p.forecast_date,
      ...advice,
    };
  },
};

module.exports = advisoryService;
