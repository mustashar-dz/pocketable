import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme';

import { Icon, type IconName } from './icon';
import { Words } from './words';

/** Something to tap. It fades a little under the finger. */
export function Press({ style, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, pressed && styles.down]} />;
}

/** A round button that stays readable on top of a picture. */
export function RoundButton({ icon, label, onPress, on }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  const theme = useTheme();
  return (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} hitSlop={6} style={[styles.round, { backgroundColor: theme.paper }]}>
      <Icon name={icon} size={22} color={on ? theme.accent : theme.ink} fill={on} />
    </Press>
  );
}

export function Button({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  const theme = useTheme();
  return (
    <Press onPress={onPress} style={[styles.button, { backgroundColor: quiet ? theme.surface : theme.accent }]}>
      <Words as="name" tone={quiet ? 'ink' : 'onAccent'} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Words>
    </Press>
  );
}

/** A line that leads somewhere. */
export function Row({ label, value, icon, onPress, last }: { label: string; value?: string | null; icon?: IconName; onPress: () => void; last?: boolean }) {
  const theme = useTheme();
  return (
    <Press onPress={onPress} accessibilityLabel={value ? `${label}, ${value}` : label} style={[styles.row, { borderColor: theme.line }, last && { borderBottomWidth: 0 }]}>
      {icon ? <Icon name={icon} size={23} color={theme.accent} /> : null}
      <View style={styles.fill}>
        <Words as="name">{label}</Words>
        {value ? (
          <Words as="small" tone="soft">
            {value}
          </Words>
        ) : null}
      </View>
      <Icon name="forward" size={18} color={theme.soft} />
    </Press>
  );
}

const styles = StyleSheet.create({
  down: { opacity: 0.6 },
  fill: { flex: 1 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 54, borderRadius: 12, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
});
