import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';

const sections = [
  {
    title: 'User Management',
    description: 'Create accounts, assign roles, and activate or deactivate users.',
    to: '/admin/users',
    icon: GroupOutlinedIcon,
  },
  {
    title: 'Roles & Permissions',
    description: 'Review the platform roles and what each one can access.',
    to: '/admin/roles',
    icon: SecurityOutlinedIcon,
  },
  {
    title: 'ML Model Performance',
    description: 'Compare ARIMA/SARIMA/XGBoost on real evaluation data and see which model is selected, and why.',
    to: '/admin/ml-performance',
    icon: ScienceOutlinedIcon,
  },
];

function Admin() {
  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Administration</Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>Admin Panel</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>Manage users and platform access controls.</Typography>
      </Box>

      <Grid container spacing={2.5}>
        {sections.map(({ title, description, to, icon: Icon }) => (
          <Grid key={to} size={{ xs: 12, sm: 6 }}>
            <Paper sx={{ p: 3, height: '100%', border: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: 2, bgcolor: '#d8e9ba', color: '#173f35' }}>
                <Icon />
              </Box>
              <Typography variant="h6" fontWeight={700} color="#173f35">{title}</Typography>
              <Typography color="text.secondary" sx={{ flex: 1 }}>{description}</Typography>
              <Button component={Link} to={to} endIcon={<ArrowForwardIcon />} sx={{ alignSelf: 'flex-start', textTransform: 'none', fontWeight: 700 }}>
                Open
              </Button>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 2 }}>
        <AdminPanelSettingsOutlinedIcon color="primary" />
        <Typography color="text.secondary">Signed in with administrator access. Changes made here affect all users of the platform.</Typography>
      </Paper>
    </Stack>
  );
}

export default Admin;
