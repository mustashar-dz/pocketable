import test from 'node:test'
import assert from 'node:assert/strict'
import { lab } from '../lab/server.mjs'
import { inspect } from '../skills/pocketable/scripts/inspect.mjs'
import { itemId, refresh } from '../skills/pocketable/scripts/reader.mjs'
import { toContent } from '../skills/pocketable/scripts/create.mjs'
import { U, ld, open } from './helpers.mjs'

test('refresh: new, changed and removed items', () => open(lab(), async url => {
  const content = toContent(await inspect(url))
  const load = async u => { const r = await fetch(u); return { status: r.status, text: await r.text(), url: r.url } }
  assert.equal((await refresh(content, load)).changed, false, 'the same site gives the same copy')
  const [first] = content.products
  const old = { ...content, products: [{ ...first, price: 1 }, { ...first, id: 'gone', url: `${url}/seeds/gone`, title: 'Gone' }, ...content.products.slice(2)] }
  const r = await refresh(old, load)
  assert.equal(r.changed, true)
  assert.equal(r.content.products.find(p => p.id === first.id).price, first.price)
  assert.ok(!r.content.products.some(p => p.id === 'gone')); assert.ok(r.content.products.some(p => p.id === content.products[1].id))
}))
test('refresh: a broken or empty answer removes nothing', async () => {
  const item = { id: 'a', url: `${U}a`, title: 'A', summary: '', body: [], images: [], source: `${U}list` }
  const content = { site: { url: U }, products: [item], articles: [], hours: [], refresh: [`${U}list`, 'https://evil.example/'] }
  const asked = []
  for (const answer of [{ status: 500, text: '' }, { status: 200, text: '<h1>Be right back</h1>' }, { status: 200, text: ld({ '@type': 'Product', name: 'X', url: '/x' }), url: 'https://evil.example/' }]) assert.deepEqual((await refresh(content, async u => { asked.push(u); return answer })).content.products.map(({ tried, ...i }) => i), [item])
  assert.deepEqual((await refresh(content, async () => { throw new Error('offline') })).content.products.map(({ tried, ...i }) => i), [item])
  assert.ok(!asked.includes('https://evil.example/'))
})

const card = (n, price, more = {}) => ld({ '@type': 'Product', name: `Loaf ${n}`, offers: { price, priceCurrency: 'EUR', availability: 'InStock' }, ...more })
const shop = (n, more = {}) => ({ site: { url: U }, read: '2026-12-01', articles: [], hours: [], refresh: [U], ...more,
  products: Array.from({ length: n }, (_, i) => ({ id: itemId(`${U}p/${i}`), url: `${U}p/${i}`, title: `Loaf ${i}`, summary: '', body: [], images: [], facts: [], price: 1, currency: 'EUR', stock: 'in', from: false, category: null, brand: null, source: `${U}p/${i}`, checked: '2026-12-01' })) })
const at = d => Date.parse(`2026-12-${d}T10:00:00Z`)

test('refresh: products with data only on their own pages take turns, and carry the date of their last check', async () => {
  let c = shop(30)
  const asked = [], load = async u => { asked.push(u); return { status: 200, text: u === U ? '<p>Home</p>' : card(u.split('/').pop(), 2), url: u } }
  c = (await refresh(c, load, { now: at(20) })).content
  assert.equal(c.products.filter(p => p.price === 2).length, 12); assert.equal(c.products.filter(p => p.checked === '2026-12-01').length, 18, 'the others keep their old date')
  for (const d of [21, 22]) c = (await refresh(c, load, { now: at(d) })).content
  assert.ok(c.products.every(p => p.price === 2 && p.checked > '2026-12-19')); assert.equal(new Set(asked.filter(u => u !== U)).size, 30)
  c = (await refresh(c, load, { now: at(23) })).content
  assert.equal(c.products.filter(p => p.checked.startsWith('2026-12-23')).length, 12, 'and the round begins again')
})
test('refresh: a page without an answer neither blocks the others nor counts as checked', async () => {
  let c = shop(14)
  const load = async u => /\/p\/(0|1)$/.test(u) ? { status: 503, text: '' } : { status: 200, text: u === U ? 'x' : card(1, 2), url: u }
  for (const d of [20, 21]) c = (await refresh(c, load, { now: at(d) })).content
  assert.deepEqual(c.products.filter(p => p.checked === '2026-12-01').map(p => p.price), [1, 1]); assert.equal(c.products.filter(p => p.price === 2).length, 12)
})
test('refresh: a list that shows no price does not confirm one, and a page that lost its price removes it', async () => {
  const c = shop(1), id = c.products[0].id, list = ld([0, 1].map(n => ({ '@type': 'Product', name: `Loaf ${n}`, url: `/p/${n}` })))
  const r = await refresh(c, async u => u === U ? { status: 200, text: list, url: u } : { status: 500, text: '' }, { now: at(20) })
  assert.deepEqual([r.content.products[0].price, r.content.products[0].checked], [1, '2026-12-01'])
  const gone = await refresh(c, async u => ({ status: 200, text: ld({ '@type': 'Product', name: 'Loaf 0', offers: { price: '5-9' } }), url: u }), { only: id })
  assert.equal(gone.content.products[0].price, null)
})
test('refresh: a product missing from a list is asked at its own page before it goes', async () => {
  const c = shop(20, { refresh: [`${U}list`] }); for (const p of c.products) p.source = `${U}list`
  const list = `<title>List</title>${ld([0, 1].map(n => ({ '@type': 'Product', name: `Loaf ${n}`, url: `/p/${n}`, offers: { price: 3, priceCurrency: 'EUR', availability: 'InStock' } })))}`
  const load = async u => u.endsWith('/list') ? { status: 200, text: list, url: u } : /\/p\/5$/.test(u) ? { status: 404, text: '' } : /\/p\/6$/.test(u) ? { status: 200, text: '<p>Home</p>', url: U } : { status: 200, text: card(1, 4), url: u }
  const urls = (await refresh(c, load, { pages: 50 })).content.products.map(p => p.url.split('/').pop())
  assert.equal(urls.length, 18); assert.ok(!urls.includes('5') && !urls.includes('6'))
})
test('refresh: two addresses of one product become one', async () => {
  const c = shop(1); c.products[0].url = `${U}collections/all/products/x`; c.products[0].id = itemId(c.products[0].url)
  const was = c.products[0].id, load = async u => ({ status: 200, text: u === U ? 'x' : `<link rel=canonical href="/products/x">${card(1, 2)}`, url: u })
  const [p, ...more] = (await refresh(c, load)).content.products
  assert.equal(more.length, 0); assert.equal(p.url, `${U}products/x`); assert.ok(p.also.includes(was), 'a saved item is still found')
})
test('refresh: one item can be checked alone', async () => {
  const c = shop(5), asked = []
  const r = await refresh(c, async u => { asked.push(u); return { status: 200, text: card(3, 9), url: u } }, { only: c.products[3].id })
  assert.deepEqual(asked, [`${U}p/3`]); assert.deepEqual(r.content.products.map(p => p.price), [1, 1, 1, 9, 1])
})
