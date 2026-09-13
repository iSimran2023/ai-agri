import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import { ScatterChart } from "@mui/x-charts/ScatterChart";
import EmptyState from "../common/EmptyState";
import LoadingState from "../common/LoadingState";

const COLORS = ["#2e7d32", "#f9a825", "#6a1b9a"];

// One point per real holdout day: (actual price, predicted price). A model
// with no forecast error would put every point on the y = x diagonal — the
// further a point strays from that line, the larger that day's error.
function ActualVsPredictedChart({ series, loading = false, height = 320 }) {
  if (loading) return <LoadingState label="Loading actual vs predicted" />;
  const nonEmpty = series.filter((s) => s.points.length);
  if (!nonEmpty.length)
    return (
      <EmptyState
        icon={ScienceOutlinedIcon}
        title="No evaluation points available"
        description="This crop/market/model combination has not been evaluated yet."
      />
    );

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <ScatterChart
        height={height}
        margin={{ left: 62, right: 20, top: 16, bottom: 48 }}
        series={nonEmpty.map((s, i) => ({
          label: s.label,
          color: COLORS[i % COLORS.length],
          data: s.points.map((p, idx) => ({ x: p.actual, y: p.predicted, id: `${s.label}-${idx}` })),
        }))}
        xAxis={[{ label: "Actual price", min: 0 }]}
        yAxis={[{ label: "Predicted price" }]}
        slotProps={{ legend: { direction: "row", position: { vertical: "bottom", horizontal: "middle" } } }}
      />
      <Typography variant="caption" color="text.secondary">
        Points closer to the diagonal (actual = predicted) indicate more accurate forecasts.
      </Typography>
    </Box>
  );
}

export default ActualVsPredictedChart;
