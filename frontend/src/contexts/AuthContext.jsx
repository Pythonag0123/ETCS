import React, { createContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  // Stable axios instance — created once, token injected via interceptor
  const apiRef = useRef(null);
  if (!apiRef.current) {
    apiRef.current = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5002/api' });
  }
  const api = apiRef.current;

  // Keep a ref to the current token so the interceptor always reads latest value
  const tokenRef = useRef(token);
  useEffect(() => { tokenRef.current = token; }, [token]);

  // Attach request interceptor once to inject token header dynamically
  useEffect(() => {
    const interceptorId = api.interceptors.request.use((config) => {
      if (tokenRef.current) {
        config.headers['x-auth-token'] = tokenRef.current;
      } else {
        delete config.headers['x-auth-token'];
      }
      return config;
    });
    return () => api.interceptors.request.eject(interceptorId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadUser = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth');
      setUser(res.data);
    } catch (err) {
      setToken(null);
      localStorage.removeItem('token');
      setUser(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadUser();
  }, [token]);

  const register = async (formData) => {
    try {
      const res = await api.post('/auth/register', formData);
      setToken(res.data.token);
      localStorage.setItem('token', res.data.token);
      return { success: true };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || err.message || 'Registration failed' };
    }
  };

  const login = async (formData) => {
    try {
      const res = await api.post('/auth/login', formData);
      setToken(res.data.token);
      localStorage.setItem('token', res.data.token);
      return { success: true };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || err.message || 'Login failed' };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, register, login, logout, api }}>
      {children}
    </AuthContext.Provider>
  );
};