import { Link, useLocation } from 'react-router-dom';
import Drawer from '@mui/material/Drawer';
import Toolbar from '@mui/material/Toolbar';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import DashboardIcon from '@mui/icons-material/Dashboard';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import StorefrontIcon from '@mui/icons-material/Storefront';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import AutoGraphIcon from '@mui/icons-material/AutoGraph';
import HistoryIcon from '@mui/icons-material/History';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import authService from '../../services/authService';

export const drawerWidth = 240;

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: DashboardIcon },
  { label: 'Crops', path: '/crops', icon: AgricultureIcon },
  { label: 'Price Prediction', path: '/predictions', icon: AutoGraphIcon },
  { label: 'Prediction History', path: '/predictions/history', icon: HistoryIcon },
  { label: 'Market Management', path: '/markets', icon: StorefrontIcon },
  { label: 'Market Trends', path: '/trends', icon: TrendingUpIcon },
  { label: 'Price Records', path: '/prices', icon: ReceiptLongIcon },
  { label: 'Reports', path: '/reports', icon: AssessmentOutlinedIcon },
  { label: 'Admin', path: '/admin', icon: AdminPanelSettingsIcon, adminOnly: true },
  { label: 'User Management', path: '/admin/users', icon: ManageAccountsIcon, adminOnly: true },
  { label: 'Roles & Permissions', path: '/admin/roles', icon: VpnKeyIcon, adminOnly: true },
  { label: 'ML Model Performance', path: '/admin/ml-performance', icon: ScienceOutlinedIcon, adminOnly: true },
];

function SidebarContent() {
  const location = useLocation();
  const isAdmin = authService.getSession()?.user?.role === 'admin';
  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  return (
    <>
      <Toolbar />
      <List>
        {visibleItems.map(({ label, path, icon: Icon }) => (
          <ListItem key={path} disablePadding>
            <ListItemButton component={Link} to={path} selected={location.pathname === path}>
              <ListItemIcon>
                <Icon />
              </ListItemIcon>
              <ListItemText primary={label} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </>
  );
}

function Sidebar({ mobileOpen, onClose }) {
  return (
    <>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', sm: 'none' },
          [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
        }}
      >
        <SidebarContent />
      </Drawer>
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', sm: 'block' },
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
        }}
        open
      >
        <SidebarContent />
      </Drawer>
    </>
  );
}

export default Sidebar;
