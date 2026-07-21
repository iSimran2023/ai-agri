import { createBrowserRouter } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import Dashboard from '../pages/dashboard';
import PricePrediction from '../pages/price-prediction';
import MarketTrends from '../pages/market-trends';
import CropAdvisory from '../pages/crop-advisory';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import Admin from '../pages/admin';
import NotFound from '../pages/NotFound';

const withShell = (element) => <PageShell>{element}</PageShell>;

const router = createBrowserRouter([
  { path: '/', element: withShell(<Dashboard />) },
  { path: '/predictions', element: withShell(<PricePrediction />) },
  { path: '/markets', element: withShell(<MarketTrends />) },
  { path: '/advisory', element: withShell(<CropAdvisory />) },
  { path: '/admin', element: withShell(<Admin />) },
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  { path: '*', element: <NotFound /> },
]);

export default router;
