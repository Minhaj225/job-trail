import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import toast from 'react-hot-toast';
import { clearAccessToken, refreshAccessToken, setAccessToken } from '../api/client.js';
import { loginRequest, logoutAllRequest, logoutRequest, registerRequest } from '../api/auth.api.js';

const AuthContext = createContext(null);

/**
 * Holds the signed-in user and auth status ('loading' | 'authenticated' | 'guest').
 * The access token itself stays in memory inside api/client.js; on page load the httpOnly
 * refresh cookie is exchanged for a new one, which is how a refresh keeps you logged in.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const channelRef = useRef(null);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setStatus('guest');
  }, []);

  const startSession = useCallback(({ accessToken, user: nextUser }) => {
    setAccessToken(accessToken);
    setUser(nextUser);
    setStatus('authenticated');
    return nextUser;
  }, []);

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    let active = true;
    refreshAccessToken()
      .then((result) => active && startSession(result))
      .catch(() => active && clearSession());
    return () => {
      active = false;
    };
  }, [startSession, clearSession]);

  // Log out in one tab, log out in all tabs.
  useEffect(() => {
    const channel = new BroadcastChannel('jobtrail-auth');
    channel.onmessage = (event) => {
      if (event.data === 'logout') clearSession();
    };
    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [clearSession]);

  // The API client fires this when a refresh fails mid-session.
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      toast.error('Session expired. Please log in again.');
    };
    window.addEventListener('auth:logout', onExpired);
    return () => window.removeEventListener('auth:logout', onExpired);
  }, [clearSession]);

  const login = useCallback(
    async (email, password) => startSession(await loginRequest(email, password)),
    [startSession],
  );

  const register = useCallback(
    async (name, email, password) => startSession(await registerRequest(name, email, password)),
    [startSession],
  );

  // Clears local state even if the API call fails, then tells the other tabs.
  const endSession = useCallback(
    async (request) => {
      try {
        await request();
      } catch {
        // Ignored on purpose: the user is logged out locally either way.
      } finally {
        clearSession();
        channelRef.current?.postMessage('logout');
      }
    },
    [clearSession],
  );

  const logout = useCallback(() => endSession(logoutRequest), [endSession]);
  const logoutAll = useCallback(() => endSession(logoutAllRequest), [endSession]);

  const value = useMemo(
    () => ({ user, status, login, register, logout, logoutAll }),
    [user, status, login, register, logout, logoutAll],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook lives beside its provider
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
