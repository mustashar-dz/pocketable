import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ItemRow } from '@/components/items';
import { RoundButton } from '@/components/press';
import { Nothing, Screen, SearchField } from '@/components/screen';
import type { Item } from '@/content/types';
import { matches } from '@/lib/format';
import { useStore } from '@/lib/store';
import { EDGE } from '@/lib/theme';
import { t } from '@/text';

export default function Search() {
  const router = useRouter();
  const { content } = useStore();
  const [query, setQuery] = useState('');
  const all: Item[] = [
    ...content.products.map((item) => ({ kind: 'products' as const, item })),
    ...content.articles.map((item) => ({ kind: 'articles' as const, item })),
    ...content.pages.map((item) => ({ kind: 'pages' as const, item })),
  ];
  // Titles first, then everything that holds the words somewhere in its text.
  const inTitle = all.filter((x) => matches(query, x.item.title));
  const inText = all.filter((x) => !inTitle.includes(x) && matches(query, x.item.title, x.item.summary, ...x.item.body.map((b) => b.text)));
  const list = query.trim() ? [...inTitle, ...inText].slice(0, 60) : [];

  return (
    <Screen>
      <View style={styles.head}>
        <RoundButton icon="back" label={t('back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={styles.fill}>
          <SearchField value={query} onChange={setQuery} autoFocus />
        </View>
      </View>
      <FlatList data={list} keyExtractor={(x) => x.item.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentInsetAdjustmentBehavior="automatic" renderItem={({ item }) => <ItemRow kind={item.kind} item={item.item} />} ListEmptyComponent={query.trim() ? Nothing : undefined} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingStart: EDGE - 12, paddingEnd: EDGE, paddingVertical: 10 },
});
