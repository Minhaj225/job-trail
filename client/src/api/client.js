import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL ?? '/api';

// Security: the access token lives only in this module variable, never in web storage
// or a JS-readable cookie, so XSS has nothing stored to steal.
let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = null;
}

// Auth routes whose 401 means "bad credentials / no session", not "token expired".
const NO_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

const api = axios.create({ baseURL, withCredentials: true });
// No interceptors, so a failing refresh can't trigger another refresh.
const bare = axios.create({ baseURL, withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshPromise = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token. Single-flight: concurrent
 * callers share one request, because the server rotates the refresh token on every call.
 * @returns {Promise<{ accessToken: string, user: object }>}
 */
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = bare
      .post('/auth/refresh')
      .then((res) => {
        const { accessToken: token, user } = res.data.data;
        setAccessToken(token);
        return { accessToken: token, user };
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response.data, // unwrap axios, leaving the { data, meta } envelope
  async (error) => {
    const config = error.config;
    const canRefresh =
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !NO_REFRESH_PATHS.includes(config.url);
    if (!canRefresh) throw error;

    config._retry = true;
    try {
      await refreshAccessToken();
    } catch {
      clearAccessToken();
      window.dispatchEvent(new Event('auth:logout'));
      throw error;
    }
    return api(config); // retried once, now with the new token
  },
);

export default api;
