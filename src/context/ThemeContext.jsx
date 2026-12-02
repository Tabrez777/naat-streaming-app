import { useEffect, useState } from 'react';
import { ThemeContext } from './useTheme';

const VALID_THEMES = new Set(['dark', 'light', 'oled']);

const THEME_META_COLORS = {
  dark: '#0A0A0A',
  light: '#FFFFFF',
  oled: '#000000',
};

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem('theme');
      return VALID_THEMES.has(saved) ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  const setTheme = (nextTheme) => {
    if (!VALID_THEMES.has(nextTheme)) return;
    setThemeState(nextTheme);
    try {
      localStorage.setItem('theme', nextTheme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[theme] || '#0A0A0A');
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
