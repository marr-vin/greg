import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import { palette, type Colors, type Scheme } from './tokens';
type Theme = { colors: Colors; scheme: Scheme; reduceMotion: boolean };
const Context = createContext<Theme>({ colors: palette.light, scheme: 'light', reduceMotion: false });
export function GregThemeProvider({ preference, children }: { preference: 'system' | Scheme; children: ReactNode }) {
  const system = useColorScheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);
  const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  return <Context.Provider value={{ colors: palette[scheme], scheme, reduceMotion }}>{children}</Context.Provider>;
}
export const useTheme = () => useContext(Context);
