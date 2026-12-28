import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { lab } from '../lab/server.mjs'
import { inspect, robots } from '../skills/pocketable/scripts/inspect.mjs'
import { toContent } from '../skills/pocketable/scripts/create.mjs'
import { ld, open, site } from './helpers.mjs'

test('inspect: finds the content of the lab site', () => {
  const seen = []
  return open(lab({ seen }), async url => {
    const b = await inspect(url)
    assert.deepEqual([b.site.name, b.site.language, b.site.direction, b.site.headline], ['Peascod', 'en', 'ltr', 'Seeds for small gardens'])
    assert.equal(b.products.length, 12); assert.equal(b.articles.length, 5)
    const p = b.products.find(p => p.title === 'Long Red Chilli')
    assert.deepEqual([p.price, p.currency, p.stock, p.category], [3.4, 'GBP', 'out', 'Vegetables'])
    assert.equal(p.facts.length, 4); assert.equal(p.body.length, 2)
    const a = b.articles[0]
    assert.deepEqual([a.title, a.author, a.date], ['How deep is deep enough', 'Ada Pell', '2026-12-12'])
    assert.deepEqual([...new Set(a.body.map(x => x.type))], ['p', 'h2', 'li'])
    assert.equal(b.hours.length, 5); assert.equal(b.contact.phones[0].number, '+441632960123'); assert.equal(b.contact.whatsapp, null)
    assert.deepEqual([b.colours.brand, b.colours.accents], ['#14150f', ['#6b3fd4', '#c9f24d']]); assert.match(b.icon, /icon\.png$/)
    assert.deepEqual(b.sections, { products: 'Seeds', articles: 'Journal' })
    assert.deepEqual(b.pages.map(p => p.title), ['About', 'Delivery'])
    assert.match(b.links.privacy, /\/privacy$/)
    assert.match(b.couldNotRead.map(n => n.what).join('\n'), /not valid JSON on 1 page: \/seeds\/surprise-packet/)
    assert.ok(!seen.includes('/basket'), 'robots.txt closes /basket')
  })
})
test('inspect: the Arabic site is right to left and has WhatsApp', () => open(lab({ arabic: true }), async url => {
  const b = await inspect(url)
  assert.deepEqual([b.site.name, b.site.language, b.site.direction, b.contact.whatsapp, b.icon], ['بذار', 'ar', 'rtl', '441632960145', null])
  assert.equal(b.products.length, 12); assert.equal(b.sections.products, 'البذور')
}))
test('inspect: says what is missing on a bare site', () => open(site({ '/': '<html><title>Bare</title><p>Hello</p>' }), async url => {
  const all = (await inspect(url)).couldNotRead.map(n => n.what).join('\n')
  for (const re of [/No products/, /No articles/, /No opening hours/, /No phone number/, /No link to a privacy policy/, /No square PNG/, /does not say its language/, /No brand colour/]) assert.match(all, re)
}))
test('inspect: refuses a site nobody confirmed, and look-alike names', async () => {
  for (const u of ['https://example.com', 'https://localhost.example.com', 'https://127.0.0.1.example.com']) await assert.rejects(inspect(u), /--owned/)
  await assert.rejects(inspect('ftp://localhost/'), /http/)
})
test('inspect: never follows a redirect or a link to another host', async () => {
  let hits = 0
  await open(createServer((q, r) => { hits++; r.end('<title>Other</title>') }), async other => {
    const away = other.replace('127.0.0.1', 'localhost')
    await open(site({ '/': [302, '', { location: away }] }), url => assert.rejects(inspect(url), /sends visitors to localhost/))
    await open(site({ '/': `<title>A</title><nav><a href="${away}/x">x</a><a href="/jump">y</a></nav><link rel=stylesheet href="${away}/a.css"><link rel=manifest href="${away}/m.json">`, '/jump': [301, '', { location: `${away}/z` }] }), url => inspect(url))
  })
  assert.equal(hits, 0)
})
test('inspect: robots.txt can close the site, and an error there stops everything', async () => {
  await open(site({ '/robots.txt': [200, 'User-agent: Pocketable\nDisallow: /', { 'content-type': 'text/plain' }], '/': 'x' }), url => assert.rejects(inspect(url), /robots\.txt does not allow/))
  await open(site({ '/robots.txt': [503, ''], '/': 'x' }), url => assert.rejects(inspect(url), /answered 503/))
})
test('inspect: stays within the number of pages', () => {
  const seen = []
  return open(lab({ seen }), async url => { const b = await inspect(url, { pages: 8 }); assert.ok(seen.length <= 8, `${seen.length} requests`); assert.match(b.couldNotRead.map(n => n.what).join(), /more pages were seen/) })
})
test('robots: groups, wildcards and the longest rule', () => {
  const r = robots('User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\nCrawl-delay: 2\n\nUser-agent: Other\nDisallow: /')
  assert.deepEqual(['/', '/private/x', '/private/open/a', '/a.pdf', '/a.pdf?x', '/b/c.pdf'].map(r.allowed), [true, false, true, false, true, false])
  assert.equal(r.delay, 2000)
  assert.equal(robots('User-agent: *\nDisallow: /\n\nUser-agent: pocketable\nDisallow:').allowed('/x'), true)
})

const good = (name, more = {}) => ld({ '@type': 'Product', name, offers: { price: 5, priceCurrency: 'EUR', availability: 'InStock' }, ...more })
const notes = b => b.couldNotRead.map(n => `${n.what} ${n.todo}`).join('\n')
test('inspect: one product under two addresses is one product', () => open(site({
  '/': '<title>Shop</title><nav><a href="/collections/all/products/x">X</a><a href="/products/x">X</a><a href="/products/x?variant=3">X red</a></nav>',
  '/collections/all/products/x': `<link rel=canonical href="/products/x">${good('X')}`, '/products/x': `<link rel=canonical href="/products/x">${good('X')}`,
}), async url => {
  const b = await inspect(url)
  assert.deepEqual(b.products.map(p => p.url), [`${url}/products/x`])
}))
test('inspect: About and Contact with og:type article stay pages', () => {
  const page = (t, words) => `<meta property="og:type" content="article"><title>${t} - Dupont</title><main><h1>${t}</h1><p>${words} ${'We bake bread every morning. '.repeat(30)}</p></main>`
  return open(site({ '/': '<title>Dupont</title><nav><a href="/about">About</a><a href="/services">Services</a></nav>', '/about': page('About', 'Us.'), '/services': page('Services', 'All.') }), async url => {
    const b = await inspect(url); assert.equal(b.articles.length, 0); assert.deepEqual(b.pages.map(p => p.title), ['About', 'Services'])
  })
})
test('inspect: a shop of 500 products keeps 500, and a cut is reported', async () => {
  const list = n => ld({ '@type': 'ItemList', itemListElement: Array.from({ length: n }, (_, i) => ({ '@type': 'ListItem', item: { '@type': 'Product', name: `P${i}`, url: `/p/${i}`, offers: { price: i + 1 } } })) })
  await open(site({ '/': list(500) }), async url => { const b = await inspect(url, { pages: 5 }); assert.equal(b.products.length, 500); assert.equal(toContent(b).products.length, 500) })
  await open(site({ '/': list(1200) }), async url => { const b = await inspect(url, { pages: 5 }); assert.equal(b.products.length, 1000); assert.match(notes(b), /too long to read to its end/) })
})
test('inspect: the text of a one-page site is kept', () => open(site({ '/': `<title>Ada Pell, tuner</title><main><h1>Piano tuning</h1><p>${'I tune pianos in the north. '.repeat(10)}</p></main>` }), async url => {
  const b = await inspect(url); assert.equal(b.pages.length, 1); assert.match(b.pages[0].body[0].text, /I tune pianos/)
}))
test('inspect: prices with two meanings are listed', () => open(site({ '/': '<nav><a href="/p/a">A</a><a href="/p/b">B</a></nav>', '/p/a': ld({ '@type': 'Product', name: 'Cup', offers: { price: '10-20' } }) }), async url => {
  const b = await inspect(url); assert.equal(b.products[0].price, null); assert.match(notes(b), /1 price that could mean more than one thing: "10-20" \(Cup\)/)
}))
test('inspect: the name is not the town, and a wrong language code is said', async () => {
  await open(site({ '/': '<html lang="fr_FR"><title>Boulangerie Dupont - Lyon</title><nav><a href="/a">A</a><a href="/b">B</a></nav>', '/a': '<title>Pains - Boulangerie Dupont</title>', '/b': '<title>Lyon - Boulangerie Dupont</title>' }), async url => { const b = await inspect(url); assert.equal(b.site.name, 'Boulangerie Dupont'); assert.equal(b.site.language, 'fr-FR') })
  await open(site({ '/': '<html lang="french!"><title>Home | Acme</title>' }), async url => { const b = await inspect(url); assert.equal(b.site.name, 'Acme'); assert.match(notes(b), /not a language code: "french!"/) })
})
test('inspect: the number of requests is a limit, for style sheets and redirects too', async () => {
  for (const pages of [3, 5, 9]) {
    const seen = []
    await open(lab({ seen }), async url => { const b = await inspect(url, { pages }); assert.ok(seen.length <= pages, `${seen.length} of ${pages}`); assert.equal(b.requests, seen.length); assert.match(notes(b), /limit/) })
  }
})
test('inspect: closed links cost no time', () => open(site({ '/robots.txt': [200, 'User-agent: *\nDisallow: /no\nCrawl-delay: 0.2', { 'content-type': 'text/plain' }], '/': `<nav>${Array.from({ length: 14 }, (_, i) => `<a href="/no/${i}">n${i}</a>`).join('')}</nav>` }), async url => {
  const t = performance.now(), b = await inspect(url)
  assert.match(notes(b), /14 addresses are closed/); assert.ok(performance.now() - t < b.requests * 200 + 900)
}))
test('robots: encoded and plain letters are the same path', () => {
  const r = robots('User-agent: *\nDisallow: /سري/\nDisallow: /%7euser\nDisallow: /caf%c3%a9')
  assert.deepEqual([encodeURI('/سري/a'), '/سري/a', '/~user/x', '/caf%C3%A9', '/open'].map(r.allowed), [false, false, false, false, true])
})
