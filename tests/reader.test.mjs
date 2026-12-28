import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, date, itemId, clean, isFeed, parsePrice, readFeed, readPage, safeUrl, toBlocks } from '../skills/pocketable/scripts/reader.mjs'
import { names } from '../skills/pocketable/scripts/create.mjs'
import { U, ld, make } from './helpers.mjs'

test('reader: hostile HTML ends quickly and gives plain text', () => {
  const start = performance.now()
  for (const evil of ['<'.repeat(200000), '<a '.repeat(100000), '<a href="'.repeat(50000), '<!--'.repeat(100000), '<script>'.repeat(50000), '<div>'.repeat(200000), '<title '.repeat(100000), '&'.repeat(300000), '<![CDATA['.repeat(50000), '<svg><nav>'.repeat(50000)]) { readPage(evil, U); readFeed(`<rss>${evil}`, U); readFeed(`<rss><item>${evil}</item>`, U) }
  assert.ok(performance.now() - start < 8000, `${Math.round(performance.now() - start)} ms`)
  const p = readPage('<title>A<script>alert(1)</script></title><h1>One<img src=x onerror=alert(1)> two</h1><p>Text <b>bold</b>\u202ereversed</p>', U)
  assert.equal(p.heading, 'One two'); assert.deepEqual(p.blocks.at(-1), { type: 'p', text: 'Text boldreversed' })
})
test('reader: hostile JSON-LD cannot change objects or leave the site', () => {
  const p = readPage([ld('{"@type":"Product","name":"P","__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"url":"https://evil.example/x","image":["javascript:alert(1)","data:text/html,x","https://cdn.example/a.jpg"],"offers":{"price":"1.299,50","priceCurrency":"EUR"}}'),
    ld('['.repeat(100000)), ld('{"@graph":'.repeat(500) + '1' + '}'.repeat(500)), ld('{"@type":["Article"],"headline":{"a":1},"url":[[[]]]}'), ld('null'), ld('{"@type":"Product","name":123,"url":"/n","offers":[null,{"price":{}}]}')].join(''), `${U}item`)
  assert.equal({}.polluted, undefined)
  assert.equal(p.broken, 1)
  const a = p.products.find(x => x.title === 'P')
  assert.equal(a, undefined, 'its address is on another host, and two products are on the page')
  const one = readPage(ld({ '@type': 'Product', name: 'P', url: 'https://evil.example/x', image: ['javascript:alert(1)', 'https://cdn.example/a.jpg'], offers: { price: '1.299,50', priceCurrency: 'EUR' } }), `${U}item`).products[0]
  assert.deepEqual([one.url, one.images, one.price], [`${U}item`, ['https://cdn.example/a.jpg'], 1299.5])
})
test('reader: only allowed links', () => {
  for (const u of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'intent://x', 'https://user:pass@shop.test/', '&#106;avascript:alert(1)']) assert.equal(safeUrl(u, undefined), null, u)
  assert.equal(safeUrl('tel:+1', undefined, ['tel:']), 'tel:+1'); assert.equal(safeUrl('/a', U), `${U}a`)
  const c = readPage('<a href="tel:javascript">x</a><a href="mailto:a@b.co?subject=x">m</a><a href="https://wa.me/abc">w</a><a href="https://api.whatsapp.com/send?phone=+213555000111">w</a>', U).contact
  assert.deepEqual([c.phones, c.emails, c.whatsapp], [[], ['a@b.co'], '213555000111'])
})
test('reader: prices, stock and offers as shops write them', () => {
  assert.deepEqual(['1,299.00', '1.299,00', '29,90', '1,299', '£5', '٢٥', 'free', -1, 12, ''].map(parsePrice), [1299, 1299, 29.9, 1299, 5, 25, null, null, 12, null])
  const read = o => { const p = readPage(ld({ '@type': 'Product', name: 'P', offers: o }), U).products[0]; return [p.price, p.from, p.stock] }
  assert.deepEqual(read({ '@type': 'AggregateOffer', lowPrice: 5, highPrice: '9', priceCurrency: 'EUR' }), [5, true, null])
  assert.deepEqual(read([{ price: 9, availability: 'http://schema.org/InStock' }, { price: 4, availability: 'OutOfStock' }]), [9, false, 'in'])
  assert.deepEqual(read({ priceSpecification: [{ price: '7.5', priceCurrency: 'EUR' }], availability: 'https://schema.org/PreOrder' }), [7.5, false, 'order'])
})
test('reader: Open Graph, opening hours as text, and words that sit in two tags', () => {
  const p = readPage('<meta property="og:type" content="product"><meta property="og:title" content="Cup"><meta property="product:price:amount" content="8"><meta property="product:price:currency" content="eur">', `${U}cup`).products[0]
  assert.deepEqual([p.title, p.price, p.currency], ['Cup', 8, 'EUR'])
  const h = readPage(ld({ '@type': 'Bakery', openingHours: ['Mo-We 08:00-12:00, 13:00-17:00', 'Sa,Su 09:00-11:00'] }), U).hours
  assert.deepEqual(h.map(x => x.day), [1, 1, 2, 2, 3, 3, 6, 0])
  const m = readPage('<h1><span>Made</span><span>here</span></h1><nav><a href="/a"><b>Bread</b><span>Baked at four in the morning, every day</span></a><a href="/b">Cakes</a></nav>', U)
  assert.equal(m.heading, 'Made here'); assert.deepEqual(m.menu.map(x => x.title), ['Bread', 'Cakes'])
})
test('reader: feeds', () => {
  const atom = readFeed('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>One</title><link rel="alternate" href="/one"/><updated>2026-02-03T00:00:00Z</updated><content type="html">&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;&lt;script&gt;x&lt;/script&gt;</content></entry><entry><title>Away</title><link href="https://evil.example/"/></entry></feed>', U)
  assert.equal(atom.length, 1); assert.equal(atom[0].date, '2026-02-03'); assert.deepEqual(atom[0].body, [{ type: 'p', text: 'Hi & bye' }])
  assert.ok(isFeed('<?xml version="1.0"?>\n<rss version="2.0">')); assert.ok(!isFeed('<html><rss>'))
})
test('reader: long text is cut at a word', () => {
  assert.ok(clean('word '.repeat(100), 40).length <= 40); assert.equal(clean({}), '')
  assert.equal(toBlocks('<p>a b</p><p>a b</p><ul><li>c d</ul>').length, 2)
})

const product = (offers, more = {}) => readPage(ld({ '@type': 'Product', name: 'P', offers, ...more }), `${U}p`).products[0]
test('prices: variants in stock decide the price and the state', () => {
  const v = (price, availability, priceCurrency = 'EUR') => ({ '@type': 'Offer', price, priceCurrency, availability: `https://schema.org/${availability}` })
  const read = (...o) => { const p = product(o); return [p.price, p.currency, p.from, p.stock] }
  assert.deepEqual(read(v(20, 'InStock'), v(10, 'OutOfStock')), [20, 'EUR', false, 'in'])
  assert.deepEqual(read(v(10, 'OutOfStock'), v(20, 'InStock'), v(30, 'InStock')), [20, 'EUR', true, 'in'])
  assert.deepEqual(read(v(10, 'OutOfStock'), v(20, 'OutOfStock')), [10, 'EUR', true, 'out'])
  assert.deepEqual(read(v(10, 'OutOfStock'), { price: 20, priceCurrency: 'EUR' }), [20, 'EUR', false, null])
  // Two currencies are two price lists, not a range.
  assert.deepEqual(read(v(100, 'InStock', 'USD'), v(90, 'InStock', 'EUR')), [100, 'USD', false, 'in'])
  const g = readPage(ld({ '@type': 'ProductGroup', name: 'P', hasVariant: [{ '@type': 'Product', offers: v(10, 'OutOfStock') }, { '@type': 'Product', offers: v(20, 'InStock') }] }), `${U}p`).products[0]
  assert.deepEqual([g.price, g.stock], [20, 'in'])
  const nested = product({ '@type': 'AggregateOffer', lowPrice: 10, highPrice: 20, offers: [v(10, 'OutOfStock'), v(20, 'InStock')] })
  assert.deepEqual([nested.price, nested.from, nested.stock], [20, false, 'in'])
  const sale = product({ priceSpecification: [{ priceType: 'https://schema.org/ListPrice', price: 50, priceCurrency: 'EUR' }, { price: 35, priceCurrency: 'EUR' }] })
  assert.equal(sale.price, 35)
})
test('prices: one number, or nothing', () => {
  const cases = { 'Rs. 1,500': 1500, 'د.ج 1500': 1500, 'kr. 200': 200, '200,-': 200, '۱۲۵۰': 1250, '۱٬۲۵۰': 1250, '٢٥٫٥٠': 25.5, '1 299,00 €': 1299, '1\u202f299,00': 1299, "CHF 1'299.50": 1299.5, '1,50,000.00': 150000, '29.9900': 29.99, '0.125': 0.125, '1.234.567': 1234567, '&euro;12.50': 12.5,
    '10-20': null, '10 – 20': null, '3 for 5': null, '1.299': null, '12.500 EUR': null, '1,2,3': null, '-5': null, '20%': null, 'on request': null, '1.5e3': null, '1,23,4.5': null }
  for (const [text, n] of Object.entries(cases)) assert.equal(parsePrice(text), n, text)
  assert.deepEqual([parsePrice('1.250', 'KWD'), parsePrice('150.000', 'VND'), parsePrice('1,250', 'KWD')], [1.25, 150000, null])
  assert.equal(product({ price: '10-20', priceCurrency: 'EUR' }).priceText, '10-20')
})
test('addresses: the canonical one is the name of the item, and a variant is not another product', () => {
  const at = (url, canonical, more = {}) => readPage(`<link rel=canonical href="${canonical}">${ld({ '@type': 'Product', name: 'P', offers: { price: 1 }, ...more })}`, url).products[0]
  const a = at(`${U}collections/all/products/x`, `${U}products/x`), b = at(`${U}products/x?variant=12`, `${U}products/x`, { url: '/products/x?variant=12' })
  assert.equal(a.id, b.id); assert.equal(a.url, `${U}products/x`); assert.equal(b.url, `${U}products/x`); assert.deepEqual(a.also, [itemId(`${U}collections/all/products/x`)])
  assert.equal(at(`${U}p/1`, 'https://evil.example/p/1').url, `${U}p/1`)
  assert.equal(at(`${U}p/1`, U).url, `${U}p/1`, 'a canonical that names the home page everywhere is a mistake')
  assert.equal(at(`${U}p/1`, `${U}p/1`, { url: U }).url, `${U}p/1`)
  const colours = readPage(ld([1, 2].map(n => ({ '@type': 'Product', name: 'Shirt', url: `/s?variant=${n}`, offers: { price: n * 10, availability: n > 1 ? 'InStock' : 'OutOfStock' } }))), `${U}s`).products
  assert.deepEqual(colours.map(p => [p.price, p.stock]), [[20, 'in']])
})
test('articles: og:type alone does not make one', () => {
  const page = more => readPage(`<meta property="og:type" content="article"><meta property="og:title" content="About us">${more}<main><p>We bake bread since 1990.</p></main>`, `${U}about`).articles.length
  assert.equal(page(''), 0); assert.equal(page('<meta property="article:modified_time" content="2026-01-01">'), 0)
  assert.equal(page('<meta property="article:published_time" content="2026-01-01">'), 1); assert.equal(page(ld({ '@type': 'BlogPosting', headline: 'A' })), 1)
})
test('pictures: late loading, srcset and empty stand-ins', () => {
  const pic = html => toBlocks(`<main><p>text</p>${html}</main>`, U).find(b => b.type === 'img')?.url
  assert.equal(pic('<img src="data:image/gif;base64,R0" data-lazy-src="/a.jpg">'), `${U}a.jpg`)
  assert.equal(pic('<img src="/img/placeholder.gif" data-srcset="/s.jpg 300w, /m.jpg 1200w, /l.jpg 4000w">'), `${U}m.jpg`)
  assert.equal(pic('<img srcset="/a.jpg 1x, /b.jpg 2x">'), `${U}b.jpg`)
  assert.equal(pic('<picture><source srcset="/p.webp 800w"><img src="data:,"></picture>'), `${U}p.webp`)
  assert.equal(pic('<img data-src="//cdn.example/x_{width}x.jpg">'), 'https://cdn.example/x_800x.jpg'); assert.equal(pic('<img src="/plain.jpg">'), `${U}plain.jpg`)
})
test('structured data: deep and wide lists end quickly', () => {
  for (const [name, data] of Object.entries({ nested: `${'['.repeat(3000)}${'[],'.repeat(400000)}1${']'.repeat(3000)}`, pairs: JSON.stringify(Array.from({ length: 1000 }, () => Array.from({ length: 500 }, () => []))), graph: JSON.stringify(Array.from({ length: 60000 }, () => ({ '@graph': [{}] }))), phones: null })) {
    const html = data === null ? '<a href="tel:0123456789">x</a>'.repeat(60000) : ld(data), t = performance.now(); readPage(html, U)
    assert.ok(performance.now() - t < 2500, `${name}: ${Math.round(performance.now() - t)} ms for ${html.length} characters`)
  }
  assert.ok(readPage(ld({ '@graph': Array.from({ length: 1100 }, (_, i) => ({ '@type': 'Product', name: `P${i}`, url: `/p/${i}` })) }), U).cut > 0)
})
test('dates and entities', () => {
  assert.deepEqual(['2026-03-01T00:30+02:00', 'Sun, 01 Mar 2026 00:30:00 +0200', '2026-03-01', '2026-02-31', 'March 1, 2026', '1 March 2026', 'soon'].map(date), ['2026-03-01', '2026-03-01', '2026-03-01', null, '2026-03-01', '2026-03-01', null])
  assert.equal(decode('&Eacute;t&eacute; &rarr; c&oelig;ur &OElig; &Uuml; &Omega; &sup2; &AMP; &nothing;'), 'Été → cœur Œ Ü Ω ² & &nothing;')
  assert.equal(readPage('<html lang="fr_FR">', U).language, 'fr-FR')
})
