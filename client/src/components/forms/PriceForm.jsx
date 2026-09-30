import { useEffect, useMemo, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

const emptyForm = { cropId: '', marketId: '', date: '', price: '', unit: '' };

function PriceForm({ open, mode = 'create', initialValue, crops, markets, submitting = false, onClose, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm({ ...emptyForm, ...initialValue });
    setErrors({});
  }, [initialValue, open]);

  const selectedCrop = useMemo(() => crops.find((crop) => String(crop.id) === String(form.cropId)), [crops, form.cropId]);
  const update = (field) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [field]: field === 'cropId' ? value : value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.cropId) nextErrors.cropId = 'Crop is required';
    if (!form.marketId) nextErrors.marketId = 'Market is required';
    if (!form.date) nextErrors.date = 'Date is required';
    if (form.price === '' || !Number.isFinite(Number(form.price)) || Number(form.price) < 0) nextErrors.price = 'Enter a valid non-negative price';
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length;
  };

  const submit = (event) => {
    event.preventDefault();
    if (validate()) onSubmit({ ...form, price: Number(form.price), cropId: Number(form.cropId), marketId: Number(form.marketId), unit: selectedCrop?.unit || form.unit || 'quintal' });
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{mode === 'edit' ? 'Edit price record' : 'Add price record'}</DialogTitle>
      <DialogContent dividers>
        <Stack component="form" id="price-form" onSubmit={submit} spacing={2.25} sx={{ pt: 1 }}>
          <FormControl required error={Boolean(errors.cropId)} disabled={mode === 'edit'}><InputLabel id="price-crop-label">Crop</InputLabel><Select labelId="price-crop-label" label="Crop" value={form.cropId} onChange={update('cropId')}>{crops.map((crop) => <MenuItem key={crop.id} value={String(crop.id)}>{crop.variety ? `${crop.name} (${crop.variety})` : crop.name}</MenuItem>)}</Select></FormControl>
          <FormControl required error={Boolean(errors.marketId)} disabled={mode === 'edit'}><InputLabel id="price-market-label">Market</InputLabel><Select labelId="price-market-label" label="Market" value={form.marketId} onChange={update('marketId')}>{markets.map((market) => <MenuItem key={market.id} value={String(market.id)}>{market.name || `Market #${market.id}`}</MenuItem>)}</Select></FormControl>
          <TextField required label="Date" type="date" value={form.date} onChange={update('date')} error={Boolean(errors.date)} helperText={errors.date} disabled={mode === 'edit'} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField required label="Price" type="number" value={form.price} onChange={update('price')} error={Boolean(errors.price)} helperText={errors.price || 'Recorded as the modal price'} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
          <TextField label="Unit" value={selectedCrop?.unit || form.unit || ''} disabled helperText="Unit is taken from the selected crop." />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>Cancel</Button><Button type="submit" form="price-form" variant="contained" disabled={submitting} sx={{ textTransform: 'none' }}>{submitting ? 'Saving...' : 'Save record'}</Button></DialogActions>
    </Dialog>
  );
}

export default PriceForm;
