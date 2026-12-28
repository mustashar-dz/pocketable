export type Block = { type: 'h2' | 'h3' | 'p' | 'li' | 'quote'; text: string } | { type: 'img'; url: string; text: string };

type Base = { id: string; url: string; title: string; summary: string; body: Block[]; images: string[] };
type Checked = {
  /** When the site last confirmed this item: a day for the shipped copy, a time after that. */
  checked: string;
  /** When its page was last asked without a useful answer. */
  tried?: string;
  /** Names of the same item under its other addresses. */
  also?: string[];
};
export type Product = Base & Checked & {
  price: number | null;
  currency: string | null;
  /** True when the price is the lowest of several. */
  from: boolean;
  stock: 'in' | 'out' | 'order' | null;
  category: string | null;
  brand: string | null;
  facts: { name: string; value: string }[];
  source: string;
};
export type Article = Base & Checked & { date: string | null; author: string | null; source: string };
export type Page = Base & { heading: string };
export type Hours = { day: number; opens: string; closes: string };

export type Content = {
  /** Day on which the shipped copy was read from the site. */
  read: string;
  site: { url: string; name: string; headline: string; description: string; language: string; direction: 'ltr' | 'rtl' };
  sections: { products: string | null; articles: string | null };
  products: Product[];
  articles: Article[];
  pages: Page[];
  contact: {
    phones: { number: string; label: string }[];
    emails: string[];
    address: string | null;
    map: string | null;
    whatsapp: string | null;
    social: { name: string; url: string }[];
  };
  hours: Hours[];
  links: { privacy: string | null; terms: string | null };
  /** Lists and feeds that are read at each update. Empty: the app never asks the site for news. */
  refresh: string[];
};

export type Kind = 'products' | 'articles' | 'pages';
export type Item = { kind: 'products'; item: Product } | { kind: 'articles'; item: Article } | { kind: 'pages'; item: Page };
