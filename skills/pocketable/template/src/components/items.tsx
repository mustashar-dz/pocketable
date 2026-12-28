import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Article, Item, Page, Product } from '@/content/types';
import { day, price } from '@/lib/format';
import { EDGE, useTheme } from '@/lib/theme';
import { t } from '@/text';

import { Picture } from './picture';
import { Press } from './press';
import { Words } from './words';

export function useOpen() {
  const router = useRouter();
  return (kind: Item['kind'], id: string) => router.push({ pathname: '/item/[kind]/[id]', params: { kind, id } });
}

const stateOf = (p: Product) => (p.stock === 'out' ? t('soldOut') : price(p));

export function ProductCard({ item, width }: { item: Product; width?: number }) {
  const open = useOpen();
  const state = stateOf(item);
  return (
    <Press onPress={() => open('products', item.id)} accessibilityLabel={[item.title, state].filter(Boolean).join(', ')} style={width ? { width } : styles.fill}>
      <Picture url={item.images[0]} style={[styles.soft, item.stock === 'out' && styles.faded]} />
      <Words as="name" numberOfLines={2} style={styles.under}>
        {item.title}
      </Words>
      {state ? (
        <Words as="small" tone="soft">
          {state}
        </Words>
      ) : null}
    </Press>
  );
}

/** Products in a line that slides sideways. */
export function Rail({ items }: { items: Product[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {items.map((p) => (
        <ProductCard key={p.id} item={p} width={152} />
      ))}
    </ScrollView>
  );
}

export function LeadStory({ item }: { item: Article }) {
  const open = useOpen();
  return (
    <Press onPress={() => open('articles', item.id)} accessibilityLabel={item.title}>
      {item.images[0] ? <Picture url={item.images[0]} ratio={1.5} /> : null}
      <View style={styles.lead}>
        <Words as="heading">{item.title}</Words>
        {item.summary ? <Words tone="soft">{item.summary}</Words> : null}
      </View>
    </Press>
  );
}

/** One line with a small picture, for lists of anything. */
export function ItemRow({ kind, item, note }: { kind: Item['kind']; item: Product | Article | Page; note?: string | null }) {
  const theme = useTheme();
  const open = useOpen();
  const under = note ?? ('price' in item ? stateOf(item) : 'date' in item ? day(item.date) : item.summary);
  return (
    <Press onPress={() => open(kind, item.id)} accessibilityLabel={[item.title, under].filter(Boolean).join(', ')} style={[styles.row, { borderColor: theme.line }]}>
      <View style={styles.fill}>
        <Words as="name" numberOfLines={3}>
          {item.title}
        </Words>
        {under ? (
          <Words as="small" tone="soft" numberOfLines={2} style={styles.note}>
            {under}
          </Words>
        ) : null}
      </View>
      {item.images[0] ? <Picture url={item.images[0]} style={[styles.thumb, kind === 'articles' && styles.wide]} /> : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  soft: { borderRadius: 6 },
  faded: { opacity: 0.45 },
  under: { marginTop: 10 },
  rail: { gap: 12, paddingHorizontal: EDGE },
  lead: { paddingHorizontal: EDGE, paddingTop: 16, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, marginHorizontal: EDGE, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  note: { marginTop: 3 },
  thumb: { width: 76, borderRadius: 6 },
  wide: { width: 108, aspectRatio: 1.5 },
});
