import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';

const countRows = async (file) => Math.max((await file.text()).split(/\r?\n/).filter((line) => line.trim()).length - 1, 0);

function PriceUploadDialog({ open, uploading = false, progress = 0, onClose, onUpload }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [totalRows, setTotalRows] = useState(0);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [dragging, setDragging] = useState(false);

  const chooseFile = async (nextFile) => {
    setSummary(null);
    setError('');
    if (!nextFile) return;
    if (!nextFile.name.toLowerCase().endsWith('.csv')) { setError('Only .csv files are accepted.'); return; }
    if (nextFile.size > 5 * 1024 * 1024) { setError('CSV files must be 5 MB or smaller.'); return; }
    setFile(nextFile);
    setTotalRows(await countRows(nextFile));
  };

  const upload = async () => {
    if (!file || !totalRows) { setError('Choose a CSV file with at least one data row.'); return; }
    try {
      const result = await onUpload(file, totalRows);
      const successfulRows = result.rowsProcessed ?? totalRows;
      setSummary({ total: totalRows, successful: successfulRows, failed: totalRows - successfulRows, errors: [] });
    } catch (uploadError) {
      const message = uploadError.response?.data?.message || uploadError.message || 'CSV import failed.';
      setSummary({ total: totalRows, successful: 0, failed: totalRows, errors: [message] });
    }
  };

  const close = () => { if (!uploading) { setFile(null); setTotalRows(0); setError(''); setSummary(null); onClose(); } };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>Upload price records</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">Upload a CSV with columns: crop_id, market_id, price_date, min_price, max_price, modal_price, source. Maximum file size: 5 MB.</Typography>
          <Paper variant="outlined" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }} sx={{ p: 4, textAlign: 'center', borderStyle: 'dashed', borderColor: dragging ? 'primary.main' : 'divider', bgcolor: dragging ? 'primary.50' : 'transparent', cursor: 'pointer' }} onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click(); }}><input ref={inputRef} hidden type="file" accept=".csv,text/csv" onChange={(event) => chooseFile(event.target.files[0])} /><CloudUploadOutlinedIcon color="primary" sx={{ fontSize: 42 }} /><Typography fontWeight={700} sx={{ mt: 1 }}>Drop your CSV here or choose a file</Typography><Typography variant="body2" color="text.secondary">CSV only</Typography></Paper>
          {file && <Stack direction="row" spacing={1} alignItems="center"><DescriptionOutlinedIcon color="primary" /><Box><Typography variant="body2" fontWeight={700}>{file.name}</Typography><Typography variant="caption" color="text.secondary">{totalRows} data rows detected</Typography></Box></Stack>}
          {error && <Alert severity="error">{error}</Alert>}
          {uploading && <Box><LinearProgress variant="determinate" value={progress} /><Typography variant="caption" color="text.secondary">Uploading {progress}%</Typography></Box>}
          {summary && <Paper variant="outlined" sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Import summary</Typography><Stack direction="row" spacing={2} flexWrap="wrap"><Typography variant="body2">Total: <strong>{summary.total}</strong></Typography><Typography variant="body2" color="success.main">Successful: <strong>{summary.successful}</strong></Typography><Typography variant="body2" color={summary.failed ? 'error.main' : 'text.secondary'}>Failed: <strong>{summary.failed}</strong></Typography></Stack>{summary.errors.length > 0 && <Box sx={{ mt: 1.5 }}><Typography variant="body2" fontWeight={700}>Error details</Typography>{summary.errors.map((detail) => <Typography key={detail} variant="body2" color="error.main">{detail}</Typography>)}</Box>}</Paper>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}><Button onClick={close} disabled={uploading} sx={{ textTransform: 'none' }}>Close</Button><Button onClick={upload} variant="contained" disabled={!file || uploading || Boolean(summary?.successful)} startIcon={uploading ? <CircularProgress size={18} color="inherit" /> : <CloudUploadOutlinedIcon />} sx={{ textTransform: 'none' }}>Import CSV</Button></DialogActions>
    </Dialog>
  );
}

export default PriceUploadDialog;
