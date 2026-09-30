import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import PriceChangeOutlinedIcon from '@mui/icons-material/PriceChangeOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import PriceForm from '../../components/forms/PriceForm';
import PriceUploadDialog from '../../components/forms/PriceUploadDialog';
import authService from '../../services/authService';
import cropsService from '../../services/cropsService';
import marketsService from '../../services/marketsService';
import pricesService from '../../services/pricesService';

const getValue = (row, snake, camel = snake) => row?.[camel] ?? row?.[snake];
const formatPrice = (value) => value === null || value === undefined ? '-' : `Rs. ${Number(value).toFixed(2)}`;
const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '-';
const isoToday = () => new Date().toISOString().slice(0, 10);

function Prices() {
  const isAdmin = authService.getSession()?.user?.role === 'admin';
  const [prices, setPrices] = useState([]);
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(8);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [selectedPrice, setSelectedPrice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [viewTarget, setViewTarget] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [feedback, setFeedback] = useState({ open: false, severity: 'success', message: '' });

  const loadData = async (showRefresh = false) => {
    setError('');
    if (showRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [priceResult, cropResult, marketResult] = await Promise.all([
        pricesService.list({ page: 1, limit: 100 }),
        cropsService.list({ page: 1, limit: 200 }),
        marketsService.list(),
      ]);
      setPrices(priceResult.items || []);
      setCrops(cropResult.items || []);
      setMarkets(marketResult || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load price records.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const cropNameById = useMemo(() => Object.fromEntries(crops.map((crop) => [crop.id, crop.variety ? `${crop.name} (${crop.variety})` : crop.name])), [crops]);
  const marketOptions = useMemo(() => {
    const known = new Map(markets.map((market) => [String(market.id), market]));
    prices.forEach((price) => { const id = String(getValue(price, 'market_id')); if (!known.has(id)) known.set(id, { id: Number(id), name: `Market #${id}` }); });
    return [...known.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [markets, prices]);

  const filteredPrices = useMemo(() => prices.filter((price) => {
    const cropName = cropNameById[getValue(price, 'crop_id')] || `Crop #${getValue(price, 'crop_id')}`;
    const marketName = marketOptions.find((market) => String(market.id) === String(getValue(price, 'market_id')))?.name || `Market #${getValue(price, 'market_id')}`;
    const recordDate = getValue(price, 'price_date');
    const searchMatches = `${cropName} ${marketName}`.toLowerCase().includes(search.toLowerCase());
    return searchMatches && (cropFilter === 'all' || String(getValue(price, 'crop_id')) === cropFilter) && (marketFilter === 'all' || String(getValue(price, 'market_id')) === marketFilter) && (!dateFrom || recordDate >= dateFrom) && (!dateTo || recordDate <= dateTo);
  }).sort((a, b) => new Date(getValue(b, 'price_date')) - new Date(getValue(a, 'price_date'))), [prices, cropNameById, marketOptions, search, cropFilter, marketFilter, dateFrom, dateTo]);

  const openCreate = () => { setSelectedPrice(null); setFormMode('create'); setFormOpen(true); };
  const openEdit = (price) => { setSelectedPrice(price); setFormMode('edit'); setFormOpen(true); };
  const selectedFormValue = selectedPrice ? { cropId: String(getValue(selectedPrice, 'crop_id')), marketId: String(getValue(selectedPrice, 'market_id')), date: getValue(selectedPrice, 'price_date'), price: getValue(selectedPrice, 'modal_price'), unit: crops.find((crop) => crop.id === getValue(selectedPrice, 'crop_id'))?.unit || 'quintal' } : { date: isoToday(), cropId: crops[0]?.id ? String(crops[0].id) : '', marketId: marketOptions[0]?.id ? String(marketOptions[0].id) : '', price: '', unit: crops[0]?.unit || '' };

  const handleSave = async (form) => {
    setSubmitting(true);
    const payload = formMode === 'create' ? { crop_id: form.cropId, market_id: form.marketId, price_date: form.date, min_price: form.price, modal_price: form.price, max_price: form.price, source: 'manual_entry' } : { min_price: form.price, modal_price: form.price, max_price: form.price };
    try {
      if (formMode === 'edit') await pricesService.update(selectedPrice.id, payload);
      else await pricesService.create(payload);
      setFormOpen(false);
      await loadData(true);
      setFeedback({ open: true, severity: 'success', message: formMode === 'edit' ? 'Price record updated successfully.' : 'Price record added successfully.' });
    } catch (requestError) {
      setFeedback({ open: true, severity: 'error', message: requestError.response?.data?.message || requestError.message || 'Unable to save price record.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await pricesService.remove(getValue(deleteTarget, 'id'));
      setDeleteTarget(null);
      await loadData(true);
      setFeedback({ open: true, severity: 'success', message: 'Price record deleted successfully.' });
    } catch (requestError) {
      setFeedback({ open: true, severity: 'error', message: requestError.response?.data?.message || requestError.message || 'Unable to delete price record.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleUpload = async (file, _totalRows) => {
    setUploading(true);
    setUploadProgress(0);
    try {
      const result = await pricesService.uploadCsv(file, (event) => { if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100)); });
      await loadData(true);
      setFeedback({ open: true, severity: 'success', message: `${result.rowsProcessed} price rows imported successfully.` });
      return result;
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const marketName = (id) => marketOptions.find((market) => String(market.id) === String(id))?.name || `Market #${id}`;
  const columns = [
    { key: 'date', label: 'Date', render: (price) => formatDate(getValue(price, 'price_date')) },
    { key: 'crop', label: 'Crop', render: (price) => cropNameById[getValue(price, 'crop_id')] || `Crop #${getValue(price, 'crop_id')}` },
    { key: 'market', label: 'Market', render: (price) => marketName(getValue(price, 'market_id')) },
    { key: 'price', label: 'Price', render: (price) => <Typography fontWeight={700}>{formatPrice(getValue(price, 'modal_price'))}</Typography> },
    { key: 'unit', label: 'Unit', render: (price) => crops.find((crop) => crop.id === getValue(price, 'crop_id'))?.unit || 'quintal' },
    { key: 'createdAt', label: 'Created At', render: (price) => formatDate(getValue(price, 'created_at', 'createdAt')) },
    { key: 'actions', label: 'Actions', render: (price) => <Stack direction="row" spacing={0.5}><Tooltip title="View"><IconButton onClick={() => setViewTarget(price)} aria-label="View price record" size="small"><VisibilityOutlinedIcon fontSize="small" /></IconButton></Tooltip>{isAdmin && <Tooltip title="Edit"><IconButton onClick={() => openEdit(price)} aria-label="Edit price record" size="small"><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>}{isAdmin && <Tooltip title="Delete"><IconButton onClick={() => setDeleteTarget(price)} aria-label="Delete price record" size="small" color="error"><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>}</Stack> },
  ];

  const canAdd = isAdmin && crops.length > 0 && marketOptions.length > 0;
  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, gap: 2, flexWrap: 'wrap' }}><Box><Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Historical data</Typography><Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>Market Price Records</Typography><Typography color="text.secondary" sx={{ mt: 0.75 }}>View and manage historical agricultural commodity prices.</Typography></Box>{isAdmin && <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><Button onClick={() => setUploadOpen(true)} variant="outlined" startIcon={<FileUploadOutlinedIcon />} sx={{ textTransform: 'none' }}>Upload CSV</Button><Button onClick={openCreate} variant="contained" startIcon={<AddIcon />} disabled={!canAdd} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>Add Price</Button></Stack>}</Box>
      {error ? <ErrorState message={error} onRetry={() => loadData()} /> : !loading && !prices.length ? <EmptyState icon={PriceChangeOutlinedIcon} title="No price records yet" description={isAdmin ? (canAdd ? 'Add a historical record or import a validated CSV to begin.' : 'Add at least one crop and market before creating a price record.') : 'No price records have been added yet.'} action={canAdd && <Button onClick={openCreate} variant="contained" startIcon={<AddIcon />} sx={{ textTransform: 'none' }}>Add Price</Button>} /> : <>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}><TextField label="Search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} size="small" sx={{ flex: 1, minWidth: 190 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} /><FormControl size="small" sx={{ minWidth: 160 }}><InputLabel id="price-crop-filter">Crop</InputLabel><Select labelId="price-crop-filter" label="Crop" value={cropFilter} onChange={(event) => { setCropFilter(event.target.value); setPage(0); }}><MenuItem value="all">All crops</MenuItem>{crops.map((crop) => <MenuItem key={crop.id} value={String(crop.id)}>{crop.name}</MenuItem>)}</Select></FormControl><FormControl size="small" sx={{ minWidth: 160 }}><InputLabel id="price-market-filter">Market</InputLabel><Select labelId="price-market-filter" label="Market" value={marketFilter} onChange={(event) => { setMarketFilter(event.target.value); setPage(0); }}><MenuItem value="all">All markets</MenuItem>{marketOptions.map((market) => <MenuItem key={market.id} value={String(market.id)}>{market.name}</MenuItem>)}</Select></FormControl><TextField label="From" type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(0); }} size="small" slotProps={{ inputLabel: { shrink: true } }} /><TextField label="To" type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(0); }} size="small" slotProps={{ inputLabel: { shrink: true } }} /><Tooltip title="Refresh records"><span><IconButton onClick={() => loadData(true)} disabled={refreshing} aria-label="Refresh records"><RefreshIcon /></IconButton></span></Tooltip></Stack>
        <DataTable columns={columns} rows={filteredPrices} getRowId={(price) => getValue(price, 'id')} loading={loading} total={filteredPrices.length} page={Math.min(page, Math.max(Math.ceil(filteredPrices.length / rowsPerPage) - 1, 0))} rowsPerPage={rowsPerPage} onPageChange={(_, nextPage) => setPage(nextPage)} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }} emptyMessage="No price records match the selected filters." />
      </>}
      <PriceForm open={formOpen} mode={formMode} initialValue={selectedFormValue} crops={crops} markets={marketOptions} submitting={submitting} onClose={() => setFormOpen(false)} onSubmit={handleSave} />
      <PriceUploadDialog open={uploadOpen} uploading={uploading} progress={uploadProgress} onClose={() => setUploadOpen(false)} onUpload={handleUpload} />
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete price record?" description="This permanently removes the selected historical price record." loading={deleting} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} />
      <Dialog open={Boolean(viewTarget)} onClose={() => setViewTarget(null)} fullWidth maxWidth="xs"><DialogTitle>Price record</DialogTitle><DialogContent dividers>{viewTarget && <Stack spacing={1.5}><Typography><strong>Date:</strong> {formatDate(getValue(viewTarget, 'price_date'))}</Typography><Typography><strong>Crop:</strong> {cropNameById[getValue(viewTarget, 'crop_id')] || `Crop #${getValue(viewTarget, 'crop_id')}`}</Typography><Typography><strong>Market:</strong> {marketName(getValue(viewTarget, 'market_id'))}</Typography><Typography><strong>Modal price:</strong> {formatPrice(getValue(viewTarget, 'modal_price'))}</Typography><Typography><strong>Range:</strong> {formatPrice(getValue(viewTarget, 'min_price'))} - {formatPrice(getValue(viewTarget, 'max_price'))}</Typography><Chip size="small" label={getValue(viewTarget, 'source') || 'Unspecified source'} sx={{ alignSelf: 'flex-start' }} /></Stack>}</DialogContent></Dialog>
      <Snackbar open={feedback.open} autoHideDuration={5000} onClose={() => setFeedback((current) => ({ ...current, open: false }))}><Alert severity={feedback.severity} variant="filled" onClose={() => setFeedback((current) => ({ ...current, open: false }))}>{feedback.message}</Alert></Snackbar>
    </Stack>
  );
}

export default Prices;
