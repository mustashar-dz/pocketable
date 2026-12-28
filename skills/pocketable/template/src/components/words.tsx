import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme, type Palette } from '@/lib/theme';
import { language, rtl } from '@/text';

/** Arabic script needs more height and no letter spacing. */
const arabic = /^(ar|fa|ur|ps|ckb)/.test(language);
const line = (size: number, tight: number) => ({ fontSize: size, lineHeight: Math.round(size * (arabic ? Math.max(1.4, tight + 0.25) : tight)) });
const close = (n: number) => (arabic ? 0 : n);

const styles = StyleSheet.create({
  hero: { ...line(arabic ? 40 : 52, 1.03), paddingBottom: 6, fontWeight: '800', letterSpacing: close(-1.6) },
  title: { ...line(34, 1.1), paddingBottom: 3, fontWeight: '800', letterSpacing: close(-0.9) },
  heading: { ...line(23, 1.15), fontWeight: '700', letterSpacing: close(-0.4) },
  name: { ...line(17, 1.25), fontWeight: '600', letterSpacing: close(-0.2) },
  body: line(17, 1.5),
  lead: line(19, 1.42),
  small: line(15, 1.35),
});

export type Look = keyof typeof styles;

type Props = TextProps & { as?: Look; tone?: keyof Palette };

export function Words({ as = 'body', tone = 'ink', style, ...rest }: Props) {
  const theme = useTheme();
  const heading = as === 'hero' || as === 'title' || as === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={heading ? 1.4 : 2}
      {...rest}
      style={[styles[as], { color: theme[tone], writingDirection: rtl ? 'rtl' : 'ltr' }, style]}
    />
  );
}
