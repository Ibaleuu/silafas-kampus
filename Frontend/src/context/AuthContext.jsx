import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { analytics } from '../services/analytics';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedToken = localStorage.getItem('silafas_token');
    if (savedToken?.startsWith('mock-token-')) {
      localStorage.removeItem('silafas_token');
      localStorage.removeItem('silafas_user');
      localStorage.removeItem('silafas_mock_reports');
      return null;
    }
    const saved = localStorage.getItem('silafas_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => {
    const savedToken = localStorage.getItem('silafas_token');
    return savedToken && !savedToken.startsWith('mock-token-') ? savedToken : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial validation
    const savedToken = localStorage.getItem('silafas_token');
    const savedUser = localStorage.getItem('silafas_user');
    if (savedToken && savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setToken(savedToken);
        analytics.identifyRole(parsed?.role);
      } catch {
        localStorage.removeItem('silafas_token');
        localStorage.removeItem('silafas_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (identifier, password) => {
    const res = await api.login({ identifier, email: identifier, password });
    const authToken = res.token;
    const userData = res.user;

    localStorage.setItem('silafas_token', authToken);
    localStorage.setItem('silafas_user', JSON.stringify(userData));

    setToken(authToken);
    setUser(userData);

    analytics.identifyRole(userData?.role);
    analytics.capture('login_succeeded', {
      role: userData?.role || 'unknown',
    });

    return userData;
  };

  const updateUser = (nextUser) => {
    localStorage.setItem('silafas_user', JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const logout = () => {
    analytics.capture('logout_clicked', {
      role: user?.role || 'unknown',
    });
    analytics.reset();
    localStorage.removeItem('silafas_token');
    localStorage.removeItem('silafas_user');
    setToken(null);
    setUser(null);
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    isAdmin: user?.role === 'admin',
    isMahasiswa: user?.role === 'mahasiswa',
    login,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
