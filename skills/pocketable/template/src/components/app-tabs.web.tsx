// Adapted from Expo's default template, MIT, Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). See THIRD_PARTY.txt.
import { TabList, Tabs, TabSlot, TabTrigger, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabs } from '@/lib/tabs';
import { useTheme } from '@/lib/theme';

import { Icon, type IconName } from './icon';
import { Words } from './words';

/** Browsers have no tab bar of their own, so the web preview draws a plain one. Phones use app-tabs.tsx. */
export function AppTabs() {
  return (
    <Tabs style={styles.fill}>
      <TabSlot style={styles.fill} />
      <TabList asChild>
        <Bar>
          {tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <Tab icon={tab.icon} label={tab.label} />
            </TabTrigger>
          ))}
        </Bar>
      </TabList>
    </Tabs>
  );
}

function Bar({ children }: TabListProps) {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  return <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.line, paddingBottom: Math.max(bottom - 8, 8) }]}>{children}</View>;
}

function Tab({ icon, label, isFocused, ref: _, ...props }: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const theme = useTheme();
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityLabel={label} aria-selected={isFocused} style={styles.tab}>
      <Icon name={icon} size={25} color={isFocused ? theme.accent : theme.soft} fill={isFocused && icon === 'saved'} />
      <Words as="small" tone={isFocused ? 'accent' : 'soft'} numberOfLines={1} style={styles.label}>
        {label}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
});
