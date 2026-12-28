import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import shipped from '@/content/content.json';
import { refresh } from '@/content/reader';
import type { Content, Item, Kind } from '@/content/types';

const HOUR = 3_600_000;
/** The site is asked for news when the last answer is older than this. */
const HOURS = 6;
const COPY = `copy:${shipped.read}:`;
const SAVED = 'saved';

type State = {
  content: Content;
  /** 'stored' means that the site could not be reached and the copy on the phone is shown. */
  status: 'ready' | 'checking' | 'stored';
  /** Time of the last answer from the site, or null while the copy that came with the app is shown. */
  at: number | null;
  saved: string[];
  /** Turns true once the phone's storage was read. */
  loaded: boolean;
};

let state: State = { content: shipped as unknown as Content, status: 'ready', at: null, saved: [], loaded: false };
const listeners = new Set<() => void>();
const set = (part: Partial<State>) => {
  state = { ...state, ...part };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useStore = () => useSyncExternalStore(subscribe, () => state, () => state);

async function load(url: string) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(url, { signal: stop.signal, headers: { accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' } });
    return { status: r.status, text: await r.text(), url: r.url || url };
  } finally {
    clearTimeout(timer);
  }
}

// Android limits one stored value to about 2 MB, so a large copy is kept in parts.
const PART = 400_000;
async function keep(content: Content, at: number) {
  const text = JSON.stringify(content);
  const parts = Array.from({ length: Math.ceil(text.length / PART) }, (_, i) => text.slice(i * PART, (i + 1) * PART));
  await AsyncStorage.multiSet([...parts.map((p, i): [string, string] => [`${COPY}${i}`, p]), [`${COPY}info`, JSON.stringify({ at, parts: parts.length })]]);
}
async function restore() {
  const keys = await AsyncStorage.getAllKeys();
  // Copies of an older version of the app are of no use to this one.
  const old = keys.filter((k) => k.startsWith('copy:') && !k.startsWith(COPY));
  if (old.length) await AsyncStorage.multiRemove(old);
  const info = await AsyncStorage.getItem(`${COPY}info`);
  if (!info) return null;
  const { at, parts } = JSON.parse(info) as { at: number; parts: number };
  const values = await AsyncStorage.multiGet(Array.from({ length: parts }, (_, i) => `${COPY}${i}`));
  return { at, content: JSON.parse(values.map(([, v]) => v ?? '').join('')) as Content };
}

/** The day of the oldest price or article on show. The copy is never called newer than that. */
export const oldest = (c: Content) => [...c.products, ...c.articles].reduce((d, i) => (i.checked < d ? i.checked : d), '9').replace(/^9$/, c.read);

// One question at a time, so that two answers never overwrite each other.
let line = Promise.resolve();
const next = (job: () => Promise<void>) => (line = line.then(job, job));

/** Reads the lists of the site and some of the single pages, those that waited longest first. */
export function update() {
  if (state.status === 'checking' || !state.content.refresh.length) return line;
  set({ status: 'checking' });
  return next(async () => {
    try {
      const r = await refresh(state.content, load);
      if (!r.read) return set({ status: 'stored' });
      const at = Date.now();
      set({ content: r.content, status: 'ready', at });
      await keep(r.content, at);
    } catch {
      set({ status: 'stored' });
    }
  });
}

/** Somebody looks at this item: if its price is hours old, ask its own page now. */
export function check(id: string) {
  const old = (c: Content) => [...c.products, ...c.articles].some((i) => (i.id === id || i.also?.includes(id)) && Date.now() - Date.parse(i.checked) > HOURS * HOUR);
  if (!state.content.refresh.length || !old(state.content)) return;
  void next(async () => {
    if (!old(state.content)) return;
    const r = await refresh(state.content, load, { only: [...state.content.products, ...state.content.articles].find((i) => i.id === id || i.also?.includes(id))?.id });
    if (!r.read) return;
    set({ content: r.content });
    await keep(r.content, state.at ?? 0);
  }).catch(() => {});
}

export async function start() {
  try {
    const [copy, saved] = await Promise.all([restore().catch(() => null), AsyncStorage.getItem(SAVED)]);
    const list: unknown = saved ? JSON.parse(saved) : [];
    set({ ...(copy ?? {}), saved: Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [], loaded: true });
  } catch {
    set({ loaded: true });
  }
  // While something waits for its turn longer than a day, the next start asks again sooner.
  const asked = [...state.content.products, ...state.content.articles].map((i) => Date.parse(i.tried ?? i.checked));
  const wait = asked.some((x) => Date.now() - x > 24 * HOUR) ? 0.5 : HOURS;
  if (!state.at || Date.now() - state.at > wait * HOUR) void update();
}

export function toggleSaved(id: string) {
  const saved = state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [id, ...state.saved];
  set({ saved });
  AsyncStorage.setItem(SAVED, JSON.stringify(saved)).catch(() => {});
}

export function find(content: Content, kind: Kind, id: string): Item | null {
  const all = content[kind] as { id: string; also?: string[] }[];
  const item = all.find((x) => x.id === id) ?? all.find((x) => x.also?.includes(id));
  return item ? ({ kind, item } as Item) : null;
}
export function findAny(content: Content, id: string) {
  return find(content, 'products', id) ?? find(content, 'articles', id) ?? find(content, 'pages', id);
}
