import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import authService from '../../services/authService';
import profileService from '../../services/profileService';

const formatDate = (value) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
};

const roleLabel = (role) => (role ? role.charAt(0).toUpperCase() + role.slice(1) : '-');

const initials = (name) => (name || '')
  .split(' ')
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0].toUpperCase())
  .join('') || '?';

function SectionHeading({ title, subtitle }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography variant="h6" sx={{ fontWeight: 700, color: '#173f35' }}>{title}</Typography>
      {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
    </Box>
  );
}

function ProfileLoading() {
  return (
    <Stack spacing={3}>
      <Skeleton variant="rounded" height={140} />
      <Skeleton variant="rounded" height={220} />
      <Skeleton variant="rounded" height={260} />
    </Stack>
  );
}

const initialPasswordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

function Profile() {
  const navigate = useNavigate();
  const session = authService.getSession();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [passwordForm, setPasswordForm] = useState(initialPasswordForm);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, severity: 'success', message: '' });

  useEffect(() => { if (!session) navigate('/login', { replace: true }); }, [navigate, session]);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;
    profileService.getMe()
      .then((data) => { if (!cancelled) setProfile(data); })
      .catch((requestError) => { if (!cancelled) setError(requestError.response?.data?.message || requestError.message || 'Unable to load profile.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [session]);

  const updatePasswordField = (field) => (event) => {
    setPasswordForm((current) => ({ ...current, [field]: event.target.value }));
    setPasswordErrors((current) => ({ ...current, [field]: '' }));
  };

  const validatePasswordForm = () => {
    const nextErrors = {};
    if (!passwordForm.currentPassword) nextErrors.currentPassword = 'Current password is required';
    if (!passwordForm.newPassword) nextErrors.newPassword = 'New password is required';
    else if (passwordForm.newPassword.length < 8) nextErrors.newPassword = 'Must be at least 8 characters';
    if (passwordForm.confirmPassword !== passwordForm.newPassword) nextErrors.confirmPassword = 'Passwords do not match';
    setPasswordErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!validatePasswordForm()) return;

    setPasswordSaving(true);
    try {
      await profileService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm(initialPasswordForm);
      setSnackbar({ open: true, severity: 'success', message: 'Password updated successfully.' });
    } catch (requestError) {
      const message = requestError.response?.data?.message || 'Unable to update password.';
      setSnackbar({ open: true, severity: 'error', message });
    } finally {
      setPasswordSaving(false);
    }
  };

  if (!session) return null;
  if (loading) return <ProfileLoading />;
  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <Stack spacing={3} sx={{ pb: 4, maxWidth: 860 }}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Account</Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>My Profile</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>View your account details and manage your password.</Typography>
      </Box>

      <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems={{ xs: 'flex-start', sm: 'center' }}>
          <Avatar sx={{ width: 72, height: 72, bgcolor: '#d8e9ba', color: '#173f35', fontSize: '1.75rem', fontWeight: 700 }}>
            {initials(profile.fullName)}
          </Avatar>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#173f35' }}>{profile.fullName}</Typography>
            <Typography color="text.secondary">{profile.email}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Chip size="small" label={roleLabel(profile.role)} color="primary" variant="outlined" />
              <Chip size="small" label={profile.isActive ? 'Active' : 'Inactive'} color={profile.isActive ? 'success' : 'default'} />
            </Stack>
          </Box>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <SectionHeading title="Personal Information" />
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Typography variant="caption" color="text.secondary">Full Name</Typography>
            <Typography fontWeight={600}>{profile.fullName}</Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Typography variant="caption" color="text.secondary">Email</Typography>
            <Typography fontWeight={600}>{profile.email}</Typography>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <SectionHeading title="Security" subtitle="Update your password regularly to keep your account secure." />
        <Box component="form" onSubmit={handlePasswordSubmit} noValidate>
          <Stack spacing={2.5} sx={{ maxWidth: 420 }}>
            <TextField
              fullWidth
              label="Current password"
              type={showPasswords ? 'text' : 'password'}
              value={passwordForm.currentPassword}
              onChange={updatePasswordField('currentPassword')}
              error={Boolean(passwordErrors.currentPassword)}
              helperText={passwordErrors.currentPassword}
              autoComplete="current-password"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><LockOutlinedIcon color="action" /></InputAdornment> } }}
            />
            <TextField
              fullWidth
              label="New password"
              type={showPasswords ? 'text' : 'password'}
              value={passwordForm.newPassword}
              onChange={updatePasswordField('newPassword')}
              error={Boolean(passwordErrors.newPassword)}
              helperText={passwordErrors.newPassword || 'At least 8 characters'}
              autoComplete="new-password"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><LockOutlinedIcon color="action" /></InputAdornment> } }}
            />
            <TextField
              fullWidth
              label="Confirm new password"
              type={showPasswords ? 'text' : 'password'}
              value={passwordForm.confirmPassword}
              onChange={updatePasswordField('confirmPassword')}
              error={Boolean(passwordErrors.confirmPassword)}
              helperText={passwordErrors.confirmPassword}
              autoComplete="new-password"
              slotProps={{ input: {
                startAdornment: <InputAdornment position="start"><LockOutlinedIcon color="action" /></InputAdornment>,
                endAdornment: <InputAdornment position="end"><IconButton aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'} onClick={() => setShowPasswords((visible) => !visible)} edge="end">{showPasswords ? <VisibilityOffIcon /> : <VisibilityIcon />}</IconButton></InputAdornment>,
              } }}
            />
            <Button type="submit" variant="contained" disabled={passwordSaving} sx={{ alignSelf: 'flex-start', textTransform: 'none', fontWeight: 700, borderRadius: 2, px: 3 }}>
              {passwordSaving ? <CircularProgress size={22} color="inherit" /> : 'Update password'}
            </Button>
          </Stack>
        </Box>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
        <SectionHeading title="Account Information" />
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Typography variant="caption" color="text.secondary">Role</Typography>
            <Typography fontWeight={600}>{roleLabel(profile.role)}</Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Typography variant="caption" color="text.secondary">Status</Typography>
            <Box><Chip size="small" label={profile.isActive ? 'Active' : 'Inactive'} color={profile.isActive ? 'success' : 'default'} sx={{ mt: 0.5 }} /></Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Typography variant="caption" color="text.secondary">Created Date</Typography>
            <Typography fontWeight={600}>{formatDate(profile.createdAt)}</Typography>
          </Grid>
        </Grid>
      </Paper>

      <Snackbar open={snackbar.open} autoHideDuration={5000} onClose={() => setSnackbar((current) => ({ ...current, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar((current) => ({ ...current, open: false }))} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

export default Profile;
