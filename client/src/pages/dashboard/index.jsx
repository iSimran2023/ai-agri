import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import InputAdornment from "@mui/material/InputAdornment";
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
import TablePagination from "@mui/material/TablePagination";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AgricultureIcon from "@mui/icons-material/Agriculture";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import ForestOutlinedIcon from "@mui/icons-material/ForestOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import SearchIcon from "@mui/icons-material/Search";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { LineChart } from "@mui/x-charts/LineChart";
import StatCard from "../../components/common/StatCard";
import cropsService from "../../services/cropsService";
import marketsService from "../../services/marketsService";
import predictionsService from "../../services/predictionsService";
import pricesService from "../../services/pricesService";

const ALL = "all";

const getValue = (row, snakeCase, camelCase = snakeCase) =>
  row?.[camelCase] ?? row?.[snakeCase];
const cropLabel = (crop) =>
  crop?.variety
    ? `${crop.name} (${crop.variety})`
    : crop?.name || "Unknown crop";
const marketLabel = (marketId) =>
  marketId ? `Market #${marketId}` : "Market unavailable";
const formatPrice = (value) =>
  value === null || value === undefined || value === ""
    ? "-"
    : `Rs. ${Number(value).toFixed(2)}`;
const formatDate = (value) => {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

const getTrend = (price, prices) => {
  const currentDate = new Date(getValue(price, "price_date"));
  const previous = prices
    .filter(
      (item) =>
        getValue(item, "crop_id") === getValue(price, "crop_id") &&
        getValue(item, "market_id") === getValue(price, "market_id"),
    )
    .filter((item) => new Date(getValue(item, "price_date")) < currentDate)
    .sort(
      (a, b) =>
        new Date(getValue(b, "price_date")) -
        new Date(getValue(a, "price_date")),
    )[0];

  if (!previous) return { label: "Stable", value: 0 };
  const currentValue = Number(getValue(price, "modal_price"));
  const previousValue = Number(getValue(previous, "modal_price"));
  const value = previousValue
    ? ((currentValue - previousValue) / previousValue) * 100
    : 0;
  if (value > 0.5) return { label: "Increasing", value };
  if (value < -0.5) return { label: "Decreasing", value };
  return { label: "Stable", value };
};

function TrendChip({ trend }) {
  const isUp = trend.label === "Increasing";
  const isDown = trend.label === "Decreasing";
  return (
    <Chip
      size="small"
      icon={
        isUp ? (
          <TrendingUpIcon />
        ) : isDown ? (
          <TrendingDownIcon />
        ) : (
          <TrendingFlatIcon />
        )
      }
      label={`${trend.label}${trend.value ? ` ${trend.value > 0 ? "+" : ""}${trend.value.toFixed(1)}%` : ""}`}
      color={isUp ? "success" : isDown ? "error" : "default"}
      variant={isUp || isDown ? "outlined" : "filled"}
    />
  );
}

function SectionHeading({ eyebrow, title, action }) {
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="flex-start"
      gap={2}
      sx={{ mb: 2.5 }}
    >
      <Box>
        {eyebrow && (
          <Typography
            variant="overline"
            color="primary.main"
            fontWeight={700}
            letterSpacing=".12em"
          >
            {eyebrow}
          </Typography>
        )}
        <Typography variant="h5" sx={{ fontWeight: 700, color: "#173f35" }}>
          {title}
        </Typography>
      </Box>
      {action}
    </Stack>
  );
}

function DashboardLoading() {
  return (
    <Stack spacing={3}>
      <Skeleton variant="rounded" height={100} />
      <Grid container spacing={2}>
        {[1, 2, 3, 4].map((item) => (
          <Grid key={item} size={{ xs: 12, sm: 6, md: 3 }}>
            <Skeleton variant="rounded" height={116} />
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Skeleton variant="rounded" height={430} />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Skeleton variant="rounded" height={430} />
        </Grid>
      </Grid>
    </Stack>
  );
}

function Dashboard() {
  const [crops, setCrops] = useState([]);
  const [prices, setPrices] = useState([]);
  const [priceTotal, setPriceTotal] = useState(0);
  const [activeMarkets, setActiveMarkets] = useState(0);
  const [recommendations, setRecommendations] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recommendationLoading, setRecommendationLoading] = useState(true);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [error, setError] = useState("");
  const [forecastError, setForecastError] = useState("");
  const [selectedCrop, setSelectedCrop] = useState(ALL);
  const [selectedMarket, setSelectedMarket] = useState(ALL);
  const [dateRange, setDateRange] = useState("all");
  const [search, setSearch] = useState("");
  const [tableCrop, setTableCrop] = useState(ALL);
  const [tableMarket, setTableMarket] = useState(ALL);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(8);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      cropsService.list({ page: 1, limit: 200 }),
      pricesService.list({ page: 1, limit: 100 }),
      marketsService.page({ page: 1, limit: 1, status: "active" }),
    ])
      .then(([cropsData, pricesData, activeMarketsData]) => {
        if (cancelled) return;
        setActiveMarkets(activeMarketsData?.total || 0);
        setCrops(cropsData?.items || []);
        setPrices(pricesData?.items || []);
        setPriceTotal(pricesData?.total || pricesData?.items?.length || 0);
      })
      .catch((requestError) => {
        if (!cancelled)
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Unable to load dashboard data.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cropNameById = useMemo(
    () => Object.fromEntries(crops.map((crop) => [crop.id, cropLabel(crop)])),
    [crops],
  );
  const marketOptions = useMemo(
    () =>
      [...new Set(prices.map((price) => getValue(price, "market_id")))]
        .filter(Boolean)
        .sort((a, b) => a - b),
    [prices],
  );
  const cropOptionsWithPrices = useMemo(
    () =>
      crops.filter((crop) =>
        prices.some((price) => getValue(price, "crop_id") === crop.id),
      ),
    [crops, prices],
  );

  const latestByPair = useMemo(() => {
    const byPair = new Map();
    prices
      .slice()
      .sort(
        (a, b) =>
          new Date(getValue(b, "price_date")) -
          new Date(getValue(a, "price_date")),
      )
      .forEach((price) => {
        const key = `${getValue(price, "crop_id")}-${getValue(price, "market_id")}`;
        if (!byPair.has(key)) byPair.set(key, price);
      });
    return [...byPair.values()];
  }, [prices]);

  const chartCropId =
    selectedCrop === ALL
      ? getValue(prices[0], "crop_id")
      : Number(selectedCrop);
  const chartMarketId =
    selectedMarket === ALL ? undefined : Number(selectedMarket);

  const chartPrices = useMemo(() => {
    const matching = prices.filter(
      (price) =>
        getValue(price, "crop_id") === chartCropId &&
        (!chartMarketId || getValue(price, "market_id") === chartMarketId),
    );
    if (!matching.length) return [];
    const latestDate = Math.max(
      ...matching.map((price) =>
        new Date(getValue(price, "price_date")).getTime(),
      ),
    );
    const rangeStart =
      dateRange === "all"
        ? 0
        : latestDate - Number(dateRange) * 24 * 60 * 60 * 1000;
    const byDate = new Map();
    matching.forEach((price) => {
      const date = String(getValue(price, "price_date")).slice(0, 10);
      const values = byDate.get(date) || [];
      values.push(Number(getValue(price, "modal_price")));
      byDate.set(date, values);
    });
    return [...byDate.entries()]
      .filter(([date]) => new Date(date).getTime() >= rangeStart)
      .sort(([a], [b]) => new Date(a) - new Date(b))
      .map(([date, values]) => ({
        date,
        value: values.reduce((sum, value) => sum + value, 0) / values.length,
      }));
  }, [prices, chartCropId, chartMarketId, dateRange]);

  useEffect(() => {
    let cancelled = false;
    if (!chartCropId) {
      setForecastLoading(false);
      return undefined;
    }
    predictionsService
      .predict(chartCropId, { marketId: chartMarketId, horizon: 7 })
      .then((result) => {
        if (!cancelled) {
          setForecast(result);
          setForecastError("");
        }
      })
      .catch((requestError) => {
        if (!cancelled)
          setForecastError(
            requestError.response?.data?.message ||
              "Forecast unavailable for this selection.",
          );
      })
      .finally(() => {
        if (!cancelled) setForecastLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chartCropId, chartMarketId]);

  useEffect(() => {
    let cancelled = false;
    const pairs = latestByPair.slice(0, 4);
    if (!pairs.length) {
      setRecommendationLoading(false);
      return undefined;
    }
    Promise.allSettled(
      pairs.map((price) =>
        predictionsService.advise(getValue(price, "crop_id"), {
          marketId: getValue(price, "market_id"),
          horizon: 7,
        }),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        setRecommendations(
          results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value),
        );
      })
      .finally(() => {
        if (!cancelled) setRecommendationLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [latestByPair]);

  const filteredRows = useMemo(
    () =>
      prices
        .filter(
          (price) =>
            !search ||
            `${cropNameById[getValue(price, "crop_id")] || getValue(price, "crop_id")} ${marketLabel(getValue(price, "market_id"))}`
              .toLowerCase()
              .includes(search.toLowerCase()),
        )
        .filter(
          (price) =>
            tableCrop === ALL ||
            getValue(price, "crop_id") === Number(tableCrop),
        )
        .filter(
          (price) =>
            tableMarket === ALL ||
            getValue(price, "market_id") === Number(tableMarket),
        )
        .sort(
          (a, b) =>
            new Date(getValue(b, "price_date")) -
            new Date(getValue(a, "price_date")),
        ),
    [prices, search, tableCrop, tableMarket, cropNameById],
  );

  const activeForecast =
    forecast &&
    forecast.crop_id === chartCropId &&
    (!chartMarketId || forecast.market_id === chartMarketId)
      ? forecast
      : null;
  const forecastBusy =
    forecastLoading ||
    (Boolean(chartCropId) && !activeForecast && !forecastError);
  const historicalDates = chartPrices.map((point) => point.date);
  const forecastDate = activeForecast?.forecast_date;
  const chartDates =
    forecastDate && !historicalDates.includes(forecastDate)
      ? [...historicalDates, forecastDate]
      : historicalDates;
  const historicalSeries = chartDates.map((date) =>
    historicalDates.includes(date)
      ? chartPrices.find((point) => point.date === date)?.value
      : null,
  );
  const lastHistoricalDate = historicalDates[historicalDates.length - 1];
  const forecastSeries = chartDates.map((date) => {
    if (date === forecastDate) return Number(activeForecast.predicted_price);
    if (forecastDate && date === lastHistoricalDate)
      return chartPrices[chartPrices.length - 1].value;
    return null;
  });

  const currentPage = Math.min(
    page,
    Math.max(Math.ceil(filteredRows.length / rowsPerPage) - 1, 0),
  );

  if (loading) return <DashboardLoading />;
  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", md: "center" },
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography
            variant="overline"
            color="primary.main"
            fontWeight={700}
            letterSpacing=".12em"
          >
            Decision support
          </Typography>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 700,
              color: "#173f35",
              letterSpacing: "-.03em",
              fontSize: { xs: "2rem", md: "2.65rem" },
            }}
          >
            Agricultural Market Dashboard
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75 }}>
            Monitor market prices, analyze trends, and make informed selling
            decisions.
          </Typography>
        </Box>
        <Button
          component={Link}
          to="/predictions"
          variant="contained"
          endIcon={<ArrowForwardIcon />}
          sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
        >
          AI Prediction
        </Button>
      </Box>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            label="Total Crops"
            value={crops.length}
            icon={ForestOutlinedIcon}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            label="Active Markets"
            value={activeMarkets}
            icon={StorefrontOutlinedIcon}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            label="Latest Price Records"
            value={priceTotal}
            icon={AssessmentOutlinedIcon}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            label="Live Recommendations"
            value={recommendations.length || "-"}
            icon={InsightsOutlinedIcon}
            color="success.main"
          />
        </Grid>
      </Grid>

      <Grid container spacing={3} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 8 }}>
          <Paper
            sx={{
              p: { xs: 2, md: 3 },
              height: "100%",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <SectionHeading
              eyebrow="Price intelligence"
              title="Market Price Trends"
              action={
                <Chip
                  icon={<CheckCircleOutlinedIcon />}
                  label={
                    activeForecast ? "Forecast available" : "Historical data"
                  }
                  color={activeForecast ? "success" : "default"}
                  variant="outlined"
                />
              }
            />
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="chart-crop-label">Crop</InputLabel>
                  <Select
                    labelId="chart-crop-label"
                    label="Crop"
                    value={selectedCrop}
                    onChange={(event) => setSelectedCrop(event.target.value)}
                  >
                    <MenuItem value={ALL}>First available crop</MenuItem>
                    {cropOptionsWithPrices.map((crop) => (
                      <MenuItem key={crop.id} value={String(crop.id)}>
                        {cropLabel(crop)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="chart-market-label">Market</InputLabel>
                  <Select
                    labelId="chart-market-label"
                    label="Market"
                    value={selectedMarket}
                    onChange={(event) => setSelectedMarket(event.target.value)}
                  >
                    <MenuItem value={ALL}>All observed markets</MenuItem>
                    {marketOptions.map((marketId) => (
                      <MenuItem key={marketId} value={String(marketId)}>
                        {marketLabel(marketId)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="date-range-label">Date range</InputLabel>
                  <Select
                    labelId="date-range-label"
                    label="Date range"
                    value={dateRange}
                    onChange={(event) => setDateRange(event.target.value)}
                  >
                    <MenuItem value="7">Last 7 days</MenuItem>
                    <MenuItem value="30">Last 30 days</MenuItem>
                    <MenuItem value="90">Last 90 days</MenuItem>
                    <MenuItem value="all">All available</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            {forecastBusy ? (
              <Box sx={{ height: 330, display: "grid", placeItems: "center" }}>
                <CircularProgress size={30} />
              </Box>
            ) : chartPrices.length ? (
              <LineChart
                height={330}
                margin={{ left: 62, right: 20, top: 15, bottom: 45 }}
                xAxis={[
                  {
                    data: chartDates,
                    scaleType: "point",
                    valueFormatter: formatDate,
                    tickLabelStyle: {
                      fontSize: 11,
                      angle: -35,
                      textAnchor: "end",
                    },
                  },
                ]}
                yAxis={[
                  {
                    valueFormatter: (value) =>
                      `Rs. ${Number(value).toFixed(0)}`,
                  },
                ]}
                series={[
                  {
                    data: historicalSeries,
                    label: "Historical price",
                    color: "#2e7d32",
                    curve: "linear",
                  },
                  ...(activeForecast
                    ? [
                        {
                          data: forecastSeries,
                          label: "Forecast price",
                          color: "#f9a825",
                          curve: "linear",
                          showMark: true,
                        },
                      ]
                    : []),
                ]}
                slotProps={{
                  legend: {
                    direction: "row",
                    position: { vertical: "bottom", horizontal: "middle" },
                  },
                }}
              />
            ) : (
              <Box
                sx={{
                  height: 330,
                  display: "grid",
                  placeItems: "center",
                  textAlign: "center",
                  px: 3,
                }}
              >
                <Stack alignItems="center" spacing={1}>
                  <InsightsOutlinedIcon
                    color="disabled"
                    sx={{ fontSize: 42 }}
                  />
                  <Typography fontWeight={700}>
                    No price history for this selection
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    Choose another crop or market, or add price records to begin
                    analysis.
                  </Typography>
                </Stack>
              </Box>
            )}
            {forecastError && !forecastLoading && (
              <Alert severity="info" sx={{ mt: 1 }}>
                {forecastError}
              </Alert>
            )}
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
            <SectionHeading
              eyebrow="Actionable signals"
              title="Latest Recommendations"
            />
            {recommendationLoading ? (
              <Stack spacing={1.5}>
                {[1, 2, 3].map((item) => (
                  <Skeleton key={item} variant="rounded" height={96} />
                ))}
              </Stack>
            ) : recommendations.length ? (
              <Stack spacing={1.5}>
                {recommendations.map((recommendation) => (
                  <Card
                    key={`${recommendation.crop_id}-${recommendation.market_id}`}
                    variant="outlined"
                    sx={{ borderRadius: 2 }}
                  >
                    <CardContent sx={{ p: 1.75, "&:last-child": { pb: 1.75 } }}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        gap={1}
                        alignItems="flex-start"
                      >
                        <Box>
                          <Typography fontWeight={700}>
                            {cropNameById[recommendation.crop_id] ||
                              `Crop #${recommendation.crop_id}`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {marketLabel(recommendation.market_id)}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          label={recommendation.action || "MONITOR"}
                          color={
                            recommendation.action === "HOLD"
                              ? "success"
                              : recommendation.action === "SELL"
                                ? "error"
                                : "warning"
                          }
                        />
                      </Stack>
                      <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            Current
                          </Typography>
                          <Typography fontWeight={700}>
                            {formatPrice(recommendation.current_price)}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            Forecast
                          </Typography>
                          <Typography fontWeight={700}>
                            {formatPrice(recommendation.predicted_price)}
                          </Typography>
                        </Box>
                        <Box sx={{ ml: "auto", textAlign: "right" }}>
                          <Typography variant="caption" color="text.secondary">
                            Change
                          </Typography>
                          <Typography
                            fontWeight={700}
                            color={
                              recommendation.expectedChangePct >= 0
                                ? "success.main"
                                : "error.main"
                            }
                          >
                            {recommendation.expectedChangePct === undefined
                              ? "-"
                              : `${recommendation.expectedChangePct >= 0 ? "+" : ""}${recommendation.expectedChangePct.toFixed(1)}%`}
                          </Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            ) : (
              <Box sx={{ py: 6, textAlign: "center" }}>
                <AgricultureIcon color="disabled" sx={{ fontSize: 42 }} />
                <Typography fontWeight={700} sx={{ mt: 1 }}>
                  No recommendations yet
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Live recommendations appear when the ML service has a forecast
                  for your market data.
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Paper
        sx={{ border: "1px solid", borderColor: "divider", overflow: "hidden" }}
      >
        <Box sx={{ p: { xs: 2, md: 3 }, pb: 1 }}>
          <SectionHeading
            eyebrow="Latest observations"
            title="Latest Market Prices"
          />
        </Box>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          sx={{ px: { xs: 2, md: 3 }, pb: 2 }}
        >
          <TextField
            size="small"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            placeholder="Search crop or market"
            label="Search"
            sx={{ flex: 1, minWidth: 220 }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel id="table-crop-label">Crop</InputLabel>
            <Select
              labelId="table-crop-label"
              label="Crop"
              value={tableCrop}
              onChange={(event) => {
                setTableCrop(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value={ALL}>All crops</MenuItem>
              {cropOptionsWithPrices.map((crop) => (
                <MenuItem key={crop.id} value={String(crop.id)}>
                  {cropLabel(crop)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel id="table-market-label">Market</InputLabel>
            <Select
              labelId="table-market-label"
              label="Market"
              value={tableMarket}
              onChange={(event) => {
                setTableMarket(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value={ALL}>All markets</MenuItem>
              {marketOptions.map((marketId) => (
                <MenuItem key={marketId} value={String(marketId)}>
                  {marketLabel(marketId)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <TableContainer sx={{ maxHeight: 460 }}>
          <Table stickyHeader size="small" aria-label="Latest market prices">
            <TableHead>
              <TableRow>
                <TableCell>Crop</TableCell>
                <TableCell>Market</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell>Unit</TableCell>
                <TableCell>Trend</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredRows
                .slice(
                  currentPage * rowsPerPage,
                  currentPage * rowsPerPage + rowsPerPage,
                )
                .map((price) => {
                  const trend = getTrend(price, prices);
                  const crop = crops.find(
                    (item) => item.id === getValue(price, "crop_id"),
                  );
                  return (
                    <TableRow hover key={getValue(price, "id")}>
                      <TableCell>
                        {cropNameById[getValue(price, "crop_id")] ||
                          `Crop #${getValue(price, "crop_id")}`}
                      </TableCell>
                      <TableCell>
                        {marketLabel(getValue(price, "market_id"))}
                      </TableCell>
                      <TableCell>
                        {formatDate(getValue(price, "price_date"))}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatPrice(getValue(price, "modal_price"))}
                      </TableCell>
                      <TableCell>{crop?.unit || "quintal"}</TableCell>
                      <TableCell>
                        <TrendChip trend={trend} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              {!filteredRows.length && (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Box sx={{ py: 5, textAlign: "center" }}>
                      <FilterAltOutlinedIcon color="disabled" />
                      <Typography color="text.secondary">
                        No market records match these filters.
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={filteredRows.length}
          page={currentPage}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[8, 16, 32]}
          labelRowsPerPage="Rows"
        />
      </Paper>
    </Stack>
  );
}

export default Dashboard;
