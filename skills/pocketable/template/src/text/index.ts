import content from '@/content/content.json';

import ar from './ar.json';
import en from './en.json';
import es from './es.json';
import fa from './fa.json';
import fr from './fr.json';
import he from './he.json';
import ur from './ur.json';

export type Word = keyof typeof en;

/** The app speaks the language of the site. A language without a file here falls back to English. */
const all: Record<string, Record<Word, string>> = { ar, en, es, fa, fr, he, ur };

export const language = content.site.language;
export const rtl = content.site.direction === 'rtl';
const words = all[language.slice(0, 2).toLowerCase()] ?? en;

export function t(word: Word, values?: Record<string, string | number>) {
  return words[word].replace(/\{(\w+)\}/g, (_, k: string) => String(values?.[k] ?? ''));
}
