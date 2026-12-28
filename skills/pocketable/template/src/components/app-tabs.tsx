import { NativeTabs } from 'expo-router/native-tabs';

import { tabs } from '@/lib/tabs';
import { useTheme } from '@/lib/theme';

/** The tab bar of the system: UITabBar on iPhone, Material navigation bar on Android. */
export function AppTabs() {
  const theme = useTheme();
  return (
    <NativeTabs tintColor={theme.accent} backgroundColor={theme.paper} indicatorColor={theme.surface} labelVisibilityMode="labeled" labelStyle={{ default: { color: theme.soft }, selected: { color: theme.accent } }} iconColor={{ default: theme.soft, selected: theme.accent }}>
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: tab.sf, selected: tab.sfOn }} md={tab.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
