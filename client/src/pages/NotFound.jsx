import { Link, useNavigate } from 'react-router-dom';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

function NotFound() {
  const navigate = useNavigate();

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: '#f5f7f4', display: 'grid', placeItems: 'center', p: 3 }}>
      <Stack spacing={3} alignItems="center" textAlign="center" sx={{ maxWidth: 480 }}>
        <Box sx={{ position: 'relative', display: 'grid', placeItems: 'center', width: 96, height: 96, borderRadius: '50%', bgcolor: '#d8e9ba' }}>
          <AgricultureIcon sx={{ fontSize: 44, color: '#173f35' }} />
        </Box>
        <Typography sx={{ fontWeight: 700, fontSize: { xs: '4rem', sm: '5.5rem' }, lineHeight: 1, color: '#173f35', letterSpacing: '-.03em' }}>
          404
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, color: '#173f35' }}>Page not found</Typography>
        <Typography color="text.secondary">
          The page you are looking for does not exist or may have been moved.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ pt: 1 }}>
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate(-1)}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
          >
            Go Back
          </Button>
          <Button
            component={Link}
            to="/dashboard"
            variant="contained"
            startIcon={<DashboardOutlinedIcon />}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
          >
            Go to Dashboard
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}

export default NotFound;
