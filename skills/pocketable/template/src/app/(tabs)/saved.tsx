import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { ItemRow } from '@/components/items';
import { Button } from '@/components/press';
import { Screen } from '@/components/screen';
import { Words } from '@/components/words';
import { findAny, useStore } from '@/lib/store';
import { tabs } from '@/lib/tabs';
import { EDGE } from '@/lib/theme';
import { t } from '@/text';

export default function Saved() {
  const router = useRouter();
  const { content, saved } = useStore();
  const list = saved.map((id) => findAny(content, id)).filter((x) => x !== null);
  // The first tab with things to save, or the home screen when there is none.
  const first = tabs[1].name === 'saved' ? tabs[0] : tabs[1];

  return (
    <Screen>
      <FlatList
        data={list}
        keyExtractor={(x) => x.item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <ItemRow kind={item.kind} item={item.item} />}
        ListHeaderComponent={
          <View style={styles.head}>
            <Words as="title">{t('saved')}</Words>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Words as="heading">{t('emptySaved')}</Words>
            <Words tone="soft">{t('emptySavedHint')}</Words>
            <View style={styles.button}>
              <Button quiet label={first.label} onPress={() => router.navigate(first.href)} />
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  head: { paddingHorizontal: EDGE, paddingTop: 18, paddingBottom: 8 },
  empty: { paddingHorizontal: EDGE, paddingTop: 28, gap: 6 },
  button: { marginTop: 20 },
});
