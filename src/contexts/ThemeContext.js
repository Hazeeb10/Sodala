import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { Themes } from '../theme/themes';

const ThemeContext = createContext(null);
const THEME_KEY = 'sodala_color_theme';
const DARK_KEY = 'sodala_dark_mode';

export function ThemeProvider({ children }) {
  const [colorTheme, setColorThemeState] = useState('purple');
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      if (Platform.OS === 'web') {
        const savedTheme = localStorage.getItem(THEME_KEY);
        const savedDark = localStorage.getItem(DARK_KEY);
        if (savedTheme && Themes[savedTheme]) setColorThemeState(savedTheme);
        if (savedDark !== null) setIsDark(savedDark !== 'false');
      } else {
        const SecureStore = await import('expo-secure-store');
        const savedTheme = await SecureStore.getItemAsync(THEME_KEY);
        const savedDark = await SecureStore.getItemAsync(DARK_KEY);
        if (savedTheme && Themes[savedTheme]) setColorThemeState(savedTheme);
        if (savedDark !== null) setIsDark(savedDark !== 'false');
      }
    } catch {}
  };

  const setColorTheme = async (theme) => {
    setColorThemeState(theme);
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(THEME_KEY, theme);
      } else {
        const SecureStore = await import('expo-secure-store');
        await SecureStore.setItemAsync(THEME_KEY, theme);
      }
    } catch {}
  };

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(DARK_KEY, String(next));
      } else {
        const SecureStore = await import('expo-secure-store');
        await SecureStore.setItemAsync(DARK_KEY, String(next));
      }
    } catch {}
  };

  const themeObj = Themes[colorTheme] || Themes.purple;
  const colors = isDark ? themeObj.colors : themeObj.lightColors;
  const mode = isDark ? 'dark' : 'light';

  return (
    <ThemeContext.Provider value={{ colors, isDark, mode, colorTheme, setColorTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}

export default ThemeContext;
