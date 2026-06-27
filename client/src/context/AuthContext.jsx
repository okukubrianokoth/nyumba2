import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(() => {
    try { return JSON.parse(localStorage.getItem('nyumba_user') || 'null'); } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  // On mount — re-hydrate from server
  useEffect(() => {
    const token = localStorage.getItem('nyumba_token');
    if (token) {
      authAPI.me()
        .then(({ data }) => {
          setUser(data.data.user);
          localStorage.setItem('nyumba_user', JSON.stringify(data.data.user));
        })
        .catch(() => {
          clearSession();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const setSession = useCallback((tokens, userData) => {
    localStorage.setItem('nyumba_token',   tokens.accessToken);
    localStorage.setItem('nyumba_refresh', tokens.refreshToken);
    localStorage.setItem('nyumba_user',    JSON.stringify(userData));
    setUser(userData);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('nyumba_token');
    localStorage.removeItem('nyumba_refresh');
    localStorage.removeItem('nyumba_user');
    setUser(null);
  }, []);

  const login = useCallback(async (phone, password) => {
    const { data } = await authAPI.login({ phone, password });
    setSession(data.data.tokens, data.data.user);
    return data.data.user;
  }, [setSession]);

  const googleLogin = useCallback(async (idToken, role = 'tenant') => {
    const { data } = await authAPI.googleLogin({ id_token: idToken, role });
    setSession(data.data.tokens, data.data.user);
    return data.data.user;
  }, [setSession]);

  const register = useCallback(async (payload) => {
    const { data } = await authAPI.register(payload);
    setSession(data.data.tokens, data.data.user);
    return data.data.user;
  }, [setSession]);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('nyumba_refresh');
    try { await authAPI.logout({ refreshToken }); } catch (_) {}
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const { data } = await authAPI.me();
    const u = data.data.user;
    setUser(u);
    localStorage.setItem('nyumba_user', JSON.stringify(u));
    return u;
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isLoggedIn: !!user,
      isLandlord: user?.role === 'landlord',
      isAdmin:    user?.role === 'admin',
      isTenant:   user?.role === 'tenant',
      login,
      googleLogin,
      register,
      logout,
      setSession,
      clearSession,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
