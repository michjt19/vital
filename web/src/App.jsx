import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';

// Dashboard stub — replaced in Task 6
const Dashboard = () => <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>Dashboard (coming in Task 6)</div>;
const Landing = () => <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>Landing (coming in Task 5)</div>;

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={
          <ProtectedRoute><Dashboard /></ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
