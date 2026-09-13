import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import GrassOutlinedIcon from "@mui/icons-material/GrassOutlined";
import { BarChart } from "@mui/x-charts/BarChart";
import EmptyState from "../common/EmptyState";
import LoadingState from "../common/LoadingState";

// One bar per crop: the MAE of that crop's currently-selected production
// model, in the chosen market. Crops with no selection yet are omitted
// rather than shown as a fabricated zero.
function ErrorByCropChart({ rows, loading = false, height = 320 }) {
  if (loading) return <LoadingState label="Loading error metrics by crop" />;
  if (!rows.length)
    return (
      <EmptyState
        icon={GrassOutlinedIcon}
        title="No cross-crop error data available"
        description="No crop in this market has a selected production model yet."
      />
    );

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <BarChart
        height={height}
        margin={{ left: 62, right: 20, top: 16, bottom: 48 }}
        xAxis={[{ scaleType: "band", data: rows.map((r) => r.cropLabel) }]}
        series={[{ data: rows.map((r) => r.mae), label: "MAE (selected model)", color: "#2e7d32" }]}
        slotProps={{ legend: { direction: "row", position: { vertical: "bottom", horizontal: "middle" } } }}
      />
      <Typography variant="caption" color="text.secondary">
        Each bar is the MAE of the model currently selected for that crop — different crops may use different algorithms.
      </Typography>
    </Box>
  );
}

export default ErrorByCropChart;
