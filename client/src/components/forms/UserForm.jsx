import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

const emptyForm = { fullName: '', email: '', role: 'farmer', isActive: true, password: '' };

function UserForm({ open, mode = 'create', initialValue, submitting = false, onClose, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  useEffect(() => { setForm({ ...emptyForm, ...initialValue, password: '' }); setErrors({}); }, [initialValue, open]);

  const update = (field) => (event) => { const value = field === 'isActive' ? event.target.checked : event.target.value; setForm((current) => ({ ...current, [field]: value })); setErrors((current) => ({ ...current, [field]: '' })); };
  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim() || form.fullName.trim().length > 150) nextErrors.fullName = 'Full name is required (max 150 characters)';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email address';
    if (!form.role) nextErrors.role = 'Role is required';
    if (mode === 'create' && form.password.length < 8) nextErrors.password = 'Initial password must be at least 8 characters';
    if (mode === 'edit' && form.password && form.password.length < 8) nextErrors.password = 'Password must be at least 8 characters';
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length;
  };
  const submit = (event) => { event.preventDefault(); if (validate()) { const payload = { fullName: form.fullName.trim(), email: form.email.trim().toLowerCase(), role: form.role, isActive: form.isActive }; if (form.password) payload.password = form.password; onSubmit(payload); } };

  return <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm"><DialogTitle>{mode === 'edit' ? 'Edit user' : 'Add user'}</DialogTitle><DialogContent dividers><Stack component="form" id="user-form" onSubmit={submit} spacing={2.25} sx={{ pt: 1 }}><TextField required autoFocus label="Full Name" value={form.fullName} onChange={update('fullName')} error={Boolean(errors.fullName)} helperText={errors.fullName} slotProps={{ htmlInput: { maxLength: 150 } }} /><TextField required label="Email" type="email" value={form.email} onChange={update('email')} error={Boolean(errors.email)} helperText={errors.email} autoComplete="off" /><FormControl required error={Boolean(errors.role)}><InputLabel id="user-role-label">Role</InputLabel><Select labelId="user-role-label" label="Role" value={form.role} onChange={update('role')}><MenuItem value="admin">Admin</MenuItem><MenuItem value="analyst">Analyst</MenuItem><MenuItem value="farmer">Farmer</MenuItem></Select></FormControl><TextField label={mode === 'create' ? 'Initial Password' : 'Reset Password'} type="password" value={form.password} onChange={update('password')} error={Boolean(errors.password)} helperText={errors.password || (mode === 'edit' ? 'Leave blank to keep the current password.' : 'Required for the new account.')} autoComplete="new-password" /><FormControlLabel control={<Checkbox checked={form.isActive} onChange={update('isActive')} />} label="Active account" /></Stack></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>Cancel</Button><Button type="submit" form="user-form" variant="contained" disabled={submitting} sx={{ textTransform: 'none' }}>{submitting ? 'Saving...' : 'Save user'}</Button></DialogActions></Dialog>;
}

export default UserForm;
