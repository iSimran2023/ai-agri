import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import InputLabel from '@mui/material/InputLabel';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AutoGraphOutlinedIcon from '@mui/icons-material/AutoGraphOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PriceChangeOutlinedIcon from '@mui/icons-material/PriceChangeOutlined';
import RecommendOutlinedIcon from '@mui/icons-material/RecommendOutlined';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import cropsService from '../../services/cropsService';
import marketsService from '../../services/marketsService';
import predictionsService from '../../services/predictionsService';
import pricesService from '../../services/pricesService';

const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const formatPrice = (value) => value === null || value === undefined ? '-' : `Rs. ${Number(value).toFixed(2)}`;
const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '-';
const cropLabel = (crop) => crop?.variety ? `${crop.name} (${crop.variety})` : crop?.name || 'Unknown crop';
const trendLabel = { up: 'Increasing', down: 'Decreasing', stable: 'Stable' };

function TrendChip({ trend }) {
  const Icon = trend === 'up' ? TrendingUpIcon : trend === 'down' ? TrendingDownIcon : TrendingFlatIcon;
  return <Chip icon={<Icon />} label={trendLabel[trend] || 'Unavailable'} color={trend === 'up' ? 'success' : trend === 'down' ? 'error' : 'default'} variant="outlined" />;
}

function PredictionPage() {
  const [crops, setCrops] = useState([]);
  const [prices, setPrices] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [trained, setTrained] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('');
  const [horizon, setHorizon] = useState(7);
  const [prediction, setPrediction] = useState(null);
  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [setupError, setSetupError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      cropsService.list({ page: 1, limit: 200 }),
      pricesService.list({ page: 1, limit: 100 }),
      marketsService.list(),
      predictionsService.models().catch(() => []),
    ])
      .then(([cropResult, priceResult, marketResult, trainedResult]) => {
        if (cancelled) return;
        const nextCrops = cropResult?.items || [];
        const nextPrices = priceResult?.items || [];
        const knownMarkets = new Map((marketResult || []).map((market) => [String(market.id), market]));
        nextPrices.forEach((price) => {
          const id = String(getValue(price, 'market_id'));
          if (!knownMarkets.has(id)) knownMarkets.set(id, { id: Number(id), name: `Market #${id}` });
        });
        const nextMarkets = [...knownMarkets.values()].sort((a, b) => a.name.localeCompare(b.name));
        setCrops(nextCrops);
        setPrices(nextPrices);
        setMarkets(nextMarkets);
        setTrained(trainedResult || []);
        if (!nextCrops.length) setSetupError('Add at least one crop before generating a prediction.');
        else if ((trainedResult || []).length && !nextCrops.some((item) => trainedResult.some((model) => String(model.crop_id) === String(item.id))))
          setSetupError('No crop in the catalogue has a trained model yet.');
      })
      .catch((requestError) => { if (!cancelled) setSetupError(requestError.response?.data?.message || requestError.message || 'Unable to load prediction inputs.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Only offer what can actually be predicted. With no model list (ML service
  // down) fall back to everything rather than showing an empty form.
  const cropOptions = useMemo(() => (trained.length
    ? crops.filter((item) => trained.some((model) => String(model.crop_id) === String(item.id)))
    : crops), [crops, trained]);

  const marketOptions = useMemo(() => {
    if (!trained.length) return markets;
    const named = new Map(markets.map((item) => [String(item.id), item]));
    return trained
      .filter((model) => String(model.crop_id) === String(selectedCrop))
      .map((model) => named.get(String(model.market_id)) || { id: model.market_id, name: `Market #${model.market_id}` });
  }, [markets, trained, selectedCrop]);

  useEffect(() => {
    if (cropOptions.length && !cropOptions.some((item) => String(item.id) === String(selectedCrop))) setSelectedCrop(String(cropOptions[0].id));
  }, [cropOptions, selectedCrop]);

  useEffect(() => {
    if (!marketOptions.some((item) => String(item.id) === String(selectedMarket))) setSelectedMarket(marketOptions.length ? String(marketOptions[0].id) : '');
  }, [marketOptions, selectedMarket]);

  const crop = crops.find((item) => String(item.id) === String(selectedCrop));
  const market = markets.find((item) => String(item.id) === String(selectedMarket));
  const historicalPrices = useMemo(() => prices
    .filter((price) => String(getValue(price, 'crop_id')) === String(selectedCrop) && (!selectedMarket || String(getValue(price, 'market_id')) === String(selectedMarket)))
    .sort((a, b) => new Date(getValue(a, 'price_date')) - new Date(getValue(b, 'price_date'))), [prices, selectedCrop, selectedMarket]);

  const historicalPoints = historicalPrices.map((price) => ({ date: getValue(price, 'price_date'), value: Number(getValue(price, 'modal_price')) }));
  const forecastValue = prediction?.predicted_price;
  const chartPoints = forecastValue === undefined ? historicalPoints : [...historicalPoints, { date: prediction.forecast_date, value: Number(forecastValue), forecast: true }];
  const maxValue = Math.max(...chartPoints.map((point) => point.value), 0);
  const minValue = Math.min(...chartPoints.map((point) => point.value), 0);
  const chartRange = Math.max(maxValue - minValue, 1);
  const recommendation = advice?.action || 'MONITOR';

  const generatePrediction = async (event) => {
    event.preventDefault();
    if (!selectedCrop) { setError('Select a crop before generating a prediction.'); return; }
    setProcessing(true);
    setError('');
    setPrediction(null);
    setAdvice(null);
    try {
      const options = { marketId: selectedMarket ? Number(selectedMarket) : undefined, horizon: Number(horizon) };
      const [predictionResult, adviceResult] = await Promise.all([
        predictionsService.predict(Number(selectedCrop), options),
        predictionsService.advise(Number(selectedCrop), options),
      ]);
      setPrediction(predictionResult);
      setAdvice(adviceResult);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Prediction could not be generated.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <Stack spacing={3}><Skeleton variant="rounded" height={120} /><Skeleton variant="rounded" height={220} /><Skeleton variant="rounded" height={380} /></Stack>;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Machine learning analysis</Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>AI Price Prediction</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>Forecast future agricultural market prices using historical market data.</Typography>
      </Box>

      {setupError && <Alert severity="info">{setupError}</Alert>}
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}

      <Paper component="form" onSubmit={generatePrediction} sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2.5 }}><AutoGraphOutlinedIcon color="primary" /><Typography variant="h5" fontWeight={700} color="#173f35">Generate a forecast</Typography></Stack>
        <Grid container spacing={2} alignItems="flex-start">
          <Grid size={{ xs: 12, md: 4 }}><FormControl fullWidth required disabled={!cropOptions.length}><InputLabel id="prediction-crop-label">Crop</InputLabel><Select labelId="prediction-crop-label" label="Crop" value={selectedCrop} onChange={(event) => setSelectedCrop(event.target.value)}>{cropOptions.map((item) => <MenuItem key={item.id} value={String(item.id)}>{cropLabel(item)}</MenuItem>)}</Select></FormControl></Grid>
          <Grid size={{ xs: 12, md: 4 }}><FormControl fullWidth disabled={!marketOptions.length}><InputLabel id="prediction-market-label">Market</InputLabel><Select labelId="prediction-market-label" label="Market" value={selectedMarket} onChange={(event) => setSelectedMarket(event.target.value)}>{marketOptions.map((item) => <MenuItem key={item.id} value={String(item.id)}>{item.name || `Market #${item.id}`}</MenuItem>)}</Select></FormControl></Grid>
          <Grid size={{ xs: 12, md: 4 }}><FormControl fullWidth required><InputLabel id="prediction-horizon-label">Forecast horizon</InputLabel><Select labelId="prediction-horizon-label" label="Forecast horizon" value={horizon} onChange={(event) => setHorizon(event.target.value)}><MenuItem value={7}>7 Days</MenuItem><MenuItem value={14}>14 Days</MenuItem><MenuItem value={30}>30 Days</MenuItem></Select></FormControl></Grid>
          <Grid size={12}><Button type="submit" variant="contained" size="large" disabled={processing || !selectedCrop} startIcon={processing ? <CircularProgress size={20} color="inherit" /> : <AutoGraphOutlinedIcon />} sx={{ minHeight: 50, textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>{processing ? 'Analyzing historical market data...' : 'Generate Prediction'}</Button></Grid>
        </Grid>
      </Paper>

      {processing && <Paper sx={{ p: 2.5, border: '1px solid', borderColor: 'primary.200', bgcolor: 'primary.50' }}><Stack direction="row" spacing={1.5} alignItems="center"><CircularProgress size={24} /><Box sx={{ flex: 1 }}><Typography fontWeight={700}>Analyzing historical market data...</Typography><LinearProgress sx={{ mt: 1 }} /></Box></Stack></Paper>}

      {prediction && <>
        <Paper sx={{ p: { xs: 2, md: 3 }, bgcolor: '#173f35', color: '#fff', borderRadius: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} sx={{ mb: 3 }}><Box><Typography variant="overline" sx={{ color: '#d8e9ba', letterSpacing: '.12em' }}>Forecast result</Typography><Typography variant="h4" fontWeight={700}>{cropLabel(crop)}</Typography><Typography sx={{ color: 'rgba(255,255,255,.7)' }}>{market?.name || `Market #${prediction.market_id}`} · {horizon}-day horizon</Typography></Box><TrendChip trend={prediction.trend} /></Stack>
          <Grid container spacing={2}>
            {[['Current Price', formatPrice(prediction.current_price)], ['Forecast Price', formatPrice(prediction.predicted_price)], ['Expected Change', `${prediction.change_pct >= 0 ? '+' : ''}${Number(prediction.change_pct).toFixed(1)}%`], ['Recommendation', recommendation], ['Confidence', `${(Number(prediction.confidence) * 100).toFixed(0)}%`]].map(([label, value]) => <Grid key={label} size={{ xs: 6, sm: 4, md: 2.4 }}><Box sx={{ p: 1.75, bgcolor: 'rgba(255,255,255,.09)', borderRadius: 1.5, height: '100%' }}><Typography variant="caption" sx={{ color: 'rgba(255,255,255,.68)' }}>{label}</Typography><Typography variant="h6" fontWeight={700} sx={{ mt: .75 }}>{value}</Typography></Box></Grid>)}
          </Grid>
        </Paper>

        <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}><PriceChangeOutlinedIcon color="primary" /><Typography variant="h5" fontWeight={700} color="#173f35">Forecast Visualization</Typography></Stack>
          {chartPoints.length ? <Box sx={{ overflowX: 'auto' }}><Box sx={{ minWidth: 620, height: 330, position: 'relative', px: 2, py: 2 }}><Box sx={{ position: 'absolute', inset: '20px 24px 55px', display: 'flex', alignItems: 'stretch', gap: 1, borderBottom: '1px solid', borderLeft: '1px solid', borderColor: 'divider' }}>{chartPoints.map((point, index) => <Box key={`${point.date}-${index}`} sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', minWidth: 24 }}><Tooltip title={`${formatDate(point.date)}: ${formatPrice(point.value)}`}><Box sx={{ width: point.forecast ? 16 : 10, height: `${Math.max(((point.value - minValue) / chartRange) * 100, 4)}%`, bgcolor: point.forecast ? '#f9a825' : '#2e7d32', borderRadius: '4px 4px 0 0', transition: 'height .3s ease' }} /></Tooltip><Typography variant="caption" sx={{ position: 'absolute', bottom: -28, transform: 'rotate(-35deg)', transformOrigin: 'top right', whiteSpace: 'nowrap', fontSize: 10 }}>{formatDate(point.date)}</Typography></Box>)}</Box><Stack direction="row" spacing={2} sx={{ position: 'absolute', bottom: 5, left: 20 }}><Typography variant="caption"><Box component="span" sx={{ display: 'inline-block', width: 10, height: 10, bgcolor: '#2e7d32', mr: .5 }} />Historical</Typography><Typography variant="caption"><Box component="span" sx={{ display: 'inline-block', width: 10, height: 10, bgcolor: '#f9a825', mr: .5 }} />Forecast</Typography></Stack></Box></Box> : <Typography color="text.secondary">No historical records are available for this crop and market selection.</Typography>}
          <Alert severity="info" sx={{ mt: 1 }}>Forecast interval is not provided by the current ML response, so lower and upper bounds are unavailable.</Alert>
        </Paper>

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 7 }}><Paper sx={{ p: { xs: 2, md: 3 }, height: '100%', border: '1px solid', borderColor: 'divider' }}><Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}><RecommendOutlinedIcon color="primary" /><Typography variant="h5" fontWeight={700} color="#173f35">Prediction Explanation</Typography></Stack><Typography color="text.secondary" sx={{ lineHeight: 1.8 }}>{advice?.reason || `The model forecasts ${formatPrice(prediction.predicted_price)} from a current price of ${formatPrice(prediction.current_price)}. The expected change is ${Number(prediction.change_pct).toFixed(1)}%, with ${(Number(prediction.confidence) * 100).toFixed(0)}% confidence and ${Number(prediction.volatility_pct).toFixed(1)}% observed volatility. The system recommendation is ${recommendation}.`}</Typography></Paper></Grid>
          <Grid size={{ xs: 12, md: 5 }}><Paper sx={{ p: { xs: 2, md: 3 }, height: '100%', border: '1px solid', borderColor: 'divider' }}><Typography variant="h5" fontWeight={700} color="#173f35" sx={{ mb: 2 }}>Forecast Details</Typography><TableContainer><Table size="small"><TableHead><TableRow><TableCell>Date</TableCell><TableCell align="right">Predicted Price</TableCell><TableCell align="right">Lower Bound</TableCell><TableCell align="right">Upper Bound</TableCell></TableRow></TableHead><TableBody><TableRow><TableCell>{formatDate(prediction.forecast_date)}</TableCell><TableCell align="right">{formatPrice(prediction.predicted_price)}</TableCell><TableCell align="right">-</TableCell><TableCell align="right">-</TableCell></TableRow></TableBody></Table></TableContainer></Paper></Grid>
        </Grid>
      </>}

      <Divider />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}><Tooltip title="Saving individual predictions is not supported by the API yet"><span><Button disabled startIcon={<LockOutlinedIcon />} sx={{ textTransform: 'none' }}>Save Prediction</Button></span></Tooltip><Button component={Link} to="/predictions/history" startIcon={<HistoryOutlinedIcon />} sx={{ textTransform: 'none' }}>View Prediction History</Button><Button component={Link} to="/reports" startIcon={<AssessmentOutlinedIcon />} sx={{ textTransform: 'none' }}>Generate Report</Button><Button component={Link} to="/dashboard" variant="text" endIcon={<ArrowForwardIcon />} sx={{ textTransform: 'none', ml: { sm: 'auto' } }}>Back to Dashboard</Button></Stack>
    </Stack>
  );
}

export default PredictionPage;
