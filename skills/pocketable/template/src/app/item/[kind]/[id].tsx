import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Blocks } from '@/components/blocks';
import { ItemRow, Rail } from '@/components/items';
import { Picture } from '@/components/picture';
import { Button, RoundButton } from '@/components/press';
import { Screen } from '@/components/screen';
import { Words } from '@/components/words';
import type { Kind, Product } from '@/content/types';
import { day, minutes, price } from '@/lib/format';
import { openPage, share } from '@/lib/links';
import { check, find, toggleSaved, useStore } from '@/lib/store';
import { EDGE, useTheme } from '@/lib/theme';
import { sectionName } from '@/lib/tabs';
import { rtl, t } from '@/text';

const KINDS = ['products', 'articles', 'pages'];

export default function Detail() {
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { content, saved } = useStore();
  const { width } = useWindowDimensions();
  // Once the text slides under the buttons, they get a solid ground.
  const [under, setUnder] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const found = KINDS.includes(params.kind) ? find(content, params.kind as Kind, params.id) : null;

  useEffect(() => check(params.id), [params.id]);

  if (!found)
    return (
      <Screen>
        <View style={styles.gone}>
          <Words as="heading">{t('gone')}</Words>
          <Button quiet label={t('goHome')} onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );

  const { kind, item } = found;
  // It may have been saved under another address of the same page.
  const key = saved.find((s) => s === item.id || (item as { also?: string[] }).also?.includes(s)) ?? item.id;
  const isSaved = saved.includes(key);
  const picture = item.images[0];
  const ratio = kind === 'products' ? 1 : 1.5;
  const site = new URL(content.site.url).host.replace(/^www\./, '');
  const others =
    kind === 'products' ? content.products.filter((p) => p.id !== item.id && p.category === item.category).slice(0, 8) : [];

  return (
    <View style={[styles.fill, { backgroundColor: theme.paper }]}>
      <StatusBar style={picture ? 'auto' : undefined} />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={32}
        onScroll={(e) => setUnder(e.nativeEvent.contentOffset.y > (picture ? width / ratio - top - 60 : 4))}
         contentContainerStyle={{ paddingTop: picture ? 0 : top + 60, paddingBottom: (kind === 'products' ? 110 : 40) + bottom }}>
        {picture ? <Picture url={picture} ratio={ratio} label={item.title} /> : null}
        <View style={styles.text}>
          {kind === 'products' && item.category ? <Words tone="soft">{item.category}</Words> : null}
          <Words as="title">{kind === 'pages' && item.heading ? item.heading : item.title}</Words>
          {kind === 'products' ? <Price item={item} /> : null}
          {kind === 'articles' ? (
            <Words tone="soft">{[item.author, day(item.date), item.body.length ? t('minutes', { n: minutes(item.body) }) : null].filter(Boolean).join(' · ')}</Words>
          ) : null}
          <View style={styles.body}>{item.body.length ? <Blocks body={item.body} /> : item.summary ? <Words>{item.summary}</Words> : null}</View>
          {kind === 'products' && item.facts.length ? (
            <View style={[styles.facts, { borderColor: theme.line }]}>
              {item.facts.map((f) => (
                <View key={f.name} accessible style={[styles.fact, { borderColor: theme.line }]}>
                  <Words tone="soft">{f.name}</Words>
                  <Words as="name" style={styles.value}>
                    {f.value}
                  </Words>
                </View>
              ))}
            </View>
          ) : null}
          {kind !== 'products' && !item.body.length ? <Button quiet label={t('openSite')} onPress={() => void openPage(item.url)} /> : null}
        </View>

        {kind === 'products' && item.images.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.more}>
            {item.images.slice(1).map((u) => (
              <Picture key={u} url={u} style={styles.small} />
            ))}
          </ScrollView>
        ) : null}
        {others.length ? (
          <View style={styles.section}>
            <Words as="heading" style={styles.head}>
              {(item as Product).category ? t('more', { name: (item as Product).category ?? '' }) : sectionName.products}
            </Words>
            <Rail items={others} />
          </View>
        ) : null}
        {kind === 'articles' && content.articles.length > 1 ? (
          <View style={styles.section}>
            <Words as="heading" style={styles.head}>
              {t('next')}
            </Words>
            {content.articles.filter((a) => a.id !== item.id).slice(0, 3).map((a) => (
              <ItemRow key={a.id} kind="articles" item={a} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bar, { paddingTop: top + 8 }, under && { backgroundColor: theme.paper, borderColor: theme.line }]} pointerEvents="box-none">
        <RoundButton icon="back" label={t('back')} onPress={back} />
        <View style={styles.fill} pointerEvents="none" />
        <RoundButton icon="share" label={t('share')} onPress={() => void share(item.title, item.url)} />
        <RoundButton icon="saved" label={isSaved ? t('unsave') : t('save')} on={isSaved} onPress={() => toggleSaved(key)} />
      </View>

      {kind === 'products' ? (
        <View style={[styles.buy, { backgroundColor: theme.paper, borderColor: theme.line, paddingBottom: Math.max(bottom, 14) }]}>
          <Button quiet={item.stock === 'out'} label={item.stock === 'out' ? t('openSite') : t('buy', { site })} onPress={() => void openPage(item.url)} />
          <Words as="small" tone="soft" style={styles.hint}>
            {t('buyHint')}
          </Words>
        </View>
      ) : null}
    </View>
  );
}

function Price({ item }: { item: Product }) {
  const text = price(item);
  const state = item.stock ? t(({ in: 'inStock', out: 'soldOut', order: 'order' } as const)[item.stock]) : null;
  if (!text && !state) return null;
  // A price that was not confirmed today carries its date.
  const old = item.checked.slice(0, 10) < new Date().toISOString().slice(0, 10);
  return (
    <>
      <View style={styles.price}>
        {text ? <Words as="heading">{text}</Words> : null}
        {state ? <Words tone={item.stock === 'in' ? 'accent' : 'soft'}>{state}</Words> : null}
      </View>
      {old ? (
        <Words as="small" tone="soft">
          {t('shipped', { date: day(item.checked) ?? '' })}
        </Words>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gone: { padding: EDGE, paddingTop: 60, gap: 20 },
  text: { paddingHorizontal: EDGE, paddingTop: 22, gap: 6 },
  price: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginTop: 2 },
  body: { marginTop: 12 },
  facts: { marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  fact: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 20, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  value: { flexShrink: 1, textAlign: rtl ? 'left' : 'right' },
  more: { gap: 10, paddingHorizontal: EDGE, paddingTop: 24 },
  small: { width: 200, borderRadius: 6 },
  section: { marginTop: 36 },
  head: { paddingHorizontal: EDGE, marginBottom: 14 },
  bar: { position: 'absolute', top: 0, start: 0, end: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: 'transparent' },
  buy: { position: 'absolute', bottom: 0, start: 0, end: 0, paddingHorizontal: EDGE, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  hint: { textAlign: 'center', marginTop: 6 },
});
