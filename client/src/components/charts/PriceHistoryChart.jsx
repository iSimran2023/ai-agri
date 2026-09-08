import Box from "@mui/material/Box";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import { LineChart } from "@mui/x-charts/LineChart";
import EmptyState from "../common/EmptyState";
import LoadingState from "../common/LoadingState";

function PriceHistoryChart({
  prices,
  loading = false,
  title = "Historical price",
  height = 310,
}) {
  if (loading) return <LoadingState label="Loading price history" />;
  if (!prices.length)
    return (
      <EmptyState
        icon={InsightsOutlinedIcon}
        title="No price history available"
        description="Price records will appear here once market data is added for this crop."
      />
    );

  const points = prices
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <LineChart
        height={height}
        margin={{ left: 62, right: 20, top: 16, bottom: 48 }}
        xAxis={[
          {
            data: points.map((point) => point.date),
            scaleType: "point",
            tickLabelStyle: { fontSize: 11, angle: -35, textAnchor: "end" },
          },
        ]}
        yAxis={[
          { valueFormatter: (value) => `Rs. ${Number(value).toFixed(0)}` },
        ]}
        series={[
          {
            data: points.map((point) => point.value),
            label: title,
            color: "#2e7d32",
            curve: "linear",
            showMark: true,
          },
        ]}
        slotProps={{
          legend: {
            direction: "row",
            position: { vertical: "bottom", horizontal: "middle" },
          },
        }}
      />
    </Box>
  );
}

export default PriceHistoryChart;
