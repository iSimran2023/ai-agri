import { createBrowserRouter } from "react-router-dom";
import PageShell from "../components/layout/PageShell";
import Dashboard from "../pages/dashboard";
import PricePrediction from "../pages/price-prediction";
import PredictionHistory from "../pages/prediction-history";
import MarketTrends from "../pages/market-trends";
import Trends from "../pages/trends";
import CropAdvisory from "../pages/crop-advisory";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import Admin from "../pages/admin";
import AdminUsers from "../pages/admin/users";
import AdminRoles from "../pages/admin/roles";
import Crops from "../pages/crops";
import CropDetails from "../pages/crops/details";
import Prices from "../pages/prices";
import Reports from "../pages/reports";
import NotFound from "../pages/NotFound";

const withShell = (element) => <PageShell>{element}</PageShell>;

const router = createBrowserRouter([
  { path: "/", element: withShell(<Dashboard />) },
  { path: "/dashboard", element: withShell(<Dashboard />) },
  { path: "/crops", element: withShell(<Crops />) },
  { path: "/crops/:id", element: withShell(<CropDetails />) },
  { path: "/prices", element: withShell(<Prices />) },
  { path: "/reports", element: withShell(<Reports />) },
  { path: "/predictions", element: withShell(<PricePrediction />) },
  { path: "/predictions/history", element: withShell(<PredictionHistory />) },
  { path: "/markets", element: withShell(<MarketTrends />) },
  { path: "/trends", element: withShell(<Trends />) },
  { path: "/advisory", element: withShell(<CropAdvisory />) },
  { path: "/admin", element: withShell(<Admin />) },
  { path: "/admin/users", element: withShell(<AdminUsers />) },
  { path: "/admin/roles", element: withShell(<AdminRoles />) },
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },
  { path: "*", element: <NotFound /> },
]);

export default router;
