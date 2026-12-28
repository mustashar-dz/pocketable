import type { Hours, Product } from '@/content/types';
import { language, t } from '@/text';

// Arabic sites use Western digits for prices far more often than not, and phones disagree about the default.
const locale = language.startsWith('ar') ? `${language}-u-nu-latn` : language;

export function price(p: Product) {
  if (p.price === null) return null;
  let text = String(p.price);
  try {
    text = p.currency
      ? new Intl.NumberFormat(locale, { style: 'currency', currency: p.currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(p.price) ? 0 : undefined }).format(p.price)
      : new Intl.NumberFormat(locale).format(p.price);
  } catch {
    if (p.currency) text = `${text} ${p.currency}`;
  }
  return p.from ? t('from', { price: text }) : text;
}

export function day(iso: string | null) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function weekday(n: number) {
  // 4 January 2026 was a Sunday.
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + n)));
  } catch {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][n];
  }
}

/** Keeps the order of a number, or of a line in another script, inside right-to-left text. */
export const ltr = (s: string) => `\u2066${s}\u2069`;
export const isolate = (s: string) => `\u2068${s}\u2069`;

export const hoursOn = (hours: Hours[], n: number) =>
  hours.filter((h) => h.day === n).map((h) => ltr(`${h.opens} – ${h.closes}`)).join(', ') || null;

export const minutes = (body: { text: string }[]) => Math.max(1, Math.round(body.reduce((n, b) => n + b.text.split(/\s+/).length, 0) / 200));

/** Search without accents, capital letters or Arabic vowel signs. */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
export const matches = (query: string, ...fields: (string | null)[]) => {
  const text = fold(fields.filter(Boolean).join(' '));
  return fold(query).split(/\s+/).filter(Boolean).every((w) => text.includes(w));
};
