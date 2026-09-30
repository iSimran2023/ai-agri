import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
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
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import UserForm from '../../components/forms/UserForm';
import authService from '../../services/authService';
import usersService from '../../services/usersService';

const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '-';

function AdminUsers() {
  const navigate = useNavigate();
  const session = authService.getSession();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get('role') || 'all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [selectedUser, setSelectedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState({ open: false, severity: 'success', message: '' });

  useEffect(() => { if (!session) navigate('/login', { replace: true }); }, [navigate, session]);

  const loadUsers = async () => {
    setLoading(true); setError('');
    try {
      const result = await usersService.list({ page: page + 1, limit: rowsPerPage, search: search || undefined, role: role === 'all' ? undefined : role, status: status === 'all' ? undefined : status });
      setUsers(result.items || []); setTotal(result.total || 0);
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Unable to load users.'); } finally { setLoading(false); }
  };

  useEffect(() => { if (session?.user?.role === 'admin') loadUsers(); }, [page, rowsPerPage, search, role, status, session?.user?.role]);

  const openCreate = () => { setSelectedUser(null); setFormMode('create'); setFormOpen(true); };
  const openEdit = (user) => { setSelectedUser(user); setFormMode('edit'); setFormOpen(true); };
  const saveUser = async (data) => { setSubmitting(true); try { if (formMode === 'edit') await usersService.update(selectedUser.id, data); else await usersService.create(data); setFormOpen(false); await loadUsers(); setFeedback({ open: true, severity: 'success', message: formMode === 'edit' ? 'User updated successfully.' : 'User created successfully.' }); } catch (requestError) { setFeedback({ open: true, severity: 'error', message: requestError.response?.data?.message || requestError.message || 'Unable to save user.' }); } finally { setSubmitting(false); } };
  const toggleStatus = async (user) => { try { await usersService.update(user.id, { isActive: !user.is_active }); await loadUsers(); setFeedback({ open: true, severity: 'success', message: `${user.full_name} is now ${user.is_active ? 'inactive' : 'active'}.` }); } catch (requestError) { setFeedback({ open: true, severity: 'error', message: requestError.response?.data?.message || 'Unable to change account status.' }); } };
  const deleteUser = async () => { if (!deleteTarget) return; setDeleting(true); try { await usersService.remove(deleteTarget.id); setDeleteTarget(null); await loadUsers(); setFeedback({ open: true, severity: 'success', message: 'User deleted successfully.' }); } catch (requestError) { setFeedback({ open: true, severity: 'error', message: requestError.response?.data?.message || 'Unable to delete user.' }); } finally { setDeleting(false); } };

  const roleOptions = useMemo(() => [...new Set(users.map((user) => user.role))].filter(Boolean), [users]);
  const columns = [
    { key: 'name', label: 'Name', render: (user) => <Typography fontWeight={700}>{user.full_name}</Typography> },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (user) => <Chip size="small" label={user.role} variant="outlined" /> },
    { key: 'status', label: 'Status', render: (user) => <Chip size="small" label={user.is_active ? 'Active' : 'Inactive'} color={user.is_active ? 'success' : 'default'} variant="outlined" /> },
    { key: 'created_at', label: 'Created Date', render: (user) => formatDate(user.created_at) },
    { key: 'updated_at', label: 'Last Activity', render: (user) => formatDate(user.updated_at) },
    { key: 'actions', label: 'Actions', render: (user) => <Stack direction="row" spacing={0.25}><Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(user)} aria-label={`Edit ${user.full_name}`}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip><Tooltip title={user.is_active ? 'Deactivate' : 'Activate'}><IconButton size="small" onClick={() => toggleStatus(user)} disabled={user.id === session?.user?.id} aria-label={`${user.is_active ? 'Deactivate' : 'Activate'} ${user.full_name}`}>{user.is_active ? <BlockOutlinedIcon fontSize="small" /> : <CheckCircleOutlinedIcon fontSize="small" />}</IconButton></Tooltip><Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget(user)} disabled={user.id === session?.user?.id} aria-label={`Delete ${user.full_name}`}><DeleteOutlineOutlinedIcon fontSize="small" /></IconButton></Tooltip></Stack> },
  ];

  if (!session) return null;
  if (session.user?.role !== 'admin') return <Alert severity="error">You do not have permission to access User Management.</Alert>;

  return <Stack spacing={3} sx={{ pb: 4 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, gap: 2, flexWrap: 'wrap' }}><Box><Typography variant="overline" color="primary.main" fontWeight={700} letterSpacing=".12em">Administration</Typography><Typography variant="h3" sx={{ fontWeight: 700, color: '#173f35', fontSize: { xs: '2rem', md: '2.65rem' } }}>User Management</Typography><Typography color="text.secondary" sx={{ mt: .75 }}>Manage system accounts and access roles without exposing authentication secrets.</Typography></Box><Button onClick={openCreate} variant="contained" startIcon={<AddIcon />} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>Add User</Button></Box>
    {error ? <ErrorState message={error} onRetry={loadUsers} /> : !loading && !users.length ? <EmptyState icon={PersonOutlinedIcon} title="No users found" description="Create the first managed account or adjust your filters." action={<Button onClick={openCreate} variant="contained" startIcon={<AddIcon />} sx={{ textTransform: 'none' }}>Add User</Button>} /> : <><Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}><TextField label="Search users" size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} sx={{ flex: 1, minWidth: 220 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} /><FormControl size="small" sx={{ minWidth: 150 }}><InputLabel>Role</InputLabel><Select label="Role" value={role} onChange={(event) => { setRole(event.target.value); setPage(0); }}><MenuItem value="all">All roles</MenuItem>{roleOptions.map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}</Select></FormControl><FormControl size="small" sx={{ minWidth: 150 }}><InputLabel>Status</InputLabel><Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><MenuItem value="all">All statuses</MenuItem><MenuItem value="active">Active</MenuItem><MenuItem value="inactive">Inactive</MenuItem></Select></FormControl></Stack><DataTable columns={columns} rows={users} getRowId={(user) => user.id} loading={loading} total={total} page={page} rowsPerPage={rowsPerPage} onPageChange={(_, nextPage) => setPage(nextPage)} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }} emptyMessage="No users match these filters." /></>}
    <UserForm open={formOpen} mode={formMode} initialValue={selectedUser ? { fullName: selectedUser.full_name, email: selectedUser.email, role: selectedUser.role, isActive: selectedUser.is_active } : undefined} submitting={submitting} onClose={() => setFormOpen(false)} onSubmit={saveUser} /><ConfirmDialog open={Boolean(deleteTarget)} title="Delete user?" description={`This will remove ${deleteTarget?.full_name || 'this user'} from the active user directory.`} loading={deleting} onClose={() => setDeleteTarget(null)} onConfirm={deleteUser} /><Snackbar open={feedback.open} autoHideDuration={5000} onClose={() => setFeedback((current) => ({ ...current, open: false }))}><Alert severity={feedback.severity} variant="filled">{feedback.message}</Alert></Snackbar></Stack>;
}

export default AdminUsers;
