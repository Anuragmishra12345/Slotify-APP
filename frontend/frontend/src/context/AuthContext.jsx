import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import authApi from '../api/authApi';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/axiosClient';

const AuthContext = createContext(null);

export function getLandingPathForRole(role) {
  switch (role) {
    case 'MANAGER':
      return '/manager/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    case 'CUSTOMER':
    default:
      return '/';
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((jwtToken, userData) => {
    if (jwtToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, jwtToken);
      setToken(jwtToken);
    }
    if (userData) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
      setUser(userData);
    }
  }, []);

  // A3: Restore session on initial app load if JWT exists
  useEffect(() => {
    let mounted = true;
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!storedToken) {
      setLoading(false);
      return;
    }

    authApi
      .getMe()
      .then((res) => {
        if (!mounted) return;
        persistSession(storedToken, res.data);
      })
      .catch(() => {
        if (!mounted) return;
        clearSession();
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [clearSession, persistSession]);

  // Listen for 401 unauthorized events from axiosClient
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('slotify:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('slotify:unauthorized', handleUnauthorized);
  }, [clearSession]);

  // A2: Login
  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    const { token: jwt, user: userData } = res.data;
    persistSession(jwt, userData);
    return userData;
  };

  // A1: Register
  const register = async (payload) => {
    const res = await authApi.register(payload);
    const { token: jwt, user: userData } = res.data;
    persistSession(jwt, userData);
    return userData;
  };

  // A4: Logout
  const logout = async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await authApi.logout();
      }
    } catch {
      // Ignore network/token errors during logout; always clear client session
    } finally {
      clearSession();
    }
  };

  const updateUser = useCallback(
    (updatedFields) => {
      setUser((prev) => {
        const next = { ...(prev || {}), ...updatedFields };
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const value = {
    token,
    user,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    logout,
    updateUser,
    clearSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
