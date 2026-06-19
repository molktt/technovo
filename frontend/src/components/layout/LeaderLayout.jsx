import {
  AppBar, Avatar, Badge, Box, Divider, Drawer, IconButton,
  InputBase, List, ListItemButton, ListItemIcon, ListItemText,
  Stack, SvgIcon, Toolbar, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsIcon from '@mui/icons-material/Notifications';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LogoutIcon from '@mui/icons-material/Logout';
import BarChartIcon from '@mui/icons-material/BarChart';
import DescriptionIcon from '@mui/icons-material/Description';
import StoreIcon from '@mui/icons-material/Store';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import CalculateIcon from '@mui/icons-material/Calculate';
import InventoryIcon from '@mui/icons-material/Inventory';
import CategoryIcon from '@mui/icons-material/Category';
import SettingsIcon from '@mui/icons-material/Settings';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import PeopleIcon from '@mui/icons-material/People';
import WebIcon from '@mui/icons-material/Web';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import HistoryIcon from '@mui/icons-material/History';

import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const DRAWER_WIDTH = 260;

const SECTION_MENU_UTAMA = [
  { label: 'Dashboard', path: '/leader/dashboard', Icon: BarChartIcon },
  { label: 'Laporan Live', path: '/leader/laporan-live', Icon: DescriptionIcon },
  { label: 'Laporan Marketplace', path: '/leader/laporan-marketplace', Icon: StoreIcon },
  { label: 'Laporan Retur', path: '/leader/laporan-retur', Icon: AssignmentReturnIcon },
  { label: 'Perhitungan Bonus', path: '/leader/perhitungan-bonus', Icon: CalculateIcon },
];

const SECTION_MASTER_DATA = [
  { label: 'Produk', path: '/leader/master-data/produk', Icon: InventoryIcon },
  { label: 'Kategori Produk', path: '/leader/master-data/kategori', Icon: CategoryIcon },
  { label: 'Kondisi Produk', path: '/leader/master-data/kondisi', Icon: SettingsIcon },
  { label: 'Bonus Host', path: '/leader/master-data/bonus-host', Icon: MonetizationOnIcon },
  { label: 'Pelanggan', path: '/leader/master-data/pelanggan', Icon: PeopleIcon },
  { label: 'Platform Marketplace', path: '/leader/master-data/marketplace', Icon: WebIcon },
  { label: 'Stok Produk', path: '/leader/stok', Icon: WarehouseIcon },
  { label: 'Users', path: '/leader/users', Icon: ManageAccountsIcon },
  { label: 'Log Aktivitas', path: '/leader/activity-logs', Icon: HistoryIcon },
];

const MenuSection = ({ title, items }) => (
  <>
    <Typography
      variant="caption"
      sx={{
        px: 2,
        py: 1,
        display: 'block',
        color: 'text.secondary',
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        fontSize: 10,
      }}
    >
      {title}
    </Typography>
    <List dense sx={{ px: 1 }}>
      {items.map(({ label, path, Icon }) => (
        <ListItemButton
          key={path}
          component={NavLink}
          to={path}
          sx={{
            borderRadius: 2,
            mb: 0.25,
            py: 0.75,
            '&.active': {
              bgcolor: 'primary.main',
              color: '#fff',
              '& .MuiListItemIcon-root': { color: '#fff' },
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}>
            <Icon sx={{ fontSize: 18 }} />
          </ListItemIcon>
          <ListItemText
            primary={label}
            primaryTypographyProps={{ fontSize: 13, fontWeight: 500 }}
          />
        </ListItemButton>
      ))}
    </List>
  </>
);

const SidebarContent = ({ onNavigate = () => {} }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Logo */}
      <Toolbar sx={{ px: 2, gap: 1 }}>
        <Avatar
          sx={{
            bgcolor: 'primary.main',
            width: 36,
            height: 36,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          LS
        </Avatar>
        <Box>
          <Typography variant="subtitle1" fontWeight={800} lineHeight={1.1}>
            LiveShop
          </Typography>
          <Typography variant="caption" color="text.secondary">
            TechnoVo
          </Typography>
        </Box>
      </Toolbar>
      <Divider />

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1 }}>
        <MenuSection title="MENU UTAMA" items={SECTION_MENU_UTAMA} />
        <Divider sx={{ my: 1 }} />
        <MenuSection title="MASTER DATA" items={SECTION_MASTER_DATA} />
      </Box>

      {/* User + logout */}
      <Divider />
      <Box sx={{ p: 2 }}>
        <Stack direction="row" alignItems="center" spacing={1} mb={1}>
          <Avatar sx={{ width: 32, height: 32, fontSize: 13, bgcolor: 'primary.main' }}>
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.name || 'User'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Leader
            </Typography>
          </Box>
        </Stack>
        <ListItemButton
          onClick={handleLogout}
          sx={{ borderRadius: 2, py: 0.75 }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Logout" primaryTypographyProps={{ fontSize: 13 }} />
        </ListItemButton>
      </Box>
    </Box>
  );
};

/* ─── Top Header Bar ─────────────────────────────────────────────────────── */

const TopHeader = ({ onMenuClick }) => {
  const { user } = useAuth();
  const [mode, setMode] = useState('light');

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.primary',
        zIndex: (t) => t.zIndex.drawer + 1,
      }}
    >
      <Toolbar sx={{ gap: 2 }}>
        <IconButton onClick={onMenuClick} sx={{ display: { md: 'none' } }}>
          <MenuIcon />
        </IconButton>

        {/* Greeting */}
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <Typography variant="body2" color="text.secondary" fontWeight={500} lineHeight={1}>
            Dashboard
          </Typography>
          <Typography variant="body2" fontWeight={700} lineHeight={1.3}>
            Selamat datang, {user?.name?.split(' ')[0] || 'User'} 👋
          </Typography>
        </Box>

        <Box sx={{ flex: 1 }} />

        {/* Search */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            bgcolor: 'background.default',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            px: 1.5,
            py: 0.5,
            minWidth: 200,
          }}
        >
          <SearchIcon sx={{ fontSize: 18, color: 'text.secondary', mr: 1 }} />
          <InputBase
            placeholder="Search..."
            sx={{ fontSize: 13, flex: 1 }}
            inputProps={{ 'aria-label': 'search' }}
          />
        </Box>

        {/* Theme toggle */}
        <IconButton
          onClick={() => setMode((m) => (m === 'light' ? 'dark' : 'light'))}
          size="small"
        >
          {mode === 'light' ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />}
        </IconButton>

        {/* Notification bell */}
        <IconButton size="small">
          <Badge badgeContent={3} color="error" sx={{ '& .MuiBadge-badge': { fontSize: 10 } }}>
            <NotificationsIcon fontSize="small" />
          </Badge>
        </IconButton>

        {/* User avatar */}
        <Avatar
          sx={{
            width: 34,
            height: 34,
            fontSize: 13,
            bgcolor: 'primary.main',
            cursor: 'pointer',
          }}
        >
          {user?.name?.[0]?.toUpperCase() || 'U'}
        </Avatar>
      </Toolbar>
    </AppBar>
  );
};

/* ─── Main Layout ─────────────────────────────────────────────────────────── */

const LeaderLayout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Desktop sidebar */}
      {!isMobile && (
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              borderRight: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          <SidebarContent />
        </Drawer>
      )}

      {/* Mobile sidebar */}
      {isMobile && (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
        >
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      {/* Main column */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopHeader onMenuClick={() => setMobileOpen(true)} />
        <Box
          component="main"
          sx={{
            flex: 1,
            p: { xs: 2, md: 3 },
            overflow: 'auto',
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

export default LeaderLayout;
