import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Box from '@mui/material/Box';
import authService from '../../services/authService';

const emailPattern = /^\S+@\S+\.\S+$/;

function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const updateField = (field) => (event) => {
    const value = field === 'rememberMe' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setErrorMessage('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim()) nextErrors.email = 'Email is required';
    else if (!emailPattern.test(form.email.trim())) nextErrors.email = 'Enter a valid email address';
    if (!form.password) nextErrors.password = 'Password is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setErrorMessage('');
    try {
      const session = await authService.login(form.email.trim().toLowerCase(), form.password, form.rememberMe);
      const destination = session.user?.role === 'admin' ? '/admin' : '/dashboard';
      navigate(destination, { replace: true });
    } catch (error) {
      const message = error.response?.data?.message || 'Unable to sign in. Check your credentials and try again.';
      setErrorMessage(message);
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: '#f5f7f4', display: 'flex' }}>
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: '46%',
          minHeight: '100dvh',
          position: 'relative',
          overflow: 'hidden',
          bgcolor: '#173f35',
          color: '#fff',
          p: { md: 6, lg: 9 },
          alignItems: 'flex-end',
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            opacity: 0.24,
            backgroundImage: 'linear-gradient(125deg, transparent 0 46%, rgba(205, 226, 178, .24) 46% 46.4%, transparent 46.4%), linear-gradient(35deg, transparent 0 62%, rgba(205, 226, 178, .18) 62% 62.35%, transparent 62.35%)',
            backgroundSize: '280px 280px, 360px 360px',
          },
        }}
      >
        <Box sx={{ position: 'absolute', top: '16%', right: '15%', width: 190, height: 190, border: '1px solid rgba(216, 233, 186, .4)', borderRadius: '50%' }} />
        <Box sx={{ position: 'absolute', top: '20%', right: '21%', width: 82, height: 82, border: '1px solid rgba(216, 233, 186, .4)', borderRadius: '50%' }} />
        <Box sx={{ position: 'absolute', top: '27%', right: '27%', color: '#d8e9ba' }}><AgricultureIcon sx={{ fontSize: 72 }} /></Box>
        <Stack spacing={3} sx={{ position: 'relative', maxWidth: 490 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: 2, bgcolor: '#d8e9ba', color: '#173f35' }}>
              <AgricultureIcon />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '.02em' }}>AgriPredict</Typography>
          </Box>
          <Typography variant="h2" sx={{ fontWeight: 700, lineHeight: 1.08, letterSpacing: '-.03em' }}>
            Better decisions begin with better market signals.
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,.74)', fontSize: '1.08rem', lineHeight: 1.7, maxWidth: 430 }}>
            AI-powered agricultural market price forecasting and decision support.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', color: '#d8e9ba' }}>
            <Box sx={{ width: 34, height: 2, bgcolor: '#d8e9ba' }} />
            <Typography variant="body2" sx={{ letterSpacing: '.08em', textTransform: 'uppercase' }}>Market intelligence for every harvest</Typography>
          </Box>
        </Stack>
      </Box>

      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 2.5, sm: 5, lg: 8 } }}>
        <Paper elevation={0} sx={{ width: '100%', maxWidth: 470, p: { xs: 0, sm: 1 }, bgcolor: 'transparent' }}>
          <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.25, mb: 6 }}>
            <AgricultureIcon sx={{ color: 'primary.main', fontSize: 32 }} />
            <Typography variant="h6" fontWeight={700}>AgriPredict</Typography>
          </Box>
          <Stack spacing={1} sx={{ mb: 4 }}>
            <Typography variant="overline" sx={{ color: 'primary.main', fontWeight: 700, letterSpacing: '.12em' }}>Secure access</Typography>
            <Typography variant="h3" sx={{ fontWeight: 700, letterSpacing: '-.025em', color: '#173f35' }}>Sign in to your account</Typography>
            <Typography color="text.secondary">Access crop insights, market prices, and forecast tools.</Typography>
          </Stack>

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <Stack spacing={2.5}>
              <TextField
                fullWidth
                required
                id="email"
                name="email"
                label="Email address"
                type="email"
                value={form.email}
                onChange={updateField('email')}
                error={Boolean(errors.email)}
                helperText={errors.email}
                autoComplete="email"
                autoFocus
                InputProps={{ startAdornment: <InputAdornment position="start"><EmailOutlinedIcon color="action" /></InputAdornment> }}
              />
              <TextField
                fullWidth
                required
                id="password"
                name="password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={updateField('password')}
                error={Boolean(errors.password)}
                helperText={errors.password}
                autoComplete="current-password"
                InputProps={{
                  startAdornment: <InputAdornment position="start"><LockOutlinedIcon color="action" /></InputAdornment>,
                  endAdornment: <InputAdornment position="end"><IconButton aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} edge="end">{showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}</IconButton></InputAdornment>,
                }}
              />
              <FormControlLabel control={<Checkbox checked={form.rememberMe} onChange={updateField('rememberMe')} />} label="Remember me" sx={{ alignSelf: 'flex-start' }} />
              <Button type="submit" variant="contained" size="large" fullWidth disabled={loading} endIcon={!loading && <ArrowForwardIcon />} sx={{ minHeight: 52, borderRadius: 2, fontWeight: 700, textTransform: 'none', fontSize: '1rem' }}>
                {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign in'}
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ my: 4 }} />
          <Typography variant="body2" color="text.secondary" textAlign="center">
            Need an account? <Box component={Link} to="/register" sx={{ color: 'primary.main', fontWeight: 700, textDecoration: 'none' }}>Create one</Box>
          </Typography>
        </Paper>
      </Box>

      <Snackbar open={snackbarOpen} autoHideDuration={6000} onClose={() => setSnackbarOpen(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbarOpen(false)} severity="error" variant="filled" sx={{ width: '100%' }}>{errorMessage}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Login;
