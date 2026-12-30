import { useEffect, useLayoutEffect, useState } from 'react';
import { themes, type Theme } from '../lib/types';

const key = 'rawtalk-theme';
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const stored = localStorage.getItem(key);
      return themes.find((t) => t === stored) ?? 'obsidian';
    } catch {
      return 'obsidian';
    }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(key, theme);
    } catch {
      /* Storage can be unavailable. Keep the in-memory preference. */
    }
  }, [theme]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key !== key) return;
      const value = themes.find((t) => t === event.newValue);
      if (value) setTheme(value);
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  return { theme, setTheme };
}
