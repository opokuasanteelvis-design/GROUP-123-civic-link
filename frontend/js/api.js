/**
 * Shared CivicLink API client and authentication/session utilities.
 * Connects directly to the existing Node.js/Express backend without fake data.
 */
(function (window) {
  const TOKEN_KEY = 'civiclink_token';
  const USER_KEY = 'civiclink_user';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(token, user, remember = true) {
    clearSession();
    const store = remember ? localStorage : sessionStorage;
    store.setItem(TOKEN_KEY, token);
    store.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }

  async function request(path, options = {}) {
    const token = getToken();
    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (res.status === 401) {
      clearSession();
      if (!options.skipAuthRedirect) {
        window.location.href = 'login.html';
      }
      throw new Error(data.error || 'Session expired. Please sign in again.');
    }

    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }

    return data;
  }

  async function requireAuth(requiredRole = null) {
    const token = getToken();
    if (!token) {
      window.location.href = 'login.html';
      return null;
    }
    try {
      const { user } = await request('/api/auth/me');
      const store = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
      store.setItem(USER_KEY, JSON.stringify(user));

      if (requiredRole && user.role !== requiredRole) {
        return { unauthorized: true, user };
      }
      return { user };
    } catch {
      return null;
    }
  }

  function formatDate(value) {
    if (!value) return '—';
    const d = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function statusBadgeClass(status) {
    return `badge badge-${String(status || '').toLowerCase().replace(/\s+/g, '-')}`;
  }

  window.CivicLinkApi = {
    getToken,
    getStoredUser,
    saveSession,
    clearSession,
    request,
    requireAuth,
    formatDate,
    statusBadgeClass,
  };
})(window);
