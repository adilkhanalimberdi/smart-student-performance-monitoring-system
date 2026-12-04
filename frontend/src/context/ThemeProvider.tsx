import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { ThemeContext, type Theme } from './ThemeContextDefinition';
import { canAnimate } from '../utils/useCountUp';

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Where the browser can, the old and the new theme cross-fade; the class changes inside the snapshot, not after it
  const setTheme = (newTheme: Theme) => {
    if (newTheme === theme) return;
    if (!document.startViewTransition || !canAnimate()) {
      setThemeState(newTheme);
      return;
    }
    document.startViewTransition(() => {
      applyTheme(newTheme);
      flushSync(() => setThemeState(newTheme));
    });
  };

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;
