import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ItemRow, LeadStory, Rail, useOpen } from '@/components/items';
import { Picture } from '@/components/picture';
import { Press } from '@/components/press';
import { OfflineNote, Screen } from '@/components/screen';
import { Icon } from '@/components/icon';
import { Words } from '@/components/words';
import { hoursOn, isolate } from '@/lib/format';
import { useStore } from '@/lib/store';
import { sectionName, tabs, type TabName } from '@/lib/tabs';
import { EDGE, isLight, useTheme } from '@/lib/theme';
import { t } from '@/text';

export default function Home() {
  const theme = useTheme();
  const router = useRouter();
  const open = useOpen();
  const { content } = useStore();
  const { site, products, articles, pages, contact, hours } = content;
  const shown = products.filter((p) => p.images[0]);
  const wall = shown.slice(0, 3);
  const [lead, ...rest] = articles;
  const today = hoursOn(hours, new Date().getDay());
  const go = (name: TabName) => {
    const tab = tabs.find((x) => x.name === name);
    if (tab) router.navigate(tab.href);
  };
  const focused = useIsFocused();

  return (
    <Screen tone="brand">
      {focused ? <StatusBar style={isLight(theme.brand) ? 'dark' : 'light'} /> : null}
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: theme.paper }} contentContainerStyle={styles.page}>
        {/* Keeps the brand colour above the page when it is pulled down. */}
        <View style={[styles.above, { backgroundColor: theme.brand }]} />
        <View style={[styles.head, { backgroundColor: theme.brand }]}>
          <View style={styles.line}>
            <Words as="heading" tone="onBrand" style={styles.fill} numberOfLines={1}>
              {site.name}
            </Words>
            <Press onPress={() => router.push('/search')} accessibilityLabel={t('search')} hitSlop={12}>
              <Icon name="search" size={26} color={theme.onBrand} />
            </Press>
          </View>
          {site.headline ? (
            <Words as={site.headline.length > 32 ? 'title' : 'hero'} tone="onBrand" numberOfLines={5}>
              {site.headline}
            </Words>
          ) : null}
          {site.description ? (
            <Words tone="onBrand" numberOfLines={site.headline ? 3 : 6}>
              {site.description}
            </Words>
          ) : null}
        </View>
        {wall.length === 3 ? (
          <View style={styles.wall}>
            {wall.map((p) => (
              <Press key={p.id} onPress={() => open('products', p.id)} accessibilityLabel={p.title} style={styles.fill}>
                <Picture url={p.images[0]} />
              </Press>
            ))}
          </View>
        ) : null}
        <OfflineNote />

        {products.length ? (
          <View style={styles.section}>
            <Head label={sectionName.products} onPress={() => go('shop')} />
            <Rail items={(shown.length > 6 ? shown.slice(3) : products).slice(0, 8)} />
          </View>
        ) : null}

        {lead ? (
          <View style={styles.section}>
            <Head label={sectionName.articles} onPress={() => go('journal')} />
            <LeadStory item={lead} />
            {rest.slice(0, 2).map((a) => (
              <ItemRow key={a.id} kind="articles" item={a} />
            ))}
          </View>
        ) : null}

        {pages.length && !(products.length && articles.length) ? (
          <View style={styles.section}>
            <Head label={t('pages')} onPress={tabs.some((x) => x.name === 'explore') ? () => go('explore') : undefined} />
            {pages.slice(0, 6).map((p) => (
              <ItemRow key={p.id} kind="pages" item={p} />
            ))}
          </View>
        ) : null}

        {contact.address || hours.length ? (
          <Press onPress={() => go('contact')} style={[styles.visit, { backgroundColor: theme.surface }]}>
            <View style={styles.fill}>
              {hours.length ? <Words tone="soft">{t('today')}</Words> : null}
              <Words as="heading">{hours.length ? (today ?? t('closed')) : t('contact')}</Words>
              {contact.address ? <Words tone="soft">{isolate(contact.address)}</Words> : null}
            </View>
            <Icon name="forward" size={20} color={theme.soft} />
          </Press>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Head({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <View style={styles.title}>
      <Words as="heading" style={styles.fill}>
        {label}
      </Words>
      {onPress ? (
        <Press onPress={onPress} hitSlop={12} accessibilityLabel={`${t('seeAll')}, ${label}`}>
          <Words as="small" tone="accent" style={styles.all}>
            {t('seeAll')}
          </Words>
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: 32 },
  above: { position: 'absolute', top: -800, height: 800, start: 0, end: 0 },
  head: { paddingHorizontal: EDGE, paddingTop: 10, paddingBottom: 26, gap: 14 },
  line: { flexDirection: 'row', alignItems: 'center', marginBottom: 26 },
  wall: { flexDirection: 'row' },
  section: { marginTop: 34 },
  title: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: EDGE, marginBottom: 14 },
  all: { fontWeight: '600' },
  visit: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 38, padding: EDGE, paddingVertical: 24 },
});
