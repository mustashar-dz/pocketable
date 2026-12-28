import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, RoundButton } from '@/components/press';
import { Screen } from '@/components/screen';
import { Words } from '@/components/words';
import { openPage } from '@/lib/links';
import { useStore } from '@/lib/store';
import { EDGE } from '@/lib/theme';
import { t } from '@/text';

const hostOf = (url: string) => new URL(url).host.replace(/^www\./, '');

export default function Privacy() {
  const router = useRouter();
  const { content } = useStore();
  const site = hostOf(content.site.url);
  const hosts = [...new Set([site, ...[...content.products, ...content.articles, ...content.pages].flatMap((i) => [...i.images, ...i.body.flatMap((b) => (b.type === 'img' ? [b.url] : []))]).map(hostOf)])];

  return (
    <Screen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
        <View style={styles.head}>
          <Words as="title" style={styles.fill}>
            {t('privacy')}
          </Words>
          <RoundButton icon="close" label={t('back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <Words as="heading">{t('privacyNone')}</Words>
        <Words>{t('privacyNoneText')}</Words>
        <Words as="heading" style={styles.gap}>
          {t('privacyDevice')}
        </Words>
        <Words>{t('privacyDeviceText')}</Words>
        <Words as="heading" style={styles.gap}>
          {t('privacyNet')}
        </Words>
        <Words>{t('privacyNetText', { site, hosts: hosts.join(', ') })}</Words>
        <Words>{t('privacyOpen')}</Words>
        {content.links.privacy ? (
          <View style={styles.gap}>
            <Button quiet label={t('privacySite')} onPress={() => void openPage(content.links.privacy)} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: EDGE, paddingBottom: 48, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  gap: { marginTop: 20 },
});
