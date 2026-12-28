import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { ItemRow, LeadStory } from '@/components/items';
import { Nothing, OfflineNote, Screen, SearchField } from '@/components/screen';
import { Words } from '@/components/words';
import { matches } from '@/lib/format';
import { update, useStore } from '@/lib/store';
import { sectionName } from '@/lib/tabs';
import { EDGE, useTheme } from '@/lib/theme';

export default function Journal() {
  const theme = useTheme();
  const { content, status } = useStore();
  const [query, setQuery] = useState('');
  const [pulled, setPulled] = useState(false);
  const list = content.articles.filter((a) => matches(query, a.title, a.summary, a.author, ...a.body.map((b) => b.text)));

  return (
    <Screen>
      <FlatList
        data={list}
        keyExtractor={(a) => a.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={pulled && status === 'checking'} tintColor={theme.soft} onRefresh={() => (setPulled(true), void update())} />}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (index === 0 && !query ? <LeadStory item={item} /> : <ItemRow kind="articles" item={item} />)}
        ListEmptyComponent={Nothing}
        ListHeaderComponent={
          <View>
            <View style={styles.head}>
              <Words as="title">{sectionName.articles}</Words>
              <SearchField value={query} onChange={setQuery} name={sectionName.articles} />
            </View>
            <OfflineNote />
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  head: { paddingHorizontal: EDGE, paddingTop: 18, gap: 16, paddingBottom: 18 },
});
