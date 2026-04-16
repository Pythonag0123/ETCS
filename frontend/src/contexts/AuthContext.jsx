import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  // We should create an axios instance for api calls to include token
  const api = axios.create({
    baseURL: 'http://localhost:5002/api'
  });

  if (token) {
    api.defaults.headers.common['x-auth-token'] = token;
  } else {
    delete api.defaults.headers.common['x-auth-token'];
  }

  const loadUser = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      api.defaults.headers.common['x-auth-token'] = token;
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
      return { success: false, msg: err.response.data.msg };
    }
  };

  const login = async (formData) => {
    try {
      const res = await api.post('/auth/login', formData);
      setToken(res.data.token);
      localStorage.setItem('token', res.data.token);
      return { success: true };
    } catch (err) {
      return { success: false, msg: err.response.data.msg };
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