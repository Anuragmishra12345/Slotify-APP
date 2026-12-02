import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import authApi from '../api/authApi';

import {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  getApiErrorMessage,
} from '../api/axiosClient';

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

  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );

  const [user, setUser] = useState(() => {
    try {
      if (!localStorage.getItem(TOKEN_STORAGE_KEY)) {
        return null;
      }

      const saved = localStorage.getItem(USER_STORAGE_KEY);

      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  const [sessionError, setSessionError] = useState('');

  const [sessionVerified, setSessionVerified] =
    useState(false);

  const sessionVersion = useRef(0);

  // Clear existing session
  const clearSession = useCallback(() => {

    sessionVersion.current += 1;

    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);

    setToken(null);
    setUser(null);
    setLoading(false);
    setSessionError('');
    setSessionVerified(false);

  }, []);

  // Persist authenticated session
  const persistSession = useCallback((jwtToken, userData) => {

    if (!jwtToken || !userData) {
      throw new Error('Invalid authentication response');
    }

    sessionVersion.current += 1;

    localStorage.setItem(TOKEN_STORAGE_KEY, jwtToken);

    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify(userData)
    );

    setToken(jwtToken);
    setUser(userData);
    setSessionError('');
    setSessionVerified(true);
    setLoading(false);

  }, []);

  // A3: Restore and verify existing session
  const restoreSession = useCallback(async () => {

    const storedToken =
      localStorage.getItem(TOKEN_STORAGE_KEY);

    const currentVersion = ++sessionVersion.current;

    if (!storedToken) {
      clearSession();
      return;
    }

    setLoading(true);
    setSessionError('');
    setSessionVerified(false);

    const isCurrentSession = () =>
      sessionVersion.current === currentVersion &&
      localStorage.getItem(TOKEN_STORAGE_KEY) === storedToken;

    try {

      const res = await authApi.getMe();

      if (!isCurrentSession()) return;

      persistSession(storedToken, res.data);

    } catch (error) {

      if (!isCurrentSession()) return;

      const status = error?.response?.status;

      if (status === 401 || status === 403) {

        clearSession();

      } else {

        // Preserve stored credentials during temporary
        // network or backend failures.
        setSessionError(
          getApiErrorMessage(
            error,
            'Unable to verify your session. Please try again.'
          )
        );

        setSessionVerified(false);

      }

    } finally {

      if (isCurrentSession()) {
        setLoading(false);
      }

    }

  }, [clearSession, persistSession]);

  // Restore session when application starts
  useEffect(() => {

    restoreSession();

    return () => {
      sessionVersion.current += 1;
    };

  }, [restoreSession]);

  // Listen for unauthorized responses
  useEffect(() => {

    const handleUnauthorized = () => {
      clearSession();
    };

    window.addEventListener(
      'slotify:unauthorized',
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        'slotify:unauthorized',
        handleUnauthorized
      );
    };

  }, [clearSession]);

  // Synchronize authentication across browser tabs
  useEffect(() => {

    const handleStorageChange = (event) => {

      if (event.storageArea !== localStorage) return;

      if (
        event.key !== TOKEN_STORAGE_KEY &&
        event.key !== null
      ) {
        return;
      }

      const storedToken =
        localStorage.getItem(TOKEN_STORAGE_KEY);

      if (!storedToken) {

        clearSession();

      } else {

        setToken(storedToken);
        setUser(null);
        setSessionVerified(false);

        restoreSession();

      }

    };

    window.addEventListener(
      'storage',
      handleStorageChange
    );

    return () => {
      window.removeEventListener(
        'storage',
        handleStorageChange
      );
    };

  }, [clearSession, restoreSession]);

  // A2: Login
  const login = async (credentials) => {

    const currentVersion = ++sessionVersion.current;

    setSessionError('');
    setLoading(false);

    const res = await authApi.login(credentials);

    if (sessionVersion.current !== currentVersion) {
      throw new Error('Authentication request was superseded');
    }

    const {
      token: jwt,
      user: userData,
    } = res.data;

    persistSession(jwt, userData);

    return userData;

  };

  // A1: Register
  const register = async (payload) => {

    const currentVersion = ++sessionVersion.current;

    setSessionError('');
    setLoading(false);

    const res = await authApi.register(payload);

    if (sessionVersion.current !== currentVersion) {
      throw new Error('Registration request was superseded');
    }

    const {
      token: jwt,
      user: userData,
    } = res.data;

    persistSession(jwt, userData);

    return userData;

  };

  // A4: Logout
  const logout = async () => {

    const storedToken =
      localStorage.getItem(TOKEN_STORAGE_KEY);

    const currentVersion = ++sessionVersion.current;

    try {

      if (storedToken) {
        await authApi.logout();
      }

    } catch {

      // Client-side logout must still succeed
      // if the backend is unavailable.

    } finally {

      if (sessionVersion.current === currentVersion) {
        clearSession();
      }

    }

  };

  // Update locally stored user profile
  const updateUser = useCallback((updatedFields) => {

    if (!localStorage.getItem(TOKEN_STORAGE_KEY)) {
      return;
    }

    setUser((prev) => {

      if (!prev) return prev;

      const next = {
        ...prev,
        ...updatedFields,
      };

      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify(next)
      );

      return next;

    });

  }, []);

  const value = {

    token,
    user,
    loading,

    sessionError,
    sessionVerified,

    isAuthenticated: Boolean(
      token && user && sessionVerified
    ),

    login,
    register,
    logout,
    updateUser,
    clearSession,
    restoreSession,

  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {

  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error(
      'useAuth must be used within an AuthProvider'
    );
  }

  return ctx;
}