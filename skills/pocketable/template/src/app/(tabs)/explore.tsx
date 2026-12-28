import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ItemRow } from '@/components/items';
import { Nothing, Screen, SearchField } from '@/components/screen';
import { Words } from '@/components/words';
import { matches } from '@/lib/format';
import { useStore } from '@/lib/store';
import { EDGE } from '@/lib/theme';
import { t } from '@/text';

export default function Explore() {
  const { content } = useStore();
  const [query, setQuery] = useState('');
  const list = content.pages.filter((p) => matches(query, p.title, p.heading, p.summary, ...p.body.map((b) => b.text)));

  return (
    <Screen>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <ItemRow kind="pages" item={item} />}
        ListEmptyComponent={Nothing}
        ListHeaderComponent={
          <View style={styles.head}>
            <Words as="title">{t('pages')}</Words>
            <SearchField value={query} onChange={setQuery} />
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  head: { paddingHorizontal: EDGE, paddingTop: 18, gap: 16, paddingBottom: 10 },
});
