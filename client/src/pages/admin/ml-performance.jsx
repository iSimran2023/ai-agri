import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import ModelTrainingOutlinedIcon from "@mui/icons-material/ModelTrainingOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import ActualVsPredictedChart from "../../components/charts/ActualVsPredictedChart";
import ErrorByCropChart from "../../components/charts/ErrorByCropChart";
import ForecastVsActualChart from "../../components/charts/ForecastVsActualChart";
import ModelErrorComparisonChart from "../../components/charts/ModelErrorComparisonChart";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingState from "../../components/common/LoadingState";
import cropsService from "../../services/cropsService";
import marketsService from "../../services/marketsService";
import mlPerformanceService from "../../services/mlPerformanceService";

// Mirrors app/services/registry.py in the ML service — the full set of
// algorithms the system knows about, independent of what happens to be
// trained for any given crop/market. A model absent from the evaluation
// response for the selected crop/market is "Not Available", not an error.
const KNOWN_MODELS = ["arima", "sarima", "xgboost"];
const MODEL_LABELS = { arima: "ARIMA", sarima: "SARIMA", xgboost: "XGBoost" };
const modelLabel = (name) => MODEL_LABELS[name] || name?.toUpperCase() || "—";

const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—";
const formatDate = (value) =>
  value ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value)) : "—";
const fmt = (n, digits = 2) => (typeof n === "number" ? n.toFixed(digits) : "—");

const STATUS_COLOR = { Selected: "success", Evaluated: "default", "Not Available": undefined };

function MlPerformance() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [models, setModels] = useState([]);
  const [selections, setSelections] = useState([]);
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);

  const [cropId, setCropId] = useState("");
  const [marketId, setMarketId] = useState("");
  const [modelFilter, setModelFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");

  const [csvFile, setCsvFile] = useState(null);
  const [training, setTraining] = useState(false);
  const [trainResult, setTrainResult] = useState(null);
  const [feedback, setFeedback] = useState({ open: false, severity: "success", message: "" });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [status, cropList, marketList] = await Promise.all([
        mlPerformanceService.getModelStatus(),
        cropsService.list({ limit: 200 }).catch(() => ({ items: [] })),
        marketsService.list().catch(() => []),
      ]);
      setModels(status.models || []);
      setSelections(status.selections || []);
      setCrops(cropList.items || []);
      setMarkets(marketList || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Unable to load ML performance data.");
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async () => {
    if (!cropId || !marketId || !csvFile) return;
    setTraining(true);
    try {
      const csv = await csvFile.text();
      const { data: record, message } = await mlPerformanceService.trainModels({ cropId, marketId, horizon: 7, csv });
      setTrainResult(record);
      setFeedback({ open: true, severity: record.training_status === "failed" ? "error" : record.deployed ? "success" : "info", message });
      await load();
    } catch (requestError) {
      setFeedback({ open: true, severity: "error", message: requestError.response?.data?.message || requestError.message || "Training request failed." });
    } finally {
      setTraining(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every crop/market pair that has at least one evaluated model — the only
  // combinations this dashboard can say anything real about.
  const availablePairs = useMemo(() => {
    const seen = new Map();
    for (const m of models) {
      const key = `${m.crop_id}:${m.market_id}`;
      if (!seen.has(key)) seen.set(key, { cropId: m.crop_id, marketId: m.market_id });
    }
    return [...seen.values()];
  }, [models]);

  // Default the crop/market selection to the first evaluated pair so the
  // page opens on something real; if nothing has been evaluated yet at all,
  // fall back to the first configured crop/market so "Train Models" still
  // has somewhere to point at.
  useEffect(() => {
    if (cropId !== "") return;
    if (availablePairs.length) {
      setCropId(availablePairs[0].cropId);
      setMarketId(availablePairs[0].marketId);
    } else if (crops.length && markets.length) {
      setCropId(crops[0].id);
      setMarketId(markets[0].id);
    }
  }, [availablePairs, cropId, crops, markets]);

  // "Name — Category" (category = variety), matching the Crops page's columns.
  const cropLabel = (c) => (c.variety ? `${c.name} — ${c.variety}` : c.name);
  const cropName = (id) => {
    const crop = crops.find((c) => c.id === id);
    return crop ? cropLabel(crop) : `Crop ${id}`;
  };
  const marketName = (id) => markets.find((m) => m.id === id)?.name || `Market ${id}`;

  const modelsInScope = useMemo(
    () => models.filter((m) => m.crop_id === cropId && m.market_id === marketId),
    [models, cropId, marketId],
  );

  const periodOptions = useMemo(() => [...new Set(modelsInScope.map((m) => m.evaluation_period).filter(Boolean))], [modelsInScope]);

  const periodFilteredModels = useMemo(
    () => (periodFilter === "all" ? modelsInScope : modelsInScope.filter((m) => m.evaluation_period === periodFilter)),
    [modelsInScope, periodFilter],
  );

  const selection = useMemo(
    () => selections.find((s) => s.crop_id === cropId && s.market_id === marketId),
    [selections, cropId, marketId],
  );

  const comparisonRows = useMemo(
    () =>
      KNOWN_MODELS.map((name) => {
        const entry = periodFilteredModels.find((m) => m.model_name === name);
        const status = selection?.selected_model === name ? "Selected" : entry ? "Evaluated" : "Not Available";
        return { model: name, entry, status };
      }),
    [periodFilteredModels, selection],
  );

  const chartModels = modelFilter === "all" ? periodFilteredModels : periodFilteredModels.filter((m) => m.model_name === modelFilter);

  const forecastModel =
    (modelFilter !== "all" && periodFilteredModels.find((m) => m.model_name === modelFilter)) ||
    periodFilteredModels.find((m) => m.model_name === selection?.selected_model) ||
    periodFilteredModels[0];

  const errorByCropRows = useMemo(
    () =>
      selections
        .filter((s) => s.market_id === marketId)
        .map((s) => ({ cropLabel: cropName(s.crop_id), mae: s.mae }))
        .sort((a, b) => a.cropLabel.localeCompare(b.cropLabel)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selections, marketId, crops],
  );

  if (loading) return <LoadingState label="Loading ML performance data" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">
          Administration · Research
        </Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, color: "#173f35", fontSize: { xs: "2rem", md: "2.65rem" } }}>
          ML Model Performance
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          How the forecasting system is actually performing — evaluated on real holdout data, never estimated.
        </Typography>
      </Box>

      {!crops.length ? (
        <EmptyState
          icon={ScienceOutlinedIcon}
          title="No crops configured"
          description="Add a crop and market before models can be trained and evaluated."
        />
      ) : (
        <>
          <Paper sx={{ p: 2.5, border: "1px solid", borderColor: "divider" }}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} flexWrap="wrap" alignItems={{ md: "center" }}>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Crop</InputLabel>
                <Select
                  label="Crop"
                  value={cropId}
                  onChange={(e) => {
                    setCropId(e.target.value);
                    setPeriodFilter("all");
                  }}
                >
                  {crops.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {cropLabel(c)}
                      {/* ID matches the per-crop CSV file prefix, e.g. 127-amla-seasonal.csv */}
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                        #{c.id}
                      </Typography>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Market</InputLabel>
                <Select label="Market" value={marketId} onChange={(e) => { setMarketId(e.target.value); setPeriodFilter("all"); }}>
                  {markets.map((m) => (
                    <MenuItem key={m.id} value={m.id}>
                      {m.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Model</InputLabel>
                <Select label="Model" value={modelFilter} onChange={(e) => setModelFilter(e.target.value)}>
                  <MenuItem value="all">All models</MenuItem>
                  {KNOWN_MODELS.map((name) => (
                    <MenuItem key={name} value={name}>
                      {modelLabel(name)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 220 }}>
                <InputLabel>Evaluation period</InputLabel>
                <Select label="Evaluation period" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)}>
                  <MenuItem value="all">All periods</MenuItem>
                  {periodOptions.map((p) => (
                    <MenuItem key={p} value={p}>
                      {p}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box sx={{ flex: 1 }} />
              <Button component="label" variant="outlined" startIcon={<UploadFileOutlinedIcon />} sx={{ textTransform: "none", fontWeight: 700, maxWidth: 260 }}>
                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {csvFile ? csvFile.name : "Upload price CSV"}
                </Box>
                <input hidden type="file" accept=".csv,text/csv" onChange={(e) => setCsvFile(e.target.files[0] || null)} />
              </Button>
              <Button
                variant="contained"
                startIcon={training ? <CircularProgress size={16} color="inherit" /> : <ModelTrainingOutlinedIcon />}
                disabled={!cropId || !marketId || !csvFile || training}
                onClick={handleTrain}
                sx={{ textTransform: "none", fontWeight: 700, whiteSpace: "nowrap" }}
              >
                {training ? "Training…" : "Train Models"}
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              Trains ARIMA, SARIMA and XGBoost for {cropName(cropId)} · {marketName(marketId)} from the uploaded CSV (columns: crop_id, market_id, price_date, min_price, max_price, modal_price), evaluates all three, and
              deploys the best one only if it beats the current production model. Manual operation — nothing here runs on a schedule. This can
              take a couple of minutes.
            </Typography>
          </Paper>

          {!models.length && (
            <Alert severity="info">No crop/market has a trained and evaluated model yet. Use "Train Models" above to start.</Alert>
          )}

          {trainResult && (
            <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }} flexWrap="wrap" rowGap={1}>
                <Typography variant="h6" fontWeight={700} color="#173f35">
                  Last Training Run
                </Typography>
                <Chip
                  label={trainResult.training_status === "failed" ? "Failed" : trainResult.deployed ? "Deployed" : "Kept current model"}
                  color={trainResult.training_status === "failed" ? "error" : trainResult.deployed ? "success" : "default"}
                />
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {formatDateTime(trainResult.training_date)} · dataset {trainResult.dataset_period ? `${formatDate(trainResult.dataset_period[0])} – ${formatDate(trainResult.dataset_period[1])}` : "—"}
              </Typography>
              {trainResult.errors.length > 0 && (
                <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                  {trainResult.errors.map((e, i) => (
                    <Alert key={i} severity={e.stage === "validation" ? "error" : "warning"}>
                      {e.stage}: {e.message}
                    </Alert>
                  ))}
                </Stack>
              )}
              {Object.keys(trainResult.evaluation_metrics).length > 0 && (
                <Grid container spacing={1.5}>
                  {Object.entries(trainResult.evaluation_metrics).map(([name, m]) => (
                    <Grid key={name} size={{ xs: 12, sm: 6, md: 4 }}>
                      <Paper
                        variant="outlined"
                        sx={{ p: 1.5, borderColor: name === trainResult.selected_model ? "success.main" : "divider", borderWidth: name === trainResult.selected_model ? 2 : 1 }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography fontWeight={700}>{modelLabel(name)}</Typography>
                          {name === trainResult.selected_model && <Chip size="small" label="Best of this run" color="success" />}
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          MAE {fmt(m.mae)} · RMSE {fmt(m.rmse)} · MAPE {m.mape != null ? `${fmt(m.mape, 1)}%` : "—"}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              )}
            </Paper>
          )}

          {/* 1. Currently selected model */}
          <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider" }}>
            <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
              Currently Selected Model — {cropName(cropId)} · {marketName(marketId)}
            </Typography>
            {!selection ? (
              <EmptyState
                icon={InsightsOutlinedIcon}
                title="No model has been selected yet"
                description="Models have been evaluated, but model selection has not been run for this crop/market."
              />
            ) : (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Selected Model
                  </Typography>
                  <Chip label={modelLabel(selection.selected_model)} color="success" sx={{ mt: 0.5, fontWeight: 700 }} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Model Version
                  </Typography>
                  <Typography fontWeight={600} sx={{ wordBreak: "break-word" }}>
                    {selection.trained_at || "—"}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Training Date
                  </Typography>
                  <Typography fontWeight={600}>{formatDateTime(selection.trained_at)}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Training Dataset Period
                  </Typography>
                  <Typography fontWeight={600}>
                    {selection.training_period ? `${formatDate(selection.training_period[0])} – ${formatDate(selection.training_period[1])}` : "—"}
                  </Typography>
                </Grid>
              </Grid>
            )}
          </Paper>

          {/* Model comparison table */}
          <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider" }}>
            <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
              Model Comparison
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Model</TableCell>
                    <TableCell align="right">MAE</TableCell>
                    <TableCell align="right">RMSE</TableCell>
                    <TableCell align="right">MAPE</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {comparisonRows.map((row) => (
                    <TableRow key={row.model} hover>
                      <TableCell>{modelLabel(row.model)}</TableCell>
                      <TableCell align="right">{fmt(row.entry?.mae)}</TableCell>
                      <TableCell align="right">{fmt(row.entry?.rmse)}</TableCell>
                      <TableCell align="right">{row.entry?.mape != null ? `${fmt(row.entry.mape, 1)}%` : "—"}</TableCell>
                      <TableCell>
                        <Chip size="small" label={row.status} color={STATUS_COLOR[row.status]} variant={row.status === "Not Available" ? "outlined" : "filled"} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          {/* Why was this model selected? */}
          <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider" }}>
            <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 1 }}>
              Why was this model selected?
            </Typography>
            {!selection ? (
              <Typography color="text.secondary">Run model selection for this crop/market to see the decision here.</Typography>
            ) : (
              <Stack spacing={1.5}>
                <Typography color="text.secondary">
                  <strong>{modelLabel(selection.selected_model)}</strong> was selected using <strong>{selection.metric}</strong> as the deciding
                  metric — the model with the best score on that metric (and, where scores were very close, on the next tiebreaker) wins. See the
                  scores it was compared against below.
                </Typography>
                <Divider />
                <Grid container spacing={1.5}>
                  {periodFilteredModels.map((m) => (
                    <Grid key={m.model_name} size={{ xs: 12, sm: 6, md: 4 }}>
                      <Paper
                        variant="outlined"
                        sx={{ p: 1.5, borderColor: m.model_name === selection.selected_model ? "success.main" : "divider", borderWidth: m.model_name === selection.selected_model ? 2 : 1 }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography fontWeight={700}>{modelLabel(m.model_name)}</Typography>
                          {m.model_name === selection.selected_model && <Chip size="small" label="Selected" color="success" />}
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          MAE {fmt(m.mae)} · RMSE {fmt(m.rmse)} · MAPE {m.mape != null ? `${fmt(m.mape, 1)}%` : "—"}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </Stack>
            )}
          </Paper>

          {/* Charts */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider", height: "100%" }}>
                <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
                  Actual vs Predicted
                </Typography>
                <ActualVsPredictedChart series={chartModels.map((m) => ({ label: modelLabel(m.model_name), points: m.evaluation_points }))} />
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider", height: "100%" }}>
                <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
                  Model Error Comparison
                </Typography>
                <ModelErrorComparisonChart models={periodFilteredModels} />
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider", height: "100%" }}>
                <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
                  Forecast vs Actual
                </Typography>
                <ForecastVsActualChart points={forecastModel?.evaluation_points || []} modelLabel={forecastModel ? modelLabel(forecastModel.model_name) : ""} />
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, border: "1px solid", borderColor: "divider", height: "100%" }}>
                <Typography variant="h6" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>
                  Error Metrics by Crop — {marketName(marketId)}
                </Typography>
                <ErrorByCropChart rows={errorByCropRows} />
              </Paper>
            </Grid>
          </Grid>

          <Alert severity="info" variant="outlined">
            All metrics on this page come from real, time-ordered holdout evaluation (see the model comparison framework) — nothing here is
            simulated. A recommendation or selection shown here reflects statistical performance on historical data, not a guarantee of future
            accuracy.
          </Alert>
        </>
      )}

      <Snackbar open={feedback.open} autoHideDuration={6000} onClose={() => setFeedback((current) => ({ ...current, open: false }))}>
        <Alert severity={feedback.severity} variant="filled">
          {feedback.message}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

export default MlPerformance;
