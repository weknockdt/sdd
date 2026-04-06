import { create } from 'zustand';
import { rpc, setToken, clearToken } from '../lib/rpc-client';

interface User {
  id: string;
  userName: string;
  firstName: string;
  lastName: string;
  role: string;
  groupName: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('finanzas_token'),
  isLoading: false,

  login: async (username, password) => {
    set({ isLoading: true });
    try {
      const result = await rpc<{ token: string; user: User }>('auth.login', { username, password });
      setToken(result.token);
      set({ user: result.user, isAuthenticated: true, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: () => {
    clearToken();
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    try {
      const user = await rpc<User>('auth.me');
      set({ user, isAuthenticated: true });
    } catch {
      clearToken();
      set({ user: null, isAuthenticated: false });
    }
  },
}));
