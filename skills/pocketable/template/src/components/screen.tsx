import type { ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { day } from '@/lib/format';
import { oldest, useStore } from '@/lib/store';
import { EDGE, useTheme } from '@/lib/theme';
import { rtl, t } from '@/text';

import { Icon } from './icon';
import { Press } from './press';
import { Words } from './words';

/** The frame of a tab: it keeps the content below the clock and the camera. */
export function Screen({ children, tone = 'paper' }: { children: ReactNode; tone?: 'paper' | 'brand' }) {
  const theme = useTheme();
  const { top } = useSafeAreaInsets();
  return <View style={[styles.fill, { paddingTop: top, backgroundColor: theme[tone] }]}>{children}</View>;
}

/** Shown only when the site could not be reached. */
export function OfflineNote() {
  const theme = useTheme();
  const { status, at, content } = useStore();
  if (status !== 'stored') return null;
  return (
    <View accessibilityRole="alert" style={[styles.note, { backgroundColor: theme.surface }]}>
      <Words as="small">{t('offline')}</Words>
      <Words as="small" tone="soft">
        {t(at && oldest(content) > content.read ? 'updated' : 'shipped', { date: day(oldest(content)) ?? '' })}
      </Words>
    </View>
  );
}

// A browser draws its own ring around a field in use. The coloured field and the cursor already show it.
const noRing = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export function SearchField({ value, onChange, name, autoFocus }: { value: string; onChange: (v: string) => void; name?: string; autoFocus?: boolean }) {
  const theme = useTheme();
  const label = name ? t('searchIn', { name }) : t('search');
  return (
    <View style={[styles.search, { backgroundColor: theme.surface }]}>
      <Icon name="search" size={20} color={theme.soft} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={theme.soft}
        selectionColor={theme.accent}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, noRing, { color: theme.ink, textAlign: rtl ? 'right' : 'left' }]}
      />
      {value ? (
        <Press onPress={() => onChange('')} accessibilityLabel={t('all')} hitSlop={12}>
          <Icon name="close" size={18} color={theme.soft} />
        </Press>
      ) : null}
    </View>
  );
}

export function Nothing() {
  return (
    <View style={styles.nothing}>
      <Words as="heading">{t('nothing')}</Words>
      <Words tone="soft">{t('nothingHint')}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  note: { paddingHorizontal: EDGE, paddingVertical: 12, gap: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderRadius: 12, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 17, minHeight: 46, paddingVertical: 0 },
  nothing: { padding: EDGE, paddingTop: 40, gap: 6 },
});
