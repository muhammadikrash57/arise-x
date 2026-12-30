/**
 * API client for Arise X Backend (Auth + Cloud Sync)
 */
import type { AppData } from '../types/models';

const TOKEN_KEY = 'arisex:auth_token';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  xp: number;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {}
}

async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let errMessage = `Request failed: ${res.status}`;
    try {
      const body = await res.json();
      if (body.error) errMessage = body.error;
    } catch {}
    throw new Error(errMessage);
  }
  return res.json();
}

export const api = {
  async register(name: string, email: string, password: string, initialData?: AppData) {
    const res = await fetchWithAuth('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, initialData }),
    });
    setStoredToken(res.token);
    return res as { token: string; user: AuthUser };
  },

  async login(email: string, password: string) {
    const res = await fetchWithAuth('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    return res as { token: string; user: AuthUser };
  },

  async getMe(): Promise<{ user: AuthUser } | null> {
    const token = getStoredToken();
    if (!token) return null;
    try {
      return await fetchWithAuth('/api/auth/me');
    } catch {
      setStoredToken(null);
      return null;
    }
  },

  async pullData(): Promise<{ hasData: boolean; data: AppData | null }> {
    return await fetchWithAuth('/api/sync');
  },

  async pushData(data: AppData): Promise<{ success: boolean; updatedAt: string }> {
    return await fetchWithAuth('/api/sync', {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
  },

  logout() {
    setStoredToken(null);
  },
};
