import { useEffect, useMemo, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import cropsService from "../../services/cropsService";
import marketsService from "../../services/marketsService";
import pricesService from "../../services/pricesService";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";

const ALL = "all";
const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const formatPrice = (value) =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? "-"
    : `Rs. ${Number(value).toFixed(2)}`;
const formatPercent = (value) =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? "-"
    : `${value >= 0 ? "+" : ""}${Number(value).toFixed(1)}%`;
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
      }).format(new Date(value))
    : "-";

function metricChange(points, days) {
  if (points.length < 2) return null;
  const latest = points[points.length - 1];
  const threshold = latest.date.getTime() - days * 86400000;
  const previous =
    points.filter((point) => point.date.getTime() <= threshold).at(-1) ||
    points[0];
  if (!previous.value) return null;
  return ((latest.value - previous.value) / previous.value) * 100;
}

function volatility(points) {
  if (points.length < 2) return null;
  const mean =
    points.reduce((sum, point) => sum + point.value, 0) / points.length;
  if (!mean) return null;
  const variance =
    points.reduce((sum, point) => sum + (point.value - mean) ** 2, 0) /
    points.length;
  return (Math.sqrt(variance) / mean) * 100;
}

function buildPoints(prices, cropId, marketId) {
  return prices
    .filter(
      (price) =>
        String(getValue(price, "crop_id")) === String(cropId) &&
        (marketId === ALL ||
          String(getValue(price, "market_id")) === String(marketId)),
    )
    .reduce((grouped, price) => {
      const date = getValue(price, "price_date");
      const values = grouped.get(date) || [];
      values.push(Number(getValue(price, "modal_price")));
      grouped.set(date, values);
      return grouped;
    }, new Map());
}

function AnalyticsStat({
  label,
  value,
  icon: Icon,
  color = "primary.main",
  detail,
}) {
  return (
    <Paper
      sx={{
        p: 2.25,
        height: "100%",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
      >
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={700} sx={{ mt: 1 }}>
            {value}
          </Typography>
          {detail && (
            <Typography variant="caption" color="text.secondary">
              {detail}
            </Typography>
          )}
        </Box>
        <Icon sx={{ color }} />
      </Stack>
    </Paper>
  );
}

function TrendChart({ points, comparison }) {
  if (!points.length)
    return (
      <EmptyState
        icon={ShowChartIcon}
        title="No trend data for this selection"
        description="Choose a crop and market with at least two historical price records."
      />
    );
  const maxValue = Math.max(...points.map((point) => point.value));
  const minValue = Math.min(...points.map((point) => point.value));
  const range = Math.max(maxValue - minValue, 1);
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Box
        sx={{ minWidth: 680, height: 330, position: "relative", px: 2, pt: 2 }}
      >
        <Stack
          direction="row"
          alignItems="flex-end"
          spacing={1}
          sx={{
            position: "absolute",
            inset: "18px 22px 55px",
            borderLeft: "1px solid",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          {points.map((point, index) => (
            <Box
              key={`${point.date.toISOString()}-${index}`}
              sx={{
                flex: 1,
                height: "100%",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                minWidth: 22,
              }}
            >
              <Box
                sx={{
                  width: comparison ? 16 : 11,
                  height: `${Math.max(((point.value - minValue) / range) * 100, 5)}%`,
                  bgcolor: comparison ? "#4d6fbe" : "#2e7d32",
                  borderRadius: "4px 4px 0 0",
                }}
              />
            </Box>
          ))}
        </Stack>
        <Stack
          direction="row"
          spacing={2}
          sx={{ position: "absolute", bottom: 8, left: 18 }}
        >
          <Typography variant="caption">
            <Box
              component="span"
              sx={{
                display: "inline-block",
                width: 10,
                height: 10,
                bgcolor: comparison ? "#4d6fbe" : "#2e7d32",
                mr: 0.5,
              }}
            />
            {comparison ? "Crop comparison average" : "Selected price average"}
          </Typography>
        </Stack>
        <Stack
          direction="row"
          justifyContent="space-between"
          sx={{ position: "absolute", bottom: 30, left: 18, right: 10 }}
        >
          {points
            .filter(
              (_, index) =>
                index === 0 ||
                index === points.length - 1 ||
                index % Math.ceil(points.length / 5) === 0,
            )
            .map((point) => (
              <Typography key={point.date.toISOString()} variant="caption">
                {formatDate(point.date)}
              </Typography>
            ))}
        </Stack>
      </Box>
    </Box>
  );
}

function Trends() {
  const [crops, setCrops] = useState([]);
  const [prices, setPrices] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState("");
  const [selectedMarket, setSelectedMarket] = useState(ALL);
  const [comparisonCrops, setComparisonCrops] = useState([]);
  const [range, setRange] = useState("90");
  const [changePeriod, setChangePeriod] = useState("7");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      cropsService.list({ page: 1, limit: 200 }),
      pricesService.list({ page: 1, limit: 100 }),
      marketsService.list(),
    ])
      .then(([cropResult, priceResult, marketResult]) => {
        const nextCrops = cropResult.items || [];
        const knownMarkets = new Map(
          (marketResult || []).map((market) => [String(market.id), market]),
        );
        (priceResult.items || []).forEach((price) => {
          const id = String(getValue(price, "market_id"));
          if (!knownMarkets.has(id))
            knownMarkets.set(id, { id: Number(id), name: `Market #${id}` });
        });
        setCrops(nextCrops);
        setPrices(priceResult.items || []);
        setMarkets(
          [...knownMarkets.values()].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        );
        if (nextCrops[0]) {
          setSelectedCrop(String(nextCrops[0].id));
          setComparisonCrops([String(nextCrops[0].id)]);
        }
      })
      .catch((requestError) =>
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            "Unable to load market analytics.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  // The initial load is the newest 100 rows across every crop (~3 days each),
  // too short for a trend. Pull each charted crop's own recent history.
  const loadedCrops = useRef(new Set());
  useEffect(() => {
    const missing = [selectedCrop, ...comparisonCrops].filter(
      (id) => id && !loadedCrops.current.has(id),
    );
    missing.forEach((id) => loadedCrops.current.add(id));
    if (!missing.length) return;
    Promise.all(
      missing.map((cropId) =>
        pricesService.list({ page: 1, limit: 100, cropId }),
      ),
    )
      .then((results) =>
        setPrices((current) => {
          const byId = new Map(current.map((price) => [price.id, price]));
          results.forEach((result) =>
            (result.items || []).forEach((price) => byId.set(price.id, price)),
          );
          return [...byId.values()];
        }),
      )
      .catch((requestError) =>
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            "Unable to load price history.",
        ),
      );
  }, [selectedCrop, comparisonCrops]);

  const cropName = useMemo(
    () =>
      Object.fromEntries(
        crops.map((crop) => [
          crop.id,
          crop.variety ? `${crop.name} (${crop.variety})` : crop.name,
        ]),
      ),
    [crops],
  );
  const marketName = useMemo(
    () => Object.fromEntries(markets.map((market) => [market.id, market.name])),
    [markets],
  );
  const marketOptions = useMemo(
    () =>
      [...new Set(prices.map((price) => getValue(price, "market_id")))]
        .filter(Boolean)
        .sort((a, b) => a - b),
    [prices],
  );
  const selectedPoints = useMemo(
    () =>
      [...buildPoints(prices, selectedCrop, selectedMarket).entries()]
        .map(([date, values]) => ({
          date: new Date(date),
          value: values.reduce((sum, value) => sum + value, 0) / values.length,
        }))
        .sort((a, b) => a.date - b.date)
        .filter(
          (point, _, all) =>
            range === ALL ||
            point.date >=
              new Date(
                Math.max(...all.map((item) => item.date.getTime())) -
                  Number(range) * 86400000,
              ),
        ),
    [prices, selectedCrop, selectedMarket, range],
  );
  const comparisonPoints = useMemo(() => {
    const byDate = new Map();
    comparisonCrops.forEach((cropId) =>
      buildPoints(prices, cropId, selectedMarket).forEach((values, date) => {
        const current = byDate.get(date) || [];
        current.push(...values);
        byDate.set(date, current);
      }),
    );
    return [...byDate.entries()]
      .map(([date, values]) => ({
        date: new Date(date),
        value: values.reduce((sum, value) => sum + value, 0) / values.length,
      }))
      .sort((a, b) => a.date - b.date);
  }, [prices, comparisonCrops, selectedMarket]);
  const dailyChange = metricChange(selectedPoints, 1);
  const periodChange = metricChange(selectedPoints, Number(changePeriod));
  const monthlyChange = metricChange(selectedPoints, 30);
  const selectedVolatility = volatility(selectedPoints);

  const summaries = useMemo(
    () =>
      crops
        .map((crop) => {
          const points = [...buildPoints(prices, crop.id, ALL).entries()]
            .map(([date, values]) => ({
              date: new Date(date),
              value:
                values.reduce((sum, value) => sum + value, 0) / values.length,
            }))
            .sort((a, b) => a.date - b.date);
          return {
            crop,
            points,
            change: metricChange(points, 30),
            volatility: volatility(points),
          };
        })
        .filter((item) => item.points.length >= 2),
    [crops, prices],
  );
  const highestIncreasing = summaries
    .filter((item) => item.change !== null)
    .sort((a, b) => b.change - a.change)[0];
  const highestDecreasing = summaries
    .filter((item) => item.change !== null)
    .sort((a, b) => a.change - b.change)[0];
  const mostVolatile = summaries
    .filter((item) => item.volatility !== null)
    .sort((a, b) => b.volatility - a.volatility)[0];
  const mostStable = summaries
    .filter((item) => item.volatility !== null)
    .sort((a, b) => a.volatility - b.volatility)[0];

  if (loading)
    return (
      <Stack spacing={3}>
        <Skeleton variant="rounded" height={120} />
        <Skeleton variant="rounded" height={360} />
        <Skeleton variant="rounded" height={220} />
      </Stack>
    );
  if (error) return <ErrorState message={error} />;
  if (!prices.length)
    return (
      <EmptyState
        icon={InsightsOutlinedIcon}
        title="No historical data to analyze"
        description="Add historical market price records to unlock trend, volatility, and crop comparison analytics."
      />
    );

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography
          variant="overline"
          color="primary.main"
          fontWeight={700}
          letterSpacing=".12em"
        >
          Analytical workspace
        </Typography>
        <Typography
          variant="h3"
          sx={{
            fontWeight: 700,
            color: "#173f35",
            fontSize: { xs: "2rem", md: "2.65rem" },
          }}
        >
          Market Trends & Analytics
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Study price movement, comparison, and market stability from recorded
          observations.
        </Typography>
      </Box>
      <Paper
        sx={{
          p: { xs: 2, md: 2.5 },
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
          <FormControl size="small" fullWidth>
            <InputLabel>Crop</InputLabel>
            <Select
              label="Crop"
              value={selectedCrop}
              onChange={(event) => setSelectedCrop(event.target.value)}
            >
              {crops.map((crop) => (
                <MenuItem key={crop.id} value={String(crop.id)}>
                  {cropName[crop.id]}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth>
            <InputLabel>Market</InputLabel>
            <Select
              label="Market"
              value={selectedMarket}
              onChange={(event) => setSelectedMarket(event.target.value)}
            >
              <MenuItem value={ALL}>All observed markets</MenuItem>
              {marketOptions.map((id) => (
                <MenuItem key={id} value={String(id)}>
                  {marketName[id] || `Market #${id}`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth>
            <InputLabel>Date range</InputLabel>
            <Select
              label="Date range"
              value={range}
              onChange={(event) => setRange(event.target.value)}
            >
              <MenuItem value="30">Last 30 days</MenuItem>
              <MenuItem value="90">Last 90 days</MenuItem>
              <MenuItem value="365">Last year</MenuItem>
              <MenuItem value={ALL}>All available</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Paper>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <AnalyticsStat
            label="Daily change"
            value={formatPercent(dailyChange)}
            icon={AssessmentOutlinedIcon}
            color={dailyChange >= 0 ? "success.main" : "error.main"}
            detail="Latest observation vs previous day"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <AnalyticsStat
            label="Selected period change"
            value={formatPercent(periodChange)}
            icon={ShowChartIcon}
            color={periodChange >= 0 ? "success.main" : "error.main"}
            detail={`${changePeriod}-day comparison`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <AnalyticsStat
            label="Monthly change"
            value={formatPercent(monthlyChange)}
            icon={TrendingUpIcon}
            detail="Latest observation vs prior month"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <AnalyticsStat
            label="Volatility score"
            value={
              selectedVolatility === null
                ? "-"
                : `${selectedVolatility.toFixed(1)}%`
            }
            icon={AssessmentOutlinedIcon}
            color="warning.main"
            detail="Calculated coefficient of variation"
          />
        </Grid>
      </Grid>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Paper
            sx={{
              p: { xs: 2, md: 3 },
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ mb: 2 }}
            >
              <ShowChartIcon color="primary" />
              <Typography variant="h5" fontWeight={700} color="#173f35">
                Price Trend Chart
              </Typography>
            </Stack>
            <TrendChart points={selectedPoints} />
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Paper
            sx={{
              p: { xs: 2, md: 3 },
              height: "100%",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography
              variant="h5"
              fontWeight={700}
              color="#173f35"
              sx={{ mb: 2 }}
            >
              Crop Comparison
            </Typography>
            <FormControl fullWidth size="small">
              <InputLabel>Compare crops</InputLabel>
              <Select
                multiple
                label="Compare crops"
                value={comparisonCrops}
                onChange={(event) => setComparisonCrops(event.target.value)}
                renderValue={(values) =>
                  values.map((id) => cropName[id]).join(", ")
                }
              >
                {crops.map((crop) => (
                  <MenuItem key={crop.id} value={String(crop.id)}>
                    {cropName[crop.id]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Box sx={{ mt: 2 }}>
              <TrendChart points={comparisonPoints} comparison />
            </Box>
          </Paper>
        </Grid>
      </Grid>
      <Paper
        sx={{
          p: { xs: 2, md: 3 },
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          gap={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h5" fontWeight={700} color="#173f35">
              Historical Comparison
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Current selected-crop price compared with earlier recorded
              observations.
            </Typography>
          </Box>
          <FormControl size="small" sx={{ minWidth: 170 }}>
            <InputLabel>Comparison period</InputLabel>
            <Select
              label="Comparison period"
              value={changePeriod}
              onChange={(event) => setChangePeriod(event.target.value)}
            >
              <MenuItem value="7">Previous 7 days</MenuItem>
              <MenuItem value="30">Previous 30 days</MenuItem>
              <MenuItem value="365">Previous year</MenuItem>
            </Select>
          </FormControl>
        </Stack>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Observation</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Average Price</TableCell>
                <TableCell align="right">Change</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>Latest</TableCell>
                <TableCell>{formatDate(selectedPoints.at(-1)?.date)}</TableCell>
                <TableCell align="right">
                  {formatPrice(selectedPoints.at(-1)?.value)}
                </TableCell>
                <TableCell align="right">
                  {formatPercent(periodChange)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Earlier available</TableCell>
                <TableCell>{formatDate(selectedPoints[0]?.date)}</TableCell>
                <TableCell align="right">
                  {formatPrice(selectedPoints[0]?.value)}
                </TableCell>
                <TableCell align="right">-</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      <Box>
        <Typography
          variant="h5"
          fontWeight={700}
          color="#173f35"
          sx={{ mb: 2 }}
        >
          Market Summary
        </Typography>
        <Grid container spacing={2}>
          {[
            [
              "Highest Increasing Crop",
              highestIncreasing,
              ArrowUpwardIcon,
              "success.main",
              "change",
            ],
            [
              "Highest Decreasing Crop",
              highestDecreasing,
              ArrowDownwardIcon,
              "error.main",
              "change",
            ],
            [
              "Most Volatile Crop",
              mostVolatile,
              TrendingUpIcon,
              "warning.main",
              "volatility",
            ],
            [
              "Most Stable Crop",
              mostStable,
              TrendingDownIcon,
              "info.main",
              "volatility",
            ],
          ].map(([label, item, Icon, color, metric]) => (
            <Grid key={label} size={{ xs: 12, sm: 6, md: 3 }}>
              <AnalyticsStat
                label={label}
                value={item ? cropName[item.crop.id] : "-"}
                icon={Icon}
                color={color}
                detail={
                  item
                    ? `${metric === "change" ? formatPercent(item.change) : `${item.volatility.toFixed(1)}% volatility`}`
                    : "Requires at least two observations"
                }
              />
            </Grid>
          ))}
        </Grid>
      </Box>
      <Alert severity="info">
        Analytical values are calculated from the historical price records
        returned by the API. Volatility is the coefficient of variation of
        recorded modal prices; no ML volatility score is substituted when model
        data is unavailable.
      </Alert>
    </Stack>
  );
}

export default Trends;
