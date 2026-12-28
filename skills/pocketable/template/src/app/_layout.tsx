import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { start, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { language, rtl } from '@/text';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Phones get the direction from app.json (expo-localization). A browser needs to be told.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = language;
}
// Expo Router reports no safe area in a browser. This measures it, so the preview is laid out as on a phone.
const Frame = Platform.OS === 'web' ? SafeAreaProvider : View;
const direction = Platform.OS === 'web' ? { dir: rtl ? 'rtl' : 'ltr' } : null;

export default function Layout() {
  const theme = useTheme();
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  const { loaded } = useStore();

  useEffect(() => void start(), []);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  useEffect(() => void SystemUI.setBackgroundColorAsync(theme.paper).catch(() => {}), [theme.paper]);

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: theme.accent, background: theme.paper, card: theme.paper, text: theme.ink, border: theme.line } }}>
      <Frame style={{ flex: 1, backgroundColor: theme.paper }} {...direction}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
        </Stack>
      </Frame>
    </ThemeProvider>
  );
}
