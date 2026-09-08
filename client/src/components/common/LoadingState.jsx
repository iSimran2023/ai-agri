import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

function LoadingState({ label = 'Loading data...' }) {
  return (
    <Box sx={{ minHeight: 220, display: 'grid', placeItems: 'center', gap: 1 }}>
      <CircularProgress size={30} aria-label={label} />
    </Box>
  );
}

export default LoadingState;
