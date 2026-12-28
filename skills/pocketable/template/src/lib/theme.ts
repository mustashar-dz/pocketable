import { useColorScheme } from 'react-native';

import { palette } from '@/content/brand.json';

export type Palette = typeof palette.light;

/** The colours of the brand, checked for contrast. Change them in src/content/brand.json. */
export const useTheme = () => palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
export const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
};

export const EDGE = 20;
