import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import DataTable from '../../components/common/DataTable';
import ErrorState from '../../components/common/ErrorState';
import authService from '../../services/authService';
import usersService from '../../services/usersService';

// Roles are a fixed enum on the users table (server/src/modules/users/users.validation.js)
// and permissions are enforced by requireRole() on the routes — there is no roles table
// or permission API, so this page reads as the mirror of those guards.
const ACTIONS = ['View', 'Create', 'Edit', 'Delete'];

const ROLES = [
  {
    name: 'admin',
    label: 'Admin',
    description: 'Full access: manages accounts, crop master data and price records.',
    permissions: {
      Users: ['View', 'Create', 'Edit', 'Delete'],
      Crops: ['View', 'Create', 'Edit', 'Delete'],
      Prices: ['View', 'Create', 'Edit', 'Delete'],
      Predictions: ['View', 'Create'],
      Advisory: ['View', 'Create'],
      Reports: ['View'],
    },
  },
  {
    name: 'analyst',
    label: 'Analyst',
    description: 'Reads market data and runs price predictions and advisories.',
    permissions: {
      Users: [],
      Crops: ['View'],
      Prices: ['View'],
      Predictions: ['View', 'Create'],
      Advisory: ['View', 'Create'],
      Reports: ['View'],
    },
  },
  {
    name: 'farmer',
    label: 'Farmer',
    description: 'Reads market data and runs price predictions and advisories.',
    permissions: {
      Users: [],
      Crops: ['View'],
      Prices: ['View'],
      Predictions: ['View', 'Create'],
      Advisory: ['View', 'Create'],
      Reports: ['View'],
    },
  },
];

const MODULES = Object.keys(ROLES[0].permissions);

function PermissionMatrix({ role }) {
  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <Box sx={{ px: 2, py: 1.5 }}>
        <Typography fontWeight={700}>{role.label}</Typography>
        <Typography variant="body2" color="text.secondary">{role.description}</Typography>
      </Box>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label={`${role.label} permissions`}>
          <TableHead>
            <TableRow>
              <TableCell>Module</TableCell>
              {ACTIONS.map((action) => <TableCell key={action} align="center">{action}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {MODULES.map((module) => (
              <TableRow key={module}>
                <TableCell>{module}</TableCell>
                {ACTIONS.map((action) => {
                  const allowed = role.permissions[module].includes(action);
                  return (
                    <TableCell key={action} align="center">
                      {allowed
                        ? <CheckIcon fontSize="small" color="success" titleAccess={`${action} allowed`} />
                        : <Box component="span" aria-label={`${action} not allowed`} sx={{ color: 'text.disabled' }}>-</Box>}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

function AdminRoles() {
  const navigate = useNavigate();
  const session = authService.getSession();
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { if (!session) navigate('/login', { replace: true }); }, [navigate, session]);

  const loadCounts = async () => {
    setLoading(true); setError('');
    try {
      const results = await Promise.all(ROLES.map((role) => usersService.list({ page: 1, limit: 1, role: role.name })));
      setCounts(Object.fromEntries(ROLES.map((role, index) => [role.name, results[index].total || 0])));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load role usage.');
    } finally { setLoading(false); }
  };

  useEffect(() => { if (session?.user?.role === 'admin') loadCounts(); }, [session?.user?.role]);

  const columns = [
    { key: 'label', label: 'Role', render: (role) => <Typography fontWeight={700}>{role.label}</Typography> },
    { key: 'description', label: 'Description' },
    { key: 'users', label: 'Users', align: 'right', render: (role) => counts[role.name] ?? 0 },
    { key: 'status', label: 'Status', render: () => <Chip size="small" label="Active" color="success" variant="outlined" /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (role) => (
        <Button size="small" onClick={() => navigate(`/admin/users?role=${role.name}`)} sx={{ textTransform: 'none' }}>
          View users
        </Button>
      ),
    },
  ];

  if (!session) return null;
  if (session.user?.role !== 'admin') return <Alert severity="error">You do not have permission to access Role Management.</Alert>;

  return (
    <Stack spacing={3} sx={{ pb: 4 }}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Administration</Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>Roles &amp; Permissions</Typography>
        <Typography color="text.secondary" sx={{ mt: .75 }}>
          Roles are built into the platform. Assign them per user from User Management.
        </Typography>
      </Box>

      {error
        ? <ErrorState message={error} onRetry={loadCounts} />
        : <DataTable columns={columns} rows={ROLES} getRowId={(role) => role.name} loading={loading} pagination={false} />}

      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>Permission matrix</Typography>
        <Stack spacing={2}>
          {ROLES.map((role) => <PermissionMatrix key={role.name} role={role} />)}
        </Stack>
      </Box>
    </Stack>
  );
}

export default AdminRoles;
