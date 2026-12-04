import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ThemeContext, type Theme } from './ThemeContextDefinition';
import { canAnimate } from '../utils/useCountUp';

// The app's top bar on phones (.ink-panel in style/index.css), so the browser bar around it matches
const FRAME_COLOR: Record<Theme, string> = { light: '#2f4558', dark: '#0a0e17' };

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  // Both tags follow the chosen theme: the system's light or dark setting must not pick the bar colour
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', FRAME_COLOR[theme]));
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // The theme asked for last, ahead of the state while a cross-fade is still taking its snapshot
  const targetRef = useRef(theme);

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Where the browser can, the old and the new theme cross-fade; the class changes inside the snapshot, not after it
  const setTheme = (newTheme: Theme) => {
    if (newTheme === targetRef.current) return;
    targetRef.current = newTheme;
    if (!document.startViewTransition || !canAnimate()) {
      setThemeState(newTheme);
      return;
    }
    document.startViewTransition(() => {
      applyTheme(newTheme);
      flushSync(() => setThemeState(newTheme));
    });
  };

  const toggleTheme = () => setTheme(targetRef.current === 'light' ? 'dark' : 'light');

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;
