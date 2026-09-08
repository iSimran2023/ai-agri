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
  location: '',
  province: '',
  district: '',
  description: '',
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
    const requiredFields = [
      ['name', 'Market name is required', 150],
      ['location', 'Location is required', 150],
      ['province', 'Province is required', 100],
      ['district', 'District is required', 100],
    ];
    requiredFields.forEach(([field, message, maxLength]) => {
      if (!form[field].trim()) nextErrors[field] = message;
      else if (form[field].trim().length > maxLength) nextErrors[field] = `Use ${maxLength} characters or fewer`;
    });
    if (form.description.length > 255) nextErrors.description = 'Use 255 characters or fewer';
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length;
  };

  const submit = (event) => {
    event.preventDefault();
    if (validate()) onSubmit({ ...form, name: form.name.trim(), location: form.location.trim(), province: form.province.trim(), district: form.district.trim(), description: form.description.trim() });
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{mode === 'edit' ? 'Edit market' : 'Add market'}</DialogTitle>
      <DialogContent dividers>
        <Stack component="form" id="market-form" onSubmit={submit} spacing={2.25} sx={{ pt: 1 }}>
          <TextField label="Market Name" value={form.name} onChange={update('name')} error={Boolean(errors.name)} helperText={errors.name} required autoFocus inputProps={{ maxLength: 150 }} />
          <TextField label="Location" value={form.location} onChange={update('location')} error={Boolean(errors.location)} helperText={errors.location} required inputProps={{ maxLength: 150 }} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField fullWidth label="Province" value={form.province} onChange={update('province')} error={Boolean(errors.province)} helperText={errors.province} required inputProps={{ maxLength: 100 }} />
            <TextField fullWidth label="District" value={form.district} onChange={update('district')} error={Boolean(errors.district)} helperText={errors.district} required inputProps={{ maxLength: 100 }} />
          </Stack>
          <TextField label="Description" value={form.description} onChange={update('description')} error={Boolean(errors.description)} helperText={errors.description} multiline minRows={3} inputProps={{ maxLength: 255 }} />
          <FormControlLabel control={<Checkbox checked={form.isActive} onChange={update('isActive')} />} label="Active market" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>Cancel</Button><Button type="submit" form="market-form" variant="contained" disabled={submitting} sx={{ textTransform: 'none' }}>{submitting ? 'Saving...' : 'Save market'}</Button></DialogActions>
    </Dialog>
  );
}

export default MarketForm;
