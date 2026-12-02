import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useAuthStore }  from '@/store/auth.store';
import LoginPage         from '@/pages/LoginPage';
import RegisterPage      from '@/pages/RegisterPage';
import DashboardPage     from '@/pages/DashboardPage';
import CampaignPage      from '@/pages/CampaignPage';
import TablePage         from '@/pages/TablePage';

const ProtectedRoute = ({ children }) => {
  const token = useAuthStore((s) => s.accessToken);
  const authReady = useAuthStore((s) => s.authReady);

  if (!authReady) return null;
  if (!token) return <Navigate to="/login" replace />;

  return children;
};

const PublicRoute = ({ children }) => {
  const token = useAuthStore((s) => s.accessToken);
  const authReady = useAuthStore((s) => s.authReady);

  if (!authReady) return null;
  if (token) return <Navigate to="/dashboard" replace />;
  return children;
};

export const router = createBrowserRouter([
  { path: '/',          element: <Navigate to="/dashboard" replace /> },
  { path: '/login',     element: <PublicRoute><LoginPage /></PublicRoute> },
  { path: '/register',  element: <PublicRoute><RegisterPage /></PublicRoute> },
  { path: '/dashboard', element: <ProtectedRoute><DashboardPage /></ProtectedRoute> },
  { path: '/campaign/:campaignId',       element: <ProtectedRoute><CampaignPage /></ProtectedRoute> },
  { path: '/campaign/:campaignId/table', element: <ProtectedRoute><TablePage /></ProtectedRoute> },
  { path: '*',          element: <Navigate to="/dashboard" replace /> },
]);
