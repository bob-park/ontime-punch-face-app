import { ThemePreference } from '@/shared/providers/theme/ThemeProvider';

type ThemeState = {
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  keepAwake: boolean;
  setKeepAwake: (keepAwake: boolean) => void;
};

export type { ThemeState };
