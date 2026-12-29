import { create } from 'zustand';

const STORAGE_KEY = 'chronova-theme';

function applyThemeClass(theme) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const shouldUseDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', shouldUseDark);
}

function getInitialTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export const useThemeStore = create((set, get) => ({
  theme: getInitialTheme(),
  initTheme: () => {
    const current = get().theme;
    applyThemeClass(current);
  },
  setTheme: (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    applyThemeClass(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const isDark = document.documentElement.classList.contains('dark');
    const next = isDark ? 'light' : 'dark';
    get().setTheme(next);
    return next;
  },
}));
