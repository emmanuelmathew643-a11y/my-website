import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { getStoredToken, getStoredUser, saveSession, saveStoredUser, clearSession } from '../utils/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const storedToken = getStoredToken();
      if (storedToken) {
        try {
          const res = await api.get('/auth/profile');
          if (res.data.success) {
            setUser(res.data.data);
            saveStoredUser(res.data.data);
          }
        } catch (err) {
          console.error('Session expired or error fetching profile:', err);
          logout();
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const login = async (email, password, remember = true) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.success) {
        const { user, token } = res.data.data;
        setUser(user);
        setToken(token);
        saveSession({ token, user, remember });
        return user;
      }
      throw new Error(res.data.error || 'Login failed');
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message || 'Login failed');
    }
  };

  const register = async (userData) => {
    try {
      const res = await api.post('/auth/register', userData);
      if (res.data.success) {
        const { user, token } = res.data.data;
        setUser(user);
        setToken(token);
        saveSession({ token, user, remember: true });
        return user;
      }
      throw new Error(res.data.error || 'Registration failed');
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message || 'Registration failed');
    }
  };

  const loginWithGoogle = async (googleData) => {
    try {
      // Carry a referral code captured from a shared invite link, if present
      const pendingRef = localStorage.getItem('pending_referral');
      const payload = pendingRef ? { ...googleData, referral_code: pendingRef } : googleData;
      const res = await api.post('/auth/google', payload);
      if (res.data.success) {
        localStorage.removeItem('pending_referral');
        const { user, token } = res.data.data;
        setUser(user);
        setToken(token);
        saveSession({ token, user, remember: true });
        return user;
      }
      throw new Error(res.data.error || 'Google login failed');
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message || 'Google login failed');
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    clearSession();
  };

  const updateUser = async (updatedFields) => {
    const res = await api.put('/auth/profile', updatedFields);
    if (res.data.success) {
      setUser(res.data.data);
      saveStoredUser(res.data.data);
      return res.data.data;
    }
    throw new Error(res.data.error || 'Failed to update profile');
  };

  // Submit a verification request for admin review (no instant self-verification)
  const requestVerification = async ({ type, details, documents }) => {
    try {
      const res = await api.post('/verification/request', { type, details, documents });
      const data = res.data;
      if (data.success) return data.data;
      throw new Error(data.error || 'Failed to submit verification request');
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message || 'Failed to submit verification request');
    }
  };

  // Re-read the user's profile so a newly approved badge shows up
  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/profile');
      if (res.data.success) {
        setUser(res.data.data);
        saveStoredUser(res.data.data);
        return res.data.data;
      }
    } catch {
      /* non-critical */
    }
    return null;
  }, []);

  const upgradeToPremium = async (paymentDetails = {}) => {
    const res = await api.put('/auth/upgrade', { plan: 'premium', ...paymentDetails });
    if (res.data.success) {
      setUser(res.data.data);
      saveStoredUser(res.data.data);
      return res.data.data;
    }
    throw new Error(res.data.error || 'Failed to upgrade');
  };

  const downgradeToFree = async () => {
    const res = await api.put('/auth/cancel-subscription');
    if (res.data.success) {
      setUser(res.data.data);
      saveStoredUser(res.data.data);
      return res.data.data;
    }
    throw new Error(res.data.error || 'Failed to downgrade');
  };

  // Used by payment components after a successful payment to refresh user state
  const setPremiumUser = (userData) => {
    setUser(userData);
    saveStoredUser(userData);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, loginWithGoogle, logout, updateUser, requestVerification, refreshUser, upgradeToPremium, downgradeToFree, setPremiumUser, isAuthenticated: !!user, isPremium: user?.subscription?.plan === 'premium' }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
