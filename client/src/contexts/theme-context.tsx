import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue' | 'system';

interface ThemeContextType {
  theme: Theme;
  actualTheme: 'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue';
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('system');
  const [actualTheme, setActualTheme] = useState<'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue'>('light');

  // Detect system theme preference - default to midnight for dark preference
  const getSystemTheme = (): 'light' | 'midnight' => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'light';
    }
    return 'light';
  };

  // Update actual theme based on theme setting
  const updateActualTheme = (currentTheme: Theme) => {
    let newActualTheme: 'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue';
    
    if (currentTheme === 'system') {
      newActualTheme = getSystemTheme();
    } else {
      newActualTheme = currentTheme as 'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue';
    }
    
    setActualTheme(newActualTheme);
    
    // Apply to document
    if (typeof window !== 'undefined') {
      const root = window.document.documentElement;
      // Remove all theme classes
      root.classList.remove('light', 'dark', 'midnight', 'high-contrast', 'dark-blue');
      // Add the selected theme
      root.classList.add(newActualTheme);
    }
  };

  // Load saved theme preference
  useEffect(() => {
    const savedTheme = localStorage.getItem('folder-visualizer-theme') as Theme;
    if (savedTheme && ['light', 'dark', 'midnight', 'high-contrast', 'dark-blue', 'system'].includes(savedTheme)) {
      setTheme(savedTheme);
      updateActualTheme(savedTheme);
    } else {
      updateActualTheme('system');
    }
  }, []);

  // Listen for system theme changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      
      const handleChange = () => {
        if (theme === 'system') {
          updateActualTheme('system');
        }
      };

      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  // Update theme with immediate DOM application
  const handleSetTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('folder-visualizer-theme', newTheme);
    
    // Apply theme immediately to DOM
    updateActualTheme(newTheme);
    
    // Force re-render by triggering a state update
    setTimeout(() => {
      const root = document.documentElement;
      root.classList.remove('light', 'dark', 'midnight', 'high-contrast', 'dark-blue');
      
      let appliedTheme: string;
      if (newTheme === 'system') {
        appliedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'light';
      } else {
        appliedTheme = newTheme;
      }
      
      root.classList.add(appliedTheme);
      setActualTheme(appliedTheme as any);
    }, 50);
  };

  return (
    <ThemeContext.Provider value={{ theme, actualTheme, setTheme: handleSetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}