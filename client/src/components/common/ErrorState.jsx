import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';

function ErrorState({ message = 'Unable to load this data.', onRetry }) {
  return (
    <Stack spacing={2}>
      <Alert severity="error">{message}</Alert>
      {onRetry && <Button onClick={onRetry} variant="outlined" sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>Try again</Button>}
    </Stack>
  );
}

export default ErrorState;
