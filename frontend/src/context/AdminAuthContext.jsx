import React, { createContext, useContext, useState, useEffect } from 'react';
import adminApi from '../utils/adminApi';

const AdminAuthContext = createContext();

export const AdminAuthProvider = ({ children }) => {
  const [adminUser, setAdminUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('adminUser')); } catch { return null; }
  });
  const [adminToken, setAdminToken] = useState(() => localStorage.getItem('adminToken'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verify = async () => {
      if (localStorage.getItem('adminToken')) {
        try {
          const res = await adminApi.get('/profile');
          if (res.data.success) {
            setAdminUser(res.data.data);
            localStorage.setItem('adminUser', JSON.stringify(res.data.data));
          }
        } catch {
          adminLogout();
        }
      }
      setLoading(false);
    };
    verify();
  }, []);

  const adminLogin = async (email, password) => {
    try {
      const res = await adminApi.post('/login', { email, password });
      if (res.data.success) {
        const { user, token } = res.data.data;
        setAdminUser(user);
        setAdminToken(token);
        localStorage.setItem('adminToken', token);
        localStorage.setItem('adminUser', JSON.stringify(user));
        return user;
      }
      throw new Error(res.data.error || 'Admin login failed');
    } catch (err) {
      // Surface the backend's structured error (message, remainingAttempts, locked).
      const data = err.response?.data || {};
      const error = new Error(data.error || err.message || 'Admin login failed');
      error.remainingAttempts = data.remainingAttempts;
      error.locked = data.locked;
      throw error;
    }
  };

  const adminLogout = () => {
    setAdminUser(null);
    setAdminToken(null);
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
  };

  return (
    <AdminAuthContext.Provider value={{ adminUser, adminToken, loading, adminLogin, adminLogout, isAdminAuthenticated: !!adminUser }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdmin = () => useContext(AdminAuthContext);
