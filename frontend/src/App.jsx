import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthContext, AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Tracker from './pages/Tracker';
import Calibration from './pages/Calibration';
import Settings from './pages/Settings';

const PrivateRoute = ({ children }) => {
  const { token, loading } = useContext(AuthContext);

  if (loading) return <div>Loading...</div>;
  
  return token ? children : <Navigate to="/login" />;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/tracker" element={<PrivateRoute><Tracker /></PrivateRoute>} />
      <Route path="/calibration" element={<PrivateRoute><Calibration /></PrivateRoute>} />
      <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <Router>
          <div className="w-full min-h-screen">
            <AppRoutes />
          </div>
        </Router>
      </SettingsProvider>
    </AuthProvider>
  );
}

export default App;