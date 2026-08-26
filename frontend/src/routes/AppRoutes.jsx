import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useSocket from '../hooks/useSocket';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import LoginPage from '../pages/LoginPage';
import AdminDashboard from '../pages/AdminDashboard';
import EmployeeDashboard from '../pages/EmployeeDashboard';
import ForbiddenPage from '../pages/ForbiddenPage';
import { getMe } from '../api/user.api';
import { refresh } from '../api/auth.api';

/**
 * AppRoutes — top-level route definitions + session bootstrap.
 */
export default function AppRoutes() {
  const { user, setAuth, logout, setLoading, accessToken } = useAuthStore();

  // Socket is initialized when user + accessToken are present
  useSocket();

  // Bootstrap: on first load try to silently refresh the session
  useEffect(() => {
    const bootstrap = async () => {
      if (user) return; // Already authenticated
      try {
        setLoading(true);
        const refreshRes = await refresh();
        const newToken = refreshRes.data.data.accessToken;
        const meRes = await getMe();
        setAuth(meRes.data.data, newToken);
      } catch {
        logout();
      }
    };
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forbidden" element={<ForbiddenPage />} />

      {/* Redirect /admin to unified workspace */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <Navigate to="/chat" replace />
          </ProtectedRoute>
        }
      />

      {/* Employee (and Admin) chat dashboard */}
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <EmployeeDashboard />
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route
        path="/"
        element={
          user
            ? <Navigate to="/chat" replace />
            : <Navigate to="/login" replace />
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
