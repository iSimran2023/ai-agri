import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import { LineChart } from "@mui/x-charts/LineChart";
import EmptyState from "../common/EmptyState";
import LoadingState from "../common/LoadingState";

// The same real holdout points as ActualVsPredictedChart, drawn as a time
// series instead of a scatter — useful for spotting whether a model lags
// turning points rather than just how far off it is on average.
function ForecastVsActualChart({ points, modelLabel, loading = false, height = 320 }) {
  if (loading) return <LoadingState label="Loading forecast vs actual" />;
  if (!points.length)
    return (
      <EmptyState
        icon={ShowChartOutlinedIcon}
        title="No forecast history available"
        description="This crop/market/model combination has not been evaluated yet."
      />
    );

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <LineChart
        height={height}
        margin={{ left: 62, right: 20, top: 16, bottom: 48 }}
        xAxis={[{ data: points.map((p) => p.date), scaleType: "point", tickLabelStyle: { fontSize: 11, angle: -35, textAnchor: "end" } }]}
        yAxis={[{ valueFormatter: (value) => `Rs. ${Number(value).toFixed(0)}` }]}
        series={[
          { data: points.map((p) => p.actual), label: "Actual", color: "#173f35", curve: "linear", showMark: true },
          { data: points.map((p) => p.predicted), label: modelLabel ? `Predicted (${modelLabel})` : "Predicted", color: "#f9a825", curve: "linear", showMark: true },
        ]}
        slotProps={{ legend: { direction: "row", position: { vertical: "bottom", horizontal: "middle" } } }}
      />
      <Typography variant="caption" color="text.secondary">
        Both lines cover the held-out evaluation window only — dates the model never saw during training.
      </Typography>
    </Box>
  );
}

export default ForecastVsActualChart;
