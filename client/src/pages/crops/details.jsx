import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PriceChangeOutlinedIcon from '@mui/icons-material/PriceChangeOutlined';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import DataTable from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import PriceHistoryChart from '../../components/charts/PriceHistoryChart';
import cropMetadataService from '../../services/cropMetadataService';
import cropsService from '../../services/cropsService';
import predictionsService from '../../services/predictionsService';
import pricesService from '../../services/pricesService';

const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const formatPrice = (value) => value === null || value === undefined ? '-' : `Rs. ${Number(value).toFixed(2)}`;
const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '-';
const marketLabel = (id) => id ? `Market #${id}` : 'Market unavailable';

const sortNewest = (items) => items.slice().sort((a, b) => new Date(getValue(b, 'price_date')) - new Date(getValue(a, 'price_date')));

function CropDetails() {
  const { id } = useParams();
  const [crop, setCrop] = useState(null);
  const [prices, setPrices] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [error, setError] = useState('');
  const [forecastError, setForecastError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([cropsService.get(id), pricesService.list({ page: 1, limit: 100, cropId: id })])
      .then(([cropData, priceData]) => {
        if (cancelled) return;
        setCrop(cropData);
        setPrices(priceData.items || []);
      })
      .catch((requestError) => { if (!cancelled) setError(requestError.response?.data?.message || requestError.message || 'Unable to load crop details.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  const latestPrice = useMemo(() => sortNewest(prices)[0], [prices]);
  const selectedMarketId = latestPrice ? getValue(latestPrice, 'market_id') : undefined;
  const chartPoints = useMemo(() => {
    const byDate = new Map();
    prices.forEach((price) => {
      const date = getValue(price, 'price_date');
      const values = byDate.get(date) || [];
      values.push(Number(getValue(price, 'modal_price')));
      byDate.set(date, values);
    });
    return [...byDate.entries()].map(([date, values]) => ({ date, value: values.reduce((sum, value) => sum + value, 0) / values.length }));
  }, [prices]);

  const trend = useMemo(() => {
    const sorted = sortNewest(prices);
    if (sorted.length < 2) return { label: 'Stable', value: 0, color: 'default', icon: TrendingFlatIcon };
    const current = Number(getValue(sorted[0], 'modal_price'));
    const previous = Number(getValue(sorted[1], 'modal_price'));
    const value = previous ? ((current - previous) / previous) * 100 : 0;
    if (value > 0.5) return { label: 'Increasing', value, color: 'success', icon: TrendingUpIcon };
    if (value < -0.5) return { label: 'Decreasing', value, color: 'error', icon: TrendingDownIcon };
    return { label: 'Stable', value, color: 'default', icon: TrendingFlatIcon };
  }, [prices]);

  useEffect(() => {
    let cancelled = false;
    if (!crop || !selectedMarketId) return undefined;
    setForecastLoading(true);
    setForecastError('');
    Promise.allSettled([
      predictionsService.predict(crop.id, { marketId: selectedMarketId, horizon: 7 }),
      predictionsService.advise(crop.id, { marketId: selectedMarketId, horizon: 7 }),
    ]).then(([predictionResult, adviceResult]) => {
      if (cancelled) return;
      if (predictionResult.status === 'fulfilled') setForecast(predictionResult.value);
      else setForecastError(predictionResult.reason?.response?.data?.message || 'Latest forecast is unavailable.');
      if (adviceResult.status === 'fulfilled') setAdvice(adviceResult.value);
    }).finally(() => { if (!cancelled) setForecastLoading(false); });
    return () => { cancelled = true; };
  }, [crop, selectedMarketId]);

  if (loading) return <Stack spacing={2}><Skeleton variant="rounded" height={130} /><Skeleton variant="rounded" height={360} /><Skeleton variant="rounded" height={220} /></Stack>;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!crop) return <EmptyState icon={AgricultureIcon} title="Crop not found" description="This crop may have been removed from the catalogue." action={<Button component={Link} to="/crops" startIcon={<ArrowBackIcon />} sx={{ textTransform: 'none' }}>Back to crops</Button>} />;

  const metadata = cropMetadataService.get(crop.id);
  const TrendIcon = trend.icon;
  const recentPrices = sortNewest(prices).slice(0, 8);
  const recentColumns = [
    { key: 'price_date', label: 'Date', render: (price) => formatDate(getValue(price, 'price_date')) },
    { key: 'market_id', label: 'Market', render: (price) => marketLabel(getValue(price, 'market_id')) },
    { key: 'modal_price', label: 'Modal Price', render: (price) => <Typography fontWeight={700}>{formatPrice(getValue(price, 'modal_price'))}</Typography> },
    { key: 'min_price', label: 'Range', render: (price) => `${formatPrice(getValue(price, 'min_price'))} - ${formatPrice(getValue(price, 'max_price'))}` },
    { key: 'source', label: 'Source', render: (price) => getValue(price, 'source') || '-' },
  ];

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Stack direction="row" spacing={1} alignItems="center"><Button component={Link} to="/crops" startIcon={<ArrowBackIcon />} sx={{ textTransform: 'none' }}>Crops</Button><Typography color="text.secondary">/</Typography><Typography color="text.secondary">{crop.name}</Typography></Stack>
      <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}>
          <Stack direction="row" spacing={2} alignItems="center"><Box sx={{ width: 56, height: 56, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: 'primary.50', color: 'primary.main' }}><AgricultureIcon fontSize="large" /></Box><Box><Typography variant="overline" color="primary.main" fontWeight={700}>Crop profile</Typography><Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.6rem' } }}>{crop.name}</Typography><Typography color="text.secondary">{crop.variety || 'General category'} - measured per {crop.unit || 'quintal'}</Typography></Box></Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}><Button component={Link} to={`/crops?edit=${crop.id}`} variant="outlined" startIcon={<EditOutlinedIcon />} sx={{ textTransform: 'none' }}>Edit Crop</Button><Button href="#price-history" variant="outlined" startIcon={<PriceChangeOutlinedIcon />} sx={{ textTransform: 'none' }}>View Price History</Button><Button component={Link} to="/predictions" variant="contained" endIcon={<ArrowForwardIcon />} sx={{ textTransform: 'none' }}>Predict Price</Button></Stack>
        </Stack>
        {metadata.description && <Typography color="text.secondary" sx={{ mt: 2, maxWidth: 700 }}>{metadata.description}</Typography>}
      </Paper>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Paper sx={{ p: 2.25, height: '100%' }}><Typography variant="caption" color="text.secondary">Current market price</Typography><Typography variant="h5" fontWeight={700} sx={{ mt: 1 }}>{formatPrice(getValue(latestPrice, 'modal_price'))}</Typography><Typography variant="body2" color="text.secondary">{latestPrice ? `${marketLabel(getValue(latestPrice, 'market_id'))} - ${formatDate(getValue(latestPrice, 'price_date'))}` : 'No price record yet'}</Typography></Paper></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Paper sx={{ p: 2.25, height: '100%' }}><Typography variant="caption" color="text.secondary">Current trend</Typography><Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}><TrendIcon color={trend.color === 'default' ? 'disabled' : trend.color} /><Typography variant="h6" fontWeight={700}>{trend.label}</Typography></Stack><Typography variant="body2" color="text.secondary">{trend.value ? `${trend.value > 0 ? '+' : ''}${trend.value.toFixed(1)}% from previous record` : 'Not enough records to compare'}</Typography></Paper></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Paper sx={{ p: 2.25, height: '100%' }}><Typography variant="caption" color="text.secondary">Latest forecast</Typography>{forecastLoading ? <Skeleton width="70%" height={36} /> : <Typography variant="h5" fontWeight={700} sx={{ mt: 1 }}>{forecast ? formatPrice(forecast.predicted_price) : '-'}</Typography>}<Typography variant="body2" color="text.secondary">{forecast ? `For ${formatDate(forecast.forecast_date)}` : 'ML forecast unavailable'}</Typography></Paper></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><Paper sx={{ p: 2.25, height: '100%' }}><Typography variant="caption" color="text.secondary">Recommendation</Typography>{forecastLoading ? <Skeleton width="60%" height={36} /> : <Typography variant="h5" fontWeight={700} sx={{ mt: 1 }} color={advice?.action === 'SELL' ? 'error.main' : advice?.action === 'HOLD' ? 'success.main' : 'warning.main'}>{advice?.action || '-'}</Typography>}<Typography variant="body2" color="text.secondary">{advice?.reason || 'Awaiting a usable forecast signal'}</Typography></Paper></Grid>
      </Grid>

      {forecastError && <Alert severity="info">{forecastError}</Alert>}
      <Paper id="price-history" sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}><Typography variant="h5" fontWeight={700} sx={{ color: '#173f35', mb: 2 }}>Historical Price Chart</Typography><PriceHistoryChart prices={chartPoints} /></Paper>
      <Box><Typography variant="h5" fontWeight={700} sx={{ color: '#173f35', mb: 2 }}>Recent Price Records</Typography><DataTable columns={recentColumns} rows={recentPrices} getRowId={(price) => getValue(price, 'id')} pagination={false} emptyMessage="No price records are available for this crop." /></Box>
      <Stack direction="row" spacing={1} alignItems="center" color="text.secondary"><CalendarTodayOutlinedIcon fontSize="small" /><Typography variant="body2">Crop records are sourced from the market price database. Market names will appear when the market directory API is available.</Typography></Stack>
    </Stack>
  );
}

export default CropDetails;
