import { StyleSheet, View } from 'react-native';

import type { Block } from '@/content/types';
import { useTheme } from '@/lib/theme';

import { Figure } from './picture';
import { Words } from './words';

/** The text of an article or a page, drawn with native views. */
export function Blocks({ body }: { body: Block[] }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {body.map((b, i) => {
        if (b.type === 'img') return <Figure key={i} url={b.url} label={b.text} />;
        if (b.type === 'h2' || b.type === 'h3')
          return (
            <Words key={i} as={b.type === 'h2' ? 'heading' : 'name'} style={i > 0 && styles.head}>
              {b.text}
            </Words>
          );
        if (b.type === 'quote')
          return (
            <Words key={i} as="heading" tone="accent" style={styles.quote}>
              {b.text}
            </Words>
          );
        if (b.type === 'li')
          return (
            <View key={i} style={styles.item}>
              <View style={[styles.dot, { backgroundColor: theme.accent }]} />
              <Words style={styles.fill}>{b.text}</Words>
            </View>
          );
        return <Words key={i}>{b.text}</Words>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: 14 },
  head: { marginTop: 16 },
  quote: { marginVertical: 12 },
  item: { flexDirection: 'row', gap: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 10 },
});
