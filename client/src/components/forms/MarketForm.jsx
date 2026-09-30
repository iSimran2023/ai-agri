import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

const emptyForm = {
  name: '',
  state: '',
  district: '',
  isActive: true,
};

function MarketForm({ open, mode = 'create', initialValue, submitting = false, onClose, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm({ ...emptyForm, ...initialValue });
    setErrors({});
  }, [initialValue, open]);

  const update = (field) => (event) => {
    const value = field === 'isActive' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Market name is required';
    else if (form.name.trim().length > 150) nextErrors.name = 'Use 150 characters or fewer';
    if (!form.state.trim()) nextErrors.state = 'State is required';
    else if (form.state.trim().length > 100) nextErrors.state = 'Use 100 characters or fewer';
    if (form.district.trim().length > 100) nextErrors.district = 'Use 100 characters or fewer';
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length;
  };

  const submit = (event) => {
    event.preventDefault();
    if (validate()) onSubmit({ ...form, name: form.name.trim(), state: form.state.trim(), district: form.district.trim() || null });
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{mode === 'edit' ? 'Edit market' : 'Add market'}</DialogTitle>
      <DialogContent dividers>
        <Stack component="form" id="market-form" onSubmit={submit} spacing={2.25} sx={{ pt: 1 }}>
          <TextField label="Market Name" value={form.name} onChange={update('name')} error={Boolean(errors.name)} helperText={errors.name} required autoFocus slotProps={{ htmlInput: { maxLength: 150 } }} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField fullWidth label="State" value={form.state} onChange={update('state')} error={Boolean(errors.state)} helperText={errors.state} required slotProps={{ htmlInput: { maxLength: 100 } }} />
            <TextField fullWidth label="District (optional)" value={form.district} onChange={update('district')} error={Boolean(errors.district)} helperText={errors.district} slotProps={{ htmlInput: { maxLength: 100 } }} />
          </Stack>
          <FormControlLabel control={<Checkbox checked={form.isActive} onChange={update('isActive')} />} label="Active market" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>Cancel</Button><Button type="submit" form="market-form" variant="contained" disabled={submitting} sx={{ textTransform: 'none' }}>{submitting ? 'Saving...' : 'Save market'}</Button></DialogActions>
    </Dialog>
  );
}

export default MarketForm;
