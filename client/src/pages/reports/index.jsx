import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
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
import TextField from '@mui/material/TextField';
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import { LineChart } from "@mui/x-charts/LineChart";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import cropsService from "../../services/cropsService";
import marketsService from "../../services/marketsService";
import pricesService from "../../services/pricesService";
import predictionsService from "../../services/predictionsService";

const ALL = "all";
const reportTypes = {
  market: "Market Price Report",
  crop: "Crop Price History",
  prediction: "Prediction Report",
  trend: "Market Trend Report",
};
const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const price = (value) =>
  value === null || value === undefined
    ? "-"
    : `Rs. ${Number(value).toFixed(2)}`;
const dateLabel = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "-";
const csvValue = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

function ReportChart({ rows, type }) {
  if (!rows.length)
    return (
      <EmptyState
        icon={ShowChartIcon}
        title="No chart data"
        description="Adjust the filters or add records to generate this report."
      />
    );
  const grouped = new Map();
  rows.forEach((row) => {
    const date = getValue(row, "price_date") || row.prediction_date;
    const values = grouped.get(date) || [];
    values.push(Number(getValue(row, "modal_price") ?? row.predicted_price));
    grouped.set(date, values);
  });
  const points = [...grouped.entries()].sort(
    ([a], [b]) => new Date(a) - new Date(b),
  );
  return (
    <LineChart
      height={300}
      margin={{ left: 64, right: 20, top: 15, bottom: 48 }}
      xAxis={[
        {
          data: points.map(([date]) => date),
          scaleType: "point",
          tickLabelStyle: { fontSize: 11, angle: -35, textAnchor: "end" },
        },
      ]}
      yAxis={[{ valueFormatter: (value) => `Rs. ${Number(value).toFixed(0)}` }]}
      series={[
        {
          data: points.map(
            ([, values]) =>
              values.reduce((sum, value) => sum + value, 0) / values.length,
          ),
          label:
            type === "prediction" ? "Predicted price" : "Average modal price",
          color: type === "trend" ? "#4d6fbe" : "#2e7d32",
          curve: "linear",
          showMark: true,
        },
      ]}
      slotProps={{
        legend: { position: { vertical: "bottom", horizontal: "middle" } },
      }}
    />
  );
}

function Reports() {
  const [reportType, setReportType] = useState("market");
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [prices, setPrices] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [cropFilter, setCropFilter] = useState(ALL);
  const [marketFilter, setMarketFilter] = useState(ALL);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.allSettled([
      cropsService.list({ page: 1, limit: 200 }),
      pricesService.list({ page: 1, limit: 100 }),
      marketsService.list(),
      predictionsService.history({ page: 1, limit: 100 }),
    ])
      .then(([cropResult, priceResult, marketResult, predictionResult]) => {
        if (cropResult.status === "fulfilled")
          setCrops(cropResult.value.items || []);
        if (priceResult.status === "fulfilled")
          setPrices(priceResult.value.items || []);
        if (marketResult.status === "fulfilled")
          setMarkets(marketResult.value || []);
        if (predictionResult.status === "fulfilled")
          setPredictions(predictionResult.value.items || []);
        if (
          cropResult.status === "rejected" &&
          priceResult.status === "rejected"
        )
          setError("Unable to load report data.");
      })
      .finally(() => setLoading(false));
  }, []);

  const cropNames = useMemo(
    () =>
      Object.fromEntries(
        crops.map((crop) => [
          crop.id,
          crop.variety ? `${crop.name} (${crop.variety})` : crop.name,
        ]),
      ),
    [crops],
  );
  const marketNames = useMemo(
    () => Object.fromEntries(markets.map((market) => [market.id, market.name])),
    [markets],
  );
  const marketIds = useMemo(
    () =>
      [
        ...new Set([
          ...markets.map((market) => market.id),
          ...prices.map((item) => getValue(item, "market_id")),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a - b),
    [markets, prices],
  );
  const filteredPrices = useMemo(
    () =>
      prices.filter(
        (row) =>
          (cropFilter === ALL ||
            String(getValue(row, "crop_id")) === cropFilter) &&
          (marketFilter === ALL ||
            String(getValue(row, "market_id")) === marketFilter) &&
          (!startDate || getValue(row, "price_date") >= startDate) &&
          (!endDate || getValue(row, "price_date") <= endDate),
      ),
    [prices, cropFilter, marketFilter, startDate, endDate],
  );
  const filteredPredictions = useMemo(
    () =>
      predictions.filter(
        (row) =>
          (cropFilter === ALL || String(row.crop_id) === cropFilter) &&
          (marketFilter === ALL || String(row.market_id) === marketFilter) &&
          (!startDate || row.prediction_date?.slice(0, 10) >= startDate) &&
          (!endDate || row.prediction_date?.slice(0, 10) <= endDate),
      ),
    [predictions, cropFilter, marketFilter, startDate, endDate],
  );
  const reportRows =
    reportType === "prediction" ? filteredPredictions : filteredPrices;
  const modalPrices = filteredPrices
    .map((row) => Number(getValue(row, "modal_price")))
    .filter(Number.isFinite);
  const average = modalPrices.length
    ? modalPrices.reduce((sum, value) => sum + value, 0) / modalPrices.length
    : null;
  const highest = modalPrices.length ? Math.max(...modalPrices) : null;
  const lowest = modalPrices.length ? Math.min(...modalPrices) : null;
  const generatedAt = new Date();
  const selectedCropLabel =
    cropFilter === ALL
      ? "All crops"
      : cropNames[cropFilter] || `Crop #${cropFilter}`;
  const selectedMarketLabel =
    marketFilter === ALL
      ? "All markets"
      : marketNames[marketFilter] || `Market #${marketFilter}`;

  const exportCsv = () => {
    const rows =
      reportType === "prediction"
        ? filteredPredictions.map((row) => [
            row.prediction_date,
            row.crop_name,
            row.market_name,
            row.current_price,
            row.predicted_price,
            row.trend,
            row.recommendation,
            row.model_version,
            row.confidence,
          ])
        : filteredPrices.map((row) => [
            getValue(row, "price_date"),
            cropNames[getValue(row, "crop_id")] || getValue(row, "crop_id"),
            marketNames[getValue(row, "market_id")] ||
              `Market #${getValue(row, "market_id")}`,
            getValue(row, "modal_price"),
            crops.find((crop) => crop.id === getValue(row, "crop_id"))?.unit ||
              "quintal",
            getValue(row, "source"),
          ]);
    const header =
      reportType === "prediction"
        ? [
            "Date",
            "Crop",
            "Market",
            "Current Price",
            "Predicted Price",
            "Trend",
            "Recommendation",
            "Model Version",
            "Confidence",
          ]
        : ["Date", "Crop", "Market", "Modal Price", "Unit", "Source"];
    const content = [header, ...rows]
      .map((row) => row.map(csvValue).join(","))
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportType}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading)
    return (
      <Stack spacing={3}>
        <Skeleton variant="rounded" height={120} />
        <Skeleton variant="rounded" height={90} />
        <Skeleton variant="rounded" height={440} />
      </Stack>
    );
  if (error) return <ErrorState message={error} />;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography
          variant="overline"
          color="primary.main"
          fontWeight={700}
          letterSpacing=".12em"
        >
          Decision support exports
        </Typography>
        <Typography
          variant="h3"
          sx={{
            fontWeight: 700,
            color: "#173f35",
            fontSize: { xs: "2rem", md: "2.65rem" },
          }}
        >
          Reports &amp; Analytics
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Build a filtered report preview from the agricultural data currently
          available in the system.
        </Typography>
      </Box>
      <Paper
        sx={{
          p: { xs: 2, md: 2.5 },
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Report type</InputLabel>
              <Select
                label="Report type"
                value={reportType}
                onChange={(event) => setReportType(event.target.value)}
              >
                {Object.entries(reportTypes).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Crop</InputLabel>
              <Select
                label="Crop"
                value={cropFilter}
                onChange={(event) => setCropFilter(event.target.value)}
              >
                <MenuItem value={ALL}>All crops</MenuItem>
                {crops.map((crop) => (
                  <MenuItem key={crop.id} value={String(crop.id)}>
                    {cropNames[crop.id]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Market</InputLabel>
              <Select
                label="Market"
                value={marketFilter}
                onChange={(event) => setMarketFilter(event.target.value)}
              >
                <MenuItem value={ALL}>All markets</MenuItem>
                {marketIds.map((id) => (
                  <MenuItem key={id} value={String(id)}>
                    {marketNames[id] || `Market #${id}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <TextField
              fullWidth
              label="Start date"
              type="date"
              size="small"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <TextField
              fullWidth
              label="End date"
              type="date"
              size="small"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
        </Grid>
      </Paper>
      <Paper
        id="report-preview"
        sx={{
          p: { xs: 2, md: 3 },
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          gap={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography
              variant="overline"
              color="primary.main"
              fontWeight={700}
            >
              Report preview
            </Typography>
            <Typography variant="h4" fontWeight={700} color="#173f35">
              {reportTypes[reportType]}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Generated {generatedAt.toLocaleString()} · Crop:{" "}
              {selectedCropLabel} · Market: {selectedMarketLabel}
              {startDate || endDate
                ? ` · ${startDate || "Any date"} to ${endDate || "Any date"}`
                : ""}
            </Typography>
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <Button
              onClick={() => window.print()}
              variant="outlined"
              startIcon={<PictureAsPdfOutlinedIcon />}
              sx={{ textTransform: "none" }}
            >
              Export PDF
            </Button>
            <Button
              onClick={exportCsv}
              variant="outlined"
              startIcon={<FileDownloadOutlinedIcon />}
              sx={{ textTransform: "none" }}
            >
              Export CSV
            </Button>
            <Button
              onClick={() => window.print()}
              variant="contained"
              startIcon={<PrintOutlinedIcon />}
              sx={{ textTransform: "none" }}
            >
              Print
            </Button>
          </Stack>
        </Stack>
        <Alert severity="info" sx={{ mb: 2 }}>
          PDF export uses the browser print dialog. Choose “Save as PDF” to
          create a PDF without adding a new dependency.
        </Alert>
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Records in scope
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {reportRows.length}
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Average modal price
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {price(average)}
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Highest modal price
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {price(highest)}
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Lowest modal price
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {price(lowest)}
              </Typography>
            </Paper>
          </Grid>
        </Grid>
        <Box sx={{ mb: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <AssessmentOutlinedIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              Relevant chart
            </Typography>
          </Stack>
          <ReportChart rows={reportRows} type={reportType} />
        </Box>
        {!reportRows.length ? (
          <EmptyState
            icon={ShowChartIcon}
            title="No records match this report"
            description="Adjust the selected filters or add data before exporting."
          />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {(reportType === "prediction"
                    ? [
                        "Date",
                        "Crop",
                        "Market",
                        "Current Price",
                        "Predicted Price",
                        "Trend",
                        "Recommendation",
                      ]
                    : [
                        "Date",
                        "Crop",
                        "Market",
                        "Modal Price",
                        "Unit",
                        "Source",
                      ]
                  ).map((heading) => (
                    <TableCell key={heading}>{heading}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {reportRows.slice(0, 100).map((row, index) =>
                  reportType === "prediction" ? (
                    <TableRow key={row.id || index}>
                      <TableCell>{dateLabel(row.prediction_date)}</TableCell>
                      <TableCell>
                        {row.crop_name || cropNames[row.crop_id]}
                      </TableCell>
                      <TableCell>
                        {row.market_name ||
                          marketNames[row.market_id] ||
                          `Market #${row.market_id}`}
                      </TableCell>
                      <TableCell>{price(row.current_price)}</TableCell>
                      <TableCell>{price(row.predicted_price)}</TableCell>
                      <TableCell>{row.trend || "-"}</TableCell>
                      <TableCell>{row.recommendation || "-"}</TableCell>
                    </TableRow>
                  ) : (
                    <TableRow key={getValue(row, "id") || index}>
                      <TableCell>
                        {dateLabel(getValue(row, "price_date"))}
                      </TableCell>
                      <TableCell>
                        {cropNames[getValue(row, "crop_id")] ||
                          `Crop #${getValue(row, "crop_id")}`}
                      </TableCell>
                      <TableCell>
                        {marketNames[getValue(row, "market_id")] ||
                          `Market #${getValue(row, "market_id")}`}
                      </TableCell>
                      <TableCell>
                        {price(getValue(row, "modal_price"))}
                      </TableCell>
                      <TableCell>
                        {crops.find(
                          (crop) => crop.id === getValue(row, "crop_id"),
                        )?.unit || "quintal"}
                      </TableCell>
                      <TableCell>{getValue(row, "source") || "-"}</TableCell>
                    </TableRow>
                  ),
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Stack>
  );
}

export default Reports;
