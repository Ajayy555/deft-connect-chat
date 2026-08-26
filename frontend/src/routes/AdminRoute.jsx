import { Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';

/**
 * AdminRoute — UX-only guard. The real gate is the backend middleware.
 * Redirects employees to /forbidden if they try to access admin pages.
 */
export default function AdminRoute({ children }) {
  const { user } = useAuthStore();

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'Admin') return <Navigate to="/forbidden" replace />;
  return children;
}
