/**
 * RawTalk - useTheme Hook
 * Manages theme state with localStorage persistence
 */

import { useState, useEffect, useCallback } from 'react';
import type { Theme } from '../lib/types';

const THEME_KEY = 'rawtalk-theme';
const DEFAULT_THEME: Theme = 'obsidian';

export function useTheme() {
    const [theme, setThemeState] = useState<Theme>(() => {
        // Check localStorage on initial load
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem(THEME_KEY) as Theme | null;
            if (stored && ['obsidian', 'phosphor', 'snowfall'].includes(stored)) {
                return stored;
            }
        }
        return DEFAULT_THEME;
    });

    // Apply theme to document
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(THEME_KEY, theme);
    }, [theme]);

    const setTheme = useCallback((newTheme: Theme) => {
        setThemeState(newTheme);
    }, []);

    const cycleTheme = useCallback(() => {
        setThemeState((current) => {
            const themes: Theme[] = ['obsidian', 'phosphor', 'snowfall'];
            const currentIndex = themes.indexOf(current);
            const nextIndex = (currentIndex + 1) % themes.length;
            return themes[nextIndex];
        });
    }, []);

    return {
        theme,
        setTheme,
        cycleTheme,
        isDark: theme !== 'snowfall',
    };
}
