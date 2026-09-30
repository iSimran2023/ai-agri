import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingState from '../../components/common/LoadingState';
import cropsService from '../../services/cropsService';
import marketsService from '../../services/marketsService';
import predictionsService from '../../services/predictionsService';
import pricesService from '../../services/pricesService';

const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const formatPrice = (value) => value === null || value === undefined ? '-' : `Rs. ${Number(value).toFixed(2)}`;
const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '-';
const trendLabel = { up: 'Increasing', down: 'Decreasing', stable: 'Stable' };

function TrendChip({ trend }) {
  const Icon = trend === 'up' ? TrendingUpIcon : trend === 'down' ? TrendingDownIcon : TrendingFlatIcon;
  return <Chip size="small" icon={<Icon />} label={trendLabel[trend] || 'Unavailable'} color={trend === 'up' ? 'success' : trend === 'down' ? 'error' : 'default'} variant="outlined" />;
}

function DetailDialog({ prediction, cropName, marketName, actualPrice, onClose }) {
  if (!prediction) return null;
  const historical = actualPrice ? [{ date: prediction.prediction_date, value: Number(prediction.current_price) }, { date: prediction.forecast_date, value: Number(actualPrice) }] : [{ date: prediction.prediction_date, value: Number(prediction.current_price) }, { date: prediction.forecast_date, value: Number(prediction.predicted_price) }];
  return (
    <Dialog open={Boolean(prediction)} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Prediction details</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <Grid container spacing={2}>{[['Prediction date', formatDate(prediction.prediction_date)], ['Crop', cropName], ['Market', marketName], ['Current price', formatPrice(prediction.current_price)], ['Predicted price', formatPrice(prediction.predicted_price)], ['Model version', prediction.model_version || '-'], ['Confidence', prediction.confidence === null ? '-' : `${(Number(prediction.confidence) * 100).toFixed(0)}%`], ['Recommendation', prediction.recommendation || 'Unavailable']].map(([label, value]) => <Grid key={label} size={{ xs: 6, sm: 3 }}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography fontWeight={700}>{value}</Typography></Grid>)}</Grid>
          <Box><Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}><InsightsOutlinedIcon color="primary" /><Typography variant="h6" fontWeight={700}>Forecast chart</Typography></Stack><Box sx={{ height: 210, display: 'flex', alignItems: 'flex-end', gap: 2, px: 2, borderBottom: '1px solid', borderLeft: '1px solid', borderColor: 'divider' }}>{historical.map((point, index) => <Tooltip key={`${point.date}-${index}`} title={`${formatDate(point.date)}: ${formatPrice(point.value)}`}><Box sx={{ flex: 1, maxWidth: 90, height: `${Math.max((point.value / Math.max(...historical.map((item) => item.value), 1)) * 100, 8)}%`, bgcolor: index === historical.length - 1 ? '#f9a825' : '#2e7d32', borderRadius: '4px 4px 0 0' }} /></Tooltip>)}</Box><Stack direction="row" spacing={2} sx={{ mt: 1 }}><Typography variant="caption"><Box component="span" sx={{ display: 'inline-block', width: 10, height: 10, bgcolor: '#2e7d32', mr: .5 }} />Current</Typography><Typography variant="caption"><Box component="span" sx={{ display: 'inline-block', width: 10, height: 10, bgcolor: '#f9a825', mr: .5 }} />Forecast / actual</Typography></Stack></Box>
          <Paper variant="outlined" sx={{ p: 2 }}><Typography fontWeight={700}>Prediction explanation</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>The model forecast {formatPrice(prediction.predicted_price)} for {formatDate(prediction.forecast_date)}, from a current price of {formatPrice(prediction.current_price)}. The recorded trend is {trendLabel[prediction.trend] || 'unavailable'} with {prediction.confidence === null ? 'unavailable' : `${(Number(prediction.confidence) * 100).toFixed(0)}%`} confidence.</Typography></Paper>
          {actualPrice && <Alert severity="info">Actual price recorded for the forecast date: {formatPrice(actualPrice)}. Evaluation metrics are shown only when returned by the history API.</Alert>}
          {(prediction.holdout_mae !== null && prediction.holdout_mae !== undefined) && <Typography variant="body2" color="text.secondary">MAE: {Number(prediction.holdout_mae).toFixed(2)}</Typography>}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

function PredictionHistory() {
  const [history, setHistory] = useState([]);
  const [total, setTotal] = useState(0);
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [prices, setPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState('');
  const [cropFilter, setCropFilter] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [recommendationFilter, setRecommendationFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [detail, setDetail] = useState(null);

  const loadInputs = async () => {
    const [cropResult, marketResult, priceResult] = await Promise.all([cropsService.list({ page: 1, limit: 200 }), marketsService.list(), pricesService.list({ page: 1, limit: 100 })]);
    setCrops(cropResult.items || []);
    setMarkets(marketResult || []);
    setPrices(priceResult.items || []);
  };

  const loadHistory = async () => {
    setLoadingRows(true);
    setError('');
    try {
      const result = await predictionsService.history({ page: page + 1, limit: rowsPerPage, cropId: cropFilter === 'all' ? undefined : cropFilter, marketId: marketFilter === 'all' ? undefined : marketFilter, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined });
      setHistory(result.items || []);
      setTotal(result.total || 0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load prediction history.');
    } finally {
      setLoading(false);
      setLoadingRows(false);
    }
  };

  useEffect(() => { Promise.all([loadInputs(), loadHistory()]).catch((requestError) => { setError(requestError.response?.data?.message || requestError.message || 'Unable to load prediction history.'); setLoading(false); }); }, []);
  useEffect(() => { if (!loading) loadHistory(); }, [page, rowsPerPage, cropFilter, marketFilter, dateFrom, dateTo]);

  const cropNameById = useMemo(() => Object.fromEntries(crops.map((crop) => [crop.id, crop.variety ? `${crop.name} (${crop.variety})` : crop.name])), [crops]);
  const marketNameById = useMemo(() => Object.fromEntries(markets.map((market) => [market.id, market.name])), [markets]);
  const marketIds = useMemo(() => [...new Set([...markets.map((market) => market.id), ...history.map((item) => item.market_id)])].sort((a, b) => a - b), [markets, history]);
  const filteredHistory = recommendationFilter === 'all' ? history : history.filter((item) => (item.recommendation || '').toUpperCase() === recommendationFilter);
  const actualPriceFor = (item) => prices.find((price) => String(getValue(price, 'crop_id')) === String(item.crop_id) && String(getValue(price, 'market_id')) === String(item.market_id) && getValue(price, 'price_date') === item.forecast_date)?.modal_price;

  if (loading) return <LoadingState label="Loading prediction history" />;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box><Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Forecast archive</Typography><Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>Prediction History</Typography><Typography color="text.secondary" sx={{ mt: .75 }}>Review previous agricultural price forecasts and recommendations.</Typography></Box>
      {error && <ErrorState message={error} onRetry={loadHistory} />}
      {!error && <>
        <Paper sx={{ p: { xs: 2, md: 2.5 }, border: '1px solid', borderColor: 'divider' }}><Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}><FormControl size="small" sx={{ minWidth: 170 }}><InputLabel>Crop</InputLabel><Select label="Crop" value={cropFilter} onChange={(event) => { setCropFilter(event.target.value); setPage(0); }}>{<MenuItem value="all">All crops</MenuItem>}{crops.map((crop) => <MenuItem key={crop.id} value={String(crop.id)}>{crop.name}</MenuItem>)}</Select></FormControl><FormControl size="small" sx={{ minWidth: 170 }}><InputLabel>Market</InputLabel><Select label="Market" value={marketFilter} onChange={(event) => { setMarketFilter(event.target.value); setPage(0); }}><MenuItem value="all">All markets</MenuItem>{marketIds.map((id) => <MenuItem key={id} value={String(id)}>{marketNameById[id] || `Market #${id}`}</MenuItem>)}</Select></FormControl><FormControl size="small" sx={{ minWidth: 180 }}><InputLabel>Recommendation</InputLabel><Select label="Recommendation" value={recommendationFilter} onChange={(event) => setRecommendationFilter(event.target.value)}><MenuItem value="all">All recommendations</MenuItem><MenuItem value="HOLD">HOLD</MenuItem><MenuItem value="SELL">SELL</MenuItem><MenuItem value="MONITOR">MONITOR</MenuItem></Select></FormControl><TextField label="From" type="date" size="small" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(0); }} slotProps={{ inputLabel: { shrink: true } }} /><TextField label="To" type="date" size="small" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(0); }} slotProps={{ inputLabel: { shrink: true } }} /></Stack></Paper>
        <Paper sx={{ overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}><TableContainer sx={{ overflowX: 'auto' }}><Table stickyHeader size="small"><TableHead><TableRow>{['Prediction Date', 'Crop', 'Market', 'Current Price', 'Predicted Price', 'Trend', 'Recommendation', 'Model Version', 'Confidence', 'Actions'].map((heading) => <TableCell key={heading}>{heading}</TableCell>)}</TableRow></TableHead><TableBody>{loadingRows ? <TableRow><TableCell colSpan={10}><LoadingState /></TableCell></TableRow> : filteredHistory.map((item) => <TableRow hover key={item.id}><TableCell>{formatDate(item.prediction_date)}</TableCell><TableCell>{item.crop_name}{item.crop_variety ? ` (${item.crop_variety})` : ''}</TableCell><TableCell>{item.market_name || marketNameById[item.market_id] || `Market #${item.market_id}`}</TableCell><TableCell>{formatPrice(item.current_price)}</TableCell><TableCell fontWeight="700">{formatPrice(item.predicted_price)}</TableCell><TableCell><TrendChip trend={item.trend} /></TableCell><TableCell>{item.recommendation ? <Chip size="small" label={item.recommendation} color={item.recommendation === 'HOLD' ? 'success' : item.recommendation === 'SELL' ? 'error' : 'warning'} /> : '-'}</TableCell><TableCell>{item.model_version || '-'}</TableCell><TableCell>{item.confidence === null ? '-' : `${(Number(item.confidence) * 100).toFixed(0)}%`}</TableCell><TableCell><Stack direction="row"><Tooltip title="View details"><Button size="small" onClick={() => setDetail(item)} startIcon={<VisibilityOutlinedIcon />} sx={{ textTransform: 'none' }}>View</Button></Tooltip><Tooltip title={actualPriceFor(item) === undefined ? 'No actual price recorded for this forecast date' : `Actual: ${actualPriceFor(item)}`}><span><Button size="small" disabled={actualPriceFor(item) === undefined} sx={{ textTransform: 'none' }}>Compare</Button></span></Tooltip></Stack></TableCell></TableRow>)}{!loadingRows && !filteredHistory.length && <TableRow><TableCell colSpan={10}><EmptyState icon={HistoryOutlinedIcon} title="No prediction history found" description="Generate a prediction to create the first history record, or adjust the filters." action={<Button component={Link} to="/predictions" variant="contained" endIcon={<ArrowForwardIcon />} sx={{ textTransform: 'none' }}>Generate prediction</Button>} /></TableCell></TableRow>}</TableBody></Table></TableContainer><TablePagination component="div" count={recommendationFilter === 'all' ? total : filteredHistory.length} page={page} rowsPerPage={rowsPerPage} rowsPerPageOptions={[10, 20, 50]} onPageChange={(_, nextPage) => setPage(nextPage)} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }} /></Paper>
      </>}
      {detail && <DetailDialog prediction={detail} cropName={cropNameById[detail.crop_id] || detail.crop_name} marketName={detail.market_name || marketNameById[detail.market_id] || `Market #${detail.market_id}`} actualPrice={actualPriceFor(detail)} onClose={() => setDetail(null)} />}
    </Stack>
  );
}

export default PredictionHistory;
