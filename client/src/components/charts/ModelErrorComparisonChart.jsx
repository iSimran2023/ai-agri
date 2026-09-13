import Box from "@mui/material/Box";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import { BarChart } from "@mui/x-charts/BarChart";
import EmptyState from "../common/EmptyState";
import LoadingState from "../common/LoadingState";

// One bar pair (MAE, RMSE) per model that has actually been evaluated for
// this crop/market — never a placeholder bar for a model with no data.
function ModelErrorComparisonChart({ models, loading = false, height = 320 }) {
  if (loading) return <LoadingState label="Loading model error comparison" />;
  if (!models.length)
    return (
      <EmptyState
        icon={BarChartOutlinedIcon}
        title="No evaluated models to compare"
        description="Train and evaluate at least one model for this crop/market to see error comparisons."
      />
    );

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <BarChart
        height={height}
        margin={{ left: 62, right: 20, top: 16, bottom: 48 }}
        xAxis={[{ scaleType: "band", data: models.map((m) => m.model_name.toUpperCase()) }]}
        series={[
          { data: models.map((m) => m.mae), label: "MAE", color: "#2e7d32" },
          { data: models.map((m) => m.rmse), label: "RMSE", color: "#c62828" },
        ]}
        slotProps={{ legend: { direction: "row", position: { vertical: "bottom", horizontal: "middle" } } }}
      />
    </Box>
  );
}

export default ModelErrorComparisonChart;
