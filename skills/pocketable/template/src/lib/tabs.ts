import brand from '@/content/brand.json';
import content from '@/content/content.json';
import type { IconName } from '@/components/icon';
import { t } from '@/text';

export type TabName = 'index' | 'shop' | 'journal' | 'explore' | 'saved' | 'contact';

const sections: { products: string | null; articles: string | null } = content.sections;

/** What the site calls its shop and its journal. */
export const sectionName = { products: sections.products ?? t('shop'), articles: sections.articles ?? t('journal') };

const ALL = {
  index: { href: '/', label: t('home'), icon: 'home', sf: 'house', sfOn: 'house.fill', md: 'home' },
  shop: { href: '/shop', label: sectionName.products, icon: 'shop', sf: 'bag', sfOn: 'bag.fill', md: 'shopping_bag' },
  journal: { href: '/journal', label: sectionName.articles, icon: 'journal', sf: 'book', sfOn: 'book.fill', md: 'menu_book' },
  explore: { href: '/explore', label: t('pages'), icon: 'pages', sf: 'square.grid.2x2', sfOn: 'square.grid.2x2.fill', md: 'grid_view' },
  saved: { href: '/saved', label: t('saved'), icon: 'saved', sf: 'bookmark', sfOn: 'bookmark.fill', md: 'bookmark' },
  contact: { href: '/contact', label: t('contact'), icon: 'contact', sf: 'mappin.circle', sfOn: 'mappin.circle.fill', md: 'location_on' },
} as const satisfies Record<TabName, { href: string; label: string; icon: IconName; sf: string; sfOn: string; md: string }>;

/** The tabs of this app, in order. The list is in src/content/brand.json. */
export const tabs = (brand.tabs as TabName[]).map((name) => ({ name, ...ALL[name] }));
