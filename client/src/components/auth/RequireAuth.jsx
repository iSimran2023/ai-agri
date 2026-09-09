import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import authService from '../../services/authService';

function RequireAuth({ children, role }) {
  const navigate = useNavigate();
  const session = authService.getSession();

  useEffect(() => {
    if (!session) navigate('/login', { replace: true });
  }, [navigate, session]);

  if (!session) return null;
  if (role && session.user?.role !== role) {
    return <Alert severity="error" sx={{ m: 3 }}>You do not have permission to access this page.</Alert>;
  }
  return children;
}

export default RequireAuth;
