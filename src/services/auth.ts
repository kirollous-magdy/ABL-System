import {
  ApiError,
  apiRequest,
  clearCsrfToken,
  type MemberData,
} from './api';

const LEGACY_ACCOUNT_CACHE_KEYS = [
  'adzona_session',
  'adzona_cache__clients',
  'adzona_cache__members',
  'adzona_restore_safety_backup',
  'adzona_delete_all_safety_backup',
];

const PRESERVED_PREFERENCE_KEYS = new Set(['adzona_language', 'app-theme']);

export type AuthUser = MemberData;

function readUser(payload: AuthUser | { user: AuthUser }): AuthUser {
  const user = 'user' in payload ? payload.user : payload;
  const { password: _password, ...safeUser } = user as AuthUser & { password?: unknown };
  return {
    ...safeUser,
    id: safeUser.role === 'CLIENT' ? safeUser.id : Number(safeUser.id),
    teamId: safeUser.teamId === 'ceo' ? 'gm' : safeUser.teamId,
  };
}

export function clearLegacyAuthData() {
  LEGACY_ACCOUNT_CACHE_KEYS.forEach(key => localStorage.removeItem(key));
}

export function clearAccountScopedBrowserCaches() {
  // The offline mutation queue is in IndexedDB and intentionally survives cache clearing.
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key && !PRESERVED_PREFERENCE_KEYS.has(key)) localStorage.removeItem(key);
  }
  sessionStorage.clear();
}

export const authService = {
  async getCurrentUser(): Promise<AuthUser | null> {
    try {
      const payload = await apiRequest<AuthUser | { user: AuthUser }>('/auth/me');
      return readUser(payload);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },

  async login(email: string, password: string): Promise<AuthUser> {
    const payload = await apiRequest<AuthUser | { user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    clearCsrfToken();
    return readUser(payload);
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' });
    } finally {
      clearCsrfToken();
    }
  },
};
