import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <span className="wordmark">VITAL</span>
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;

  return children;
}
