import { create } from 'zustand';
import { authService } from '@/services/authService';
import { bindAuthHandlers } from '@/services/api';
import { useThemeStore } from './themeStore';

let bootstrapPromise = null;

export const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isBootstrapping: true,

  setAccessToken: (token) => set({ accessToken: token }),

  setSession: ({ user, accessToken }) => {
    set({
      user,
      accessToken,
      isAuthenticated: true,
      isBootstrapping: false,
    });
    if (user?.preferences?.theme) {
      useThemeStore.getState().setTheme(user.preferences.theme);
    }
  },

  setUser: (user) => {
    set({ user });
    if (user?.preferences?.theme) {
      useThemeStore.getState().setTheme(user.preferences.theme);
    }
  },

  clearSession: () => {
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isBootstrapping: false,
    });
  },

  bootstrap: async () => {
    // Deduplicate concurrent bootstrap calls (e.g. React.StrictMode double-mount in dev)
    // so rotating refresh tokens are never sent twice simultaneously.
    if (bootstrapPromise) {
      return bootstrapPromise;
    }
    bootstrapPromise = (async () => {
      try {
        const data = await authService.refresh();
        get().setSession(data);
      } catch {
        get().clearSession();
      } finally {
        bootstrapPromise = null;
      }
    })();
    return bootstrapPromise;
  },

  login: async (credentials) => {
    const data = await authService.login(credentials);
    get().setSession(data);
    return data.user;
  },

  register: async (payload) => {
    const data = await authService.register(payload);
    get().setSession(data);
    return data.user;
  },

  logout: async () => {
    try {
      await authService.logout();
    } finally {
      get().clearSession();
    }
  },
}));

// Bind Axios interceptor callbacks to Zustand store
bindAuthHandlers({
  getAccessToken: () => useAuthStore.getState().accessToken,
  setAccessToken: (token) => useAuthStore.getState().setAccessToken(token),
  onAuthFailure: () => useAuthStore.getState().clearSession(),
});
