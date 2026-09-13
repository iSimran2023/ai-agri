const AppError = require("../../utils/AppError");

/**
 * Decision-support engine — turns a forecast into SELL / HOLD / MONITOR.
 *
 * Pure, deterministic, rule-based: same inputs always produce the same
 * output, no ML/randomness in this file. It is a chain of independent,
 * named checks — the recommendation never comes down to one arbitrary
 * percentage cutoff. In order:
 *
 *  1. Confidence gate — if the forecast itself isn't confident
 *     (confidence < MIN_CONFIDENCE), nothing downstream is trustworthy
 *     enough to act on -> MONITOR.
 *  2. Trend-consistency gate — if an independently-computed trend label is
 *     supplied (e.g. from the ML service's trailing-average trend) and it
 *     points the opposite direction from the expected % change computed
 *     here, the two disagree on what is even happening -> MONITOR. (A
 *     "stable" trend does not conflict with a marginal computed change —
 *     the two are calibrated against different baselines by design.)
 *  3. Signal-vs-noise gate — the expected change must both clear a flat/
 *     rounding floor (FLAT_PCT) AND be large relative to this market's
 *     ordinary day-to-day movement (signalToNoise = |expectedChangePct| /
 *     volatilityPct). The bar for #2 rises with forecast horizon: a 30-day
 *     forecast compounds more uncertainty than a 7-day one, scaled by
 *     sqrt(horizon / BASELINE_HORIZON_DAYS) — the standard random-walk
 *     assumption that forecast error grows with the square root of time.
 *     Failing either half -> MONITOR.
 *  4. Direction — only once every gate above passes does the sign of the
 *     expected change decide SELL (price expected to fall) vs HOLD (price
 *     expected to rise).
 *
 * Every branch returns {action, reason, ...facts}: facts carries every
 * number the reason references, so the decision is auditable from the
 * response alone without re-deriving anything. reason always ends with
 * DISCLAIMER — this engine describes what the data suggests, it never
 * promises a profitable outcome.
 *
 * To tune: every threshold is a named constant below with the reasoning
 * next to it — change the constant, not the branching logic.
 */
const MIN_CONFIDENCE = 0.6; // below this the forecast is not worth acting on
const FLAT_PCT = 1.0; // moves under this are rounding, whatever the volatility
const MIN_SIGNAL_TO_NOISE = 1.0; // expected move must clear this market's own day-to-day noise
const HIGH_VOLATILITY_PCT = 8.0; // a mandi this jumpy deserves a caveat either way
const BASELINE_HORIZON_DAYS = 7; // the horizon MIN_SIGNAL_TO_NOISE is calibrated for
const HORIZON_UNCERTAINTY_EXPONENT = 0.5; // sqrt-of-time growth in forecast uncertainty

const DISCLAIMER =
  "This is a statistical projection based on historical price patterns, not a guarantee of future price movement or profit.";

function pct(n) {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

function directionOf(expectedChangePct) {
  if (expectedChangePct > FLAT_PCT) return "up";
  if (expectedChangePct < -FLAT_PCT) return "down";
  return "flat";
}

// Longer horizons carry more compounding forecast uncertainty, so the
// signal-vs-noise bar rises with horizon — never relaxes below the
// baseline for horizons shorter than BASELINE_HORIZON_DAYS.
function requiredSignalToNoise(horizon) {
  const factor = Math.pow(Math.max(horizon, 1) / BASELINE_HORIZON_DAYS, HORIZON_UNCERTAINTY_EXPONENT);
  return MIN_SIGNAL_TO_NOISE * Math.max(1, factor);
}

function withDisclaimer(reason) {
  return `${reason} ${DISCLAIMER}`;
}

/**
 * @param {number} currentPrice
 * @param {number} predictedPrice
 * @param {number} volatilityPct - trailing daily volatility, in percent
 * @param {number} [confidence] - 0..1, forecast confidence/interval-derived
 * @param {number} [horizon] - forecast horizon in days (defaults to the baseline, i.e. no horizon penalty)
 * @param {"up"|"down"|"stable"} [trend] - independently-computed trend label, if available
 */
function recommend({
  currentPrice,
  predictedPrice,
  volatilityPct,
  confidence = 1,
  horizon = BASELINE_HORIZON_DAYS,
  trend,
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
  const requiredSnr = requiredSignalToNoise(horizon);
  const computedDirection = directionOf(expectedChangePct);
  const trendConflict =
    trend != null && trend !== "stable" && computedDirection !== "flat" && trend !== computedDirection;

  const facts = {
    expectedChangePct,
    signalToNoise,
    requiredSignalToNoise: requiredSnr,
    volatilityPct,
    confidence,
    horizon,
    trend: trend ?? null,
    noisy,
  };

  // 1. Confidence gate
  if (confidence < MIN_CONFIDENCE) {
    return {
      action: "MONITOR",
      ...facts,
      reason: withDisclaimer(
        `The forecast for this crop is not reliable enough to act on ` +
          `(confidence ${(confidence * 100).toFixed(0)}%, below the ${MIN_CONFIDENCE * 100}% bar). ` +
          `Watch the mandi for a few more days before committing.`,
      ),
    };
  }

  // 2. Trend-consistency gate
  if (trendConflict) {
    return {
      action: "MONITOR",
      ...facts,
      reason: withDisclaimer(
        `The expected price change (${pct(expectedChangePct)}) points ${computedDirection}, but the market's ` +
          `recent trend is ${trend}. These two signals disagree, so the forecast is not conclusive right now.`,
      ),
    };
  }

  // 3. Signal-vs-noise gate (horizon-adjusted)
  if (Math.abs(expectedChangePct) < FLAT_PCT || signalToNoise < requiredSnr) {
    const horizonNote =
      horizon > BASELINE_HORIZON_DAYS
        ? ` (the bar is higher than usual here because this is a ${horizon}-day forecast, which carries more compounding uncertainty than a ${BASELINE_HORIZON_DAYS}-day one)`
        : "";
    return {
      action: "MONITOR",
      ...facts,
      reason: withDisclaimer(
        `Price is expected to move ${pct(expectedChangePct)}, which is within this market's normal ` +
          `day-to-day swing of ${volatilityPct.toFixed(1)}%${horizonNote}. There is no real signal here — ` +
          `holding or selling is a coin flip, so wait for a clearer move.`,
      ),
    };
  }

  // 4. Direction — every gate above has passed
  if (expectedChangePct < 0) {
    return {
      action: "SELL",
      ...facts,
      reason: withDisclaimer(
        `Price is expected to fall ${pct(expectedChangePct)} (from ₹${currentPrice.toFixed(2)} to ` +
          `₹${predictedPrice.toFixed(2)}) over the next ${horizon} day(s), a drop ${signalToNoise.toFixed(1)}x larger ` +
          `than normal price movement here. Selling sooner avoids riding the expected decline.` +
          (noisy
            ? ` This market is volatile (${volatilityPct.toFixed(1)}% daily), so do not wait for a better peak.`
            : ""),
      ),
    };
  }

  return {
    action: "HOLD",
    ...facts,
    reason: withDisclaimer(
      `Price is expected to rise ${pct(expectedChangePct)} (from ₹${currentPrice.toFixed(2)} to ` +
        `₹${predictedPrice.toFixed(2)}) over the next ${horizon} day(s), a gain ${signalToNoise.toFixed(1)}x larger ` +
        `than normal price movement here, so holding rather than selling today looks favorable.` +
        (noisy
          ? ` This market is volatile (${volatilityPct.toFixed(1)}% daily), so the gain is not assured — consider selling part of the stock.`
          : ""),
    ),
  };
}

module.exports = {
  recommend,
  MIN_SIGNAL_TO_NOISE,
  MIN_CONFIDENCE,
  FLAT_PCT,
  HIGH_VOLATILITY_PCT,
  BASELINE_HORIZON_DAYS,
  HORIZON_UNCERTAINTY_EXPONENT,
  DISCLAIMER,
};
