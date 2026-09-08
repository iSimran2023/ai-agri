import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Box sx={{ py: 7, px: 3, textAlign: 'center' }}>
      {Icon && <Icon color="disabled" sx={{ fontSize: 44, mb: 1 }} />}
      <Typography variant="h6" fontWeight={700}>{title}</Typography>
      {description && <Typography color="text.secondary" sx={{ mt: 0.75 }}>{description}</Typography>}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

export default EmptyState;
