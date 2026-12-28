import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useOpen } from '@/components/items';
import { Icon, type IconName } from '@/components/icon';
import { Press, Row } from '@/components/press';
import { OfflineNote, Screen } from '@/components/screen';
import { Words } from '@/components/words';
import { day, hoursOn, isolate, ltr, weekday } from '@/lib/format';
import { mapUrl, openApp, openPage } from '@/lib/links';
import { oldest, useStore } from '@/lib/store';
import { tabs } from '@/lib/tabs';
import { EDGE, useTheme } from '@/lib/theme';
import { t } from '@/text';

const WEEK = [1, 2, 3, 4, 5, 6, 0];

export default function Contact() {
  const theme = useTheme();
  const router = useRouter();
  const open = useOpen();
  const { content, at } = useStore();
  const { contact, hours, pages, links, site } = content;
  const now = new Date().getDay();
  // Right-to-left countries often start the week on Saturday or Sunday.
  const week = site.direction === 'rtl' ? [6, 0, 1, 2, 3, 4, 5] : WEEK;
  const phone = contact.phones[0];
  const actions: { icon: IconName; label: string; url: string }[] = [
    ...(phone ? [{ icon: 'call' as const, label: t('call'), url: `tel:${phone.number}` }] : []),
    ...(contact.emails[0] ? [{ icon: 'email' as const, label: t('email'), url: `mailto:${contact.emails[0]}` }] : []),
    ...(contact.address || contact.map ? [{ icon: 'map' as const, label: t('map'), url: mapUrl(contact.address ?? site.name, contact.map) }] : []),
    ...(contact.whatsapp ? [{ icon: 'whatsapp' as const, label: t('whatsapp'), url: `https://wa.me/${contact.whatsapp}` }] : []),
  ];

  return (
    <Screen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
        <Words as="title">{t('contact')}</Words>
        <View style={styles.details}>
          {contact.address ? <Words as="lead">{isolate(contact.address)}</Words> : null}
          {phone ? (
            <Words as="lead" style={styles.number} selectable>
              {ltr(phone.label)}
            </Words>
          ) : null}
          {contact.emails[0] ? (
            <Words as="lead" selectable>
              {contact.emails[0]}
            </Words>
          ) : null}
        </View>

        {actions.length ? (
          <View style={styles.actions}>
            {actions.map((a) => (
              <Press key={a.icon} onPress={() => void openApp(a.url)} accessibilityLabel={a.label} style={[styles.action, { backgroundColor: theme.accent }]}>
                <Icon name={a.icon} size={25} color={theme.onAccent} />
                <Words as="small" tone="onAccent" numberOfLines={1} style={styles.bold}>
                  {a.label}
                </Words>
              </Press>
            ))}
          </View>
        ) : null}
        <View style={styles.bleed}>
          <OfflineNote />
        </View>

        {hours.length ? (
          <View style={styles.section}>
            <Words as="heading" style={styles.head}>
              {t('hours')}
            </Words>
            {week.map((d) => {
              const today = d === now;
              const open_ = hoursOn(hours, d);
              return (
                <View key={d} accessible style={[styles.day, { backgroundColor: today ? theme.surface : undefined }]}>
                  <Words as={today ? 'name' : 'body'} style={styles.fill}>
                    {weekday(d)}
                  </Words>
                  <Words as={today ? 'name' : 'body'} tone={open_ ? 'ink' : 'soft'}>
                    {open_ ?? t('closed')}
                  </Words>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.section}>
          {tabs.some((x) => x.name === 'explore') ? null : pages.map((p) => <Row key={p.id} label={p.title} onPress={() => open('pages', p.id)} />)}
          {contact.social.map((s) => (
            <Row key={s.url} label={s.name} onPress={() => void openApp(s.url)} />
          ))}
          {links.terms ? <Row label={t('terms')} onPress={() => void openPage(links.terms)} /> : null}
          <Row label={t('privacy')} onPress={() => router.push('/privacy')} last />
        </View>
        <Words as="small" tone="soft" style={styles.date}>
          {t(at && oldest(content) > content.read ? 'updated' : 'shipped', { date: day(oldest(content)) ?? '' })}
        </Words>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bold: { fontWeight: '600' },
  page: { paddingHorizontal: EDGE, paddingTop: 18, paddingBottom: 32 },
  details: { marginTop: 14, gap: 4 },
  number: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  action: { flex: 1, minHeight: 78, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  bleed: { marginHorizontal: -EDGE, marginTop: 12 },
  section: { marginTop: 26 },
  head: { marginBottom: 10 },
  day: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, paddingHorizontal: 12, marginHorizontal: -12, borderRadius: 8 },
  date: { marginTop: 14 },
});
