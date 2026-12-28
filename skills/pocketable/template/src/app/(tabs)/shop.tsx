import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ProductCard } from '@/components/items';
import { Press } from '@/components/press';
import { Nothing, OfflineNote, Screen, SearchField } from '@/components/screen';
import { Words } from '@/components/words';
import { matches } from '@/lib/format';
import { update, useStore } from '@/lib/store';
import { sectionName } from '@/lib/tabs';
import { EDGE, useTheme } from '@/lib/theme';
import { t } from '@/text';

export default function Shop() {
  const theme = useTheme();
  const { content, status } = useStore();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [pulled, setPulled] = useState(false);
  const groups = useMemo(() => [...new Set(content.products.map((p) => p.category).filter((c): c is string => !!c))], [content.products]);
  const list = content.products.filter((p) => (!group || p.category === group) && matches(query, p.title, p.category, p.brand, p.summary));
  // An empty place keeps the last picture of an odd list at its size.
  const cells = list.length % 2 ? [...list, null] : list;

  return (
    <Screen>
      <FlatList
        data={cells}
        numColumns={2}
        keyExtractor={(p) => p?.id ?? 'empty'}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={pulled && status === 'checking'} tintColor={theme.soft} onRefresh={() => (setPulled(true), void update())} />}
        columnWrapperStyle={styles.pair}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (item ? <ProductCard item={item} /> : <View style={styles.fill} />)}
        ListEmptyComponent={Nothing}
        ListHeaderComponent={
          <View>
            <View style={styles.head}>
              <Words as="title">{sectionName.products}</Words>
              <SearchField value={query} onChange={setQuery} name={sectionName.products} />
            </View>
            {groups.length > 1 && groups.length < 25 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.groups}>
                {[null, ...groups].map((g) => (
                  <Press key={g ?? ''} onPress={() => setGroup(g)} accessibilityState={{ selected: g === group }} style={[styles.group, { backgroundColor: g === group ? theme.accent : theme.surface }]}>
                    <Words as="small" tone={g === group ? 'onAccent' : 'ink'} style={styles.bold}>
                      {g ?? t('all')}
                    </Words>
                  </Press>
                ))}
              </ScrollView>
            ) : null}
            <OfflineNote />
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingBottom: 32 },
  head: { paddingHorizontal: EDGE, paddingTop: 18, gap: 16, paddingBottom: 14 },
  groups: { gap: 8, paddingHorizontal: EDGE, paddingBottom: 18 },
  group: { minHeight: 38, justifyContent: 'center', borderRadius: 10, paddingHorizontal: 15 },
  bold: { fontWeight: '600' },
  pair: { gap: 12, paddingHorizontal: EDGE, marginBottom: 22 },
});
