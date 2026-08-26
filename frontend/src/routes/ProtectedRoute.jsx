import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { refresh } from '../api/auth.api';

/**
 * ProtectedRoute — redirects to /login if not authenticated.
 * On mount, attempts a silent token refresh to restore session.
 */
export default function ProtectedRoute({ children }) {
  const { user, isLoading, setAuth, logout, setLoading } = useAuthStore();

  useEffect(() => {
    if (!user) {
      setLoading(true);
      refresh()
        .then((res) => {
          // Access token refreshed — but we still need user data
          // Handled by App-level bootstrap
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-surface-900">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin-slow" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return children;
}
