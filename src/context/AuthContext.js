import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthToken, setUnauthorizedHandler } from '../api/client';
import { authApi } from '../api/services';

const AuthContext = createContext(null);
export const AUTH_STORAGE_KEY = '@restaurant/auth';

// A2: the token and user are kept here AND in AsyncStorage, so the user
// stays logged in after closing the app. Logout clears both.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);

  const logout = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    try {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (error) {
      console.warn('Could not clear saved login', error);
    }
  }, []);

  const login = useCallback(async (newToken, newUser) => {
    setAuthToken(newToken);
    setToken(newToken);
    setUser(newUser);
    try {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: newToken, user: newUser }));
    } catch (error) {
      console.warn('Could not save login', error);
    }
  }, []);

  // On app start: restore the saved login, then check with the server that the token still works.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        setAuthToken(saved.token);
        if (!cancelled) {
          setToken(saved.token);
          setUser(saved.user);
        }
        try {
          const { user: fresh } = await authApi.me(saved.token);
          if (!cancelled) setUser(fresh);
        } catch (error) {
          // 401 = expired token -> log out. Server offline (status 0) -> keep the saved user.
          if (error.status === 401 && !cancelled) await logout();
        }
      } catch (error) {
        console.warn('Could not restore login', error);
      } finally {
        if (!cancelled) setIsRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  // If any request comes back 401 (token expired), log out.
  useEffect(() => {
    setUnauthorizedHandler(() => logout());
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(
    () => ({ user, token, isRestoring, login, logout }),
    [user, token, isRestoring, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>. Wrap your app with AuthProvider in App.js.');
  }
  return context;
}

export default AuthContext;
