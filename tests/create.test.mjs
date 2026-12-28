import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { lab } from '../lab/server.mjs'
import { inspect, robots } from '../skills/pocketable/scripts/inspect.mjs'
import { create, kindOf, names, tabsOf, toContent } from '../skills/pocketable/scripts/create.mjs'
import { decode, canvas, encode, info } from '../skills/pocketable/scripts/png.mjs'
import { blueprint, files, json, make, open, root, temp, template } from './helpers.mjs'

test('create: the lab site becomes a complete app', async () => {
  const s = lab(); await new Promise(r => s.listen(0, '127.0.0.1', r))
  try {
    const b = await inspect(`http://127.0.0.1:${s.address().port}`), dir = join(temp(), 'app'), r = await create(b, dir)
    assert.deepEqual(r.tabs, ['index', 'shop', 'journal', 'saved', 'contact']); assert.deepEqual(r.counts, { products: 12, articles: 5, pages: 2 })
    assert.equal(readdirSync(join(dir, 'assets/content')).length, 17)
    const map = readFileSync(join(dir, 'src/content/pictures.ts'), 'utf8')
    for (const f of readdirSync(join(dir, 'assets/content'))) assert.ok(map.includes(`'../../assets/content/${f}'`))
    assert.ok(!existsSync(join(dir, 'src/app/(tabs)/explore.tsx')) && existsSync(join(dir, '.gitignore')) && !existsSync(join(dir, 'gitignore')))
    assert.deepEqual(info(readFileSync(join(dir, 'assets/icon.png'))), { width: 1024, height: 1024, depth: 8, type: 2, interlaced: false, alpha: false })
  } finally { s.closeAllConnections(); s.close() }
})
test('create: the same blueprint gives the same files', async () => {
  const [a, b] = [await make(blueprint()), await make(blueprint())]
  assert.deepEqual(files(a.dir), files(b.dir))
  for (const f of files(a.dir)) assert.ok(readFileSync(join(a.dir, f)).equals(readFileSync(join(b.dir, f))), f)
})
test('create: hostile text is written as data and never reaches a source file', async () => {
  const evil = '"); process.exit(1); //</script>`${1+1}`\u2028\'\\'
  const { dir } = await make(blueprint({
    site: { ...blueprint().site, name: `Bad ${evil}`, description: evil, headline: evil, language: `en"; ${evil}` }, colours: { brand: `#fff;${evil}` }, sections: { products: evil },
    products: [{ id: `../../${evil}`, url: 'https://bakery.test/x', title: evil, category: evil, images: [`javascript:${evil}`, 'https://bakery.test/a.jpg'], body: [{ type: evil, text: evil }], facts: [{ name: evil, value: evil }] }, { id: 'q', url: 'https://evil.example/x', title: 'Away' }],
    contact: { phones: [{ number: evil, label: evil }], emails: [evil], whatsapp: evil, map: `javascript:${evil}`, social: [{ name: 'x', url: 'javascript:1' }] }, links: { privacy: 'javascript:1' }, refresh: ['https://evil.example/', 'file:///etc/passwd'],
  }))
  for (const f of files(dir)) if (/\.(tsx?|js)$/.test(f)) {
    const text = readFileSync(join(dir, f), 'utf8')
    assert.ok(!text.includes('process.exit(1)'), f)
    if (f !== 'src/content/pictures.ts') assert.equal(text, readFileSync(f === 'src/content/reader.js' ? join(root, 'skills/pocketable/scripts/reader.mjs') : join(template, f), 'utf8'), f)
  }
  const c = json(dir, 'src/content/content.json'), app = json(dir, 'app.json').expo
  assert.equal(c.products.length, 1); assert.match(c.products[0].id, /^\w+$/); assert.deepEqual(c.products[0].images, ['https://bakery.test/a.jpg']); assert.equal(c.products[0].body[0].type, 'p')
  assert.deepEqual([c.contact.phones, c.contact.emails, c.contact.whatsapp, c.contact.map, c.contact.social, c.links.privacy, c.refresh, c.site.language], [[], [], null, null, [], null, [], 'en'])
  assert.match(app.slug, /^[a-z\d-]+$/); assert.match(app.scheme, /^[a-z][a-z\d]*$/); assert.match(json(dir, 'package.json').name, /^[a-z\d-]+$/)
})
test('create: configuration asks for no permission and follows the language', async () => {
  const app = json((await make(blueprint())).dir, 'app.json').expo
  assert.deepEqual([app.ios.bundleIdentifier, app.android.package, app.android.permissions, app.version], ['test.bakery.app', 'test.bakery.app', [], '1.0.0'].map((x, i) => i < 2 ? 'com.example.bakery' : x))
  const rtl = json((await make(blueprint({ site: { ...blueprint().site, name: 'مخبز', language: 'ar', direction: 'rtl' } }), { id: 'org.bakery.app' })).dir, 'app.json').expo
  assert.equal(rtl.ios.bundleIdentifier, 'org.bakery.app'); assert.deepEqual(rtl.plugins.find(p => p[0] === 'expo-localization')[1], { supportsRTL: true, forcesRTL: true }); assert.equal(rtl.slug, 'app')
})
test('create: identifiers and tabs', () => {
  const c = (url, name = 'A') => ({ site: { url, name } })
  assert.equal(names(c('https://www.my-shop.co.uk/')).id, 'uk.co.myshop.app'); assert.equal(names(c('https://4bakers.org/')).id, 'org.a4bakers.app')
  for (const id of ['x', 'com.a-b', 'com..x', '1.a.b', 'com.a; rm']) assert.throws(() => names(c('https://a.org/'), id), /--id/)
  assert.deepEqual(tabsOf({ products: [1], articles: [1], pages: [1] }), ['index', 'shop', 'journal', 'saved', 'contact'])
  assert.deepEqual(tabsOf({ products: [], articles: [], pages: [1] }), ['index', 'explore', 'saved', 'contact'])
})
test('create: refuses a folder in use and a file that is not a blueprint', async () => {
  const dir = temp(); writeFileSync(join(dir, 'x'), '')
  await assert.rejects(create(blueprint(), dir), /not empty/); assert.throws(() => toContent({}), /not a blueprint/); assert.throws(() => toContent({ pocketable: 1, site: { url: 'javascript:1', name: 'x' } }), /site\.url/)
  assert.equal(kindOf(Buffer.from(`<svg onload="alert(1)">${' '.repeat(40)}`)), null)
})
test('create: an icon file next to the blueprint is used', async () => {
  const base = temp(); writeFileSync(join(base, 'mine.png'), encode(canvas(600, '#0044cc')))
  const { dir, r } = await make(blueprint({ icon: 'mine.png' }), { base })
  assert.deepEqual([...decode(readFileSync(join(dir, 'assets/icon.png'))).pixels.subarray(0, 4)], [0, 0x44, 0xcc, 255]); assert.ok(!r.notes.join().includes('Letter icon'))
  assert.match((await make(blueprint({ icon: 'none.png' }), { base })).r.notes.join(), /not used: ENOENT.*letter icon/i)
})
test('texts: every language has every word and every placeholder', () => {
  const dir = join(template, 'src/text'), en = json(dir, 'en.json')
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) for (const [k, v] of Object.entries(en)) assert.deepEqual((json(dir, f)[k] ?? '').match(/\{\w+\}/g)?.sort(), v.match(/\{\w+\}/g)?.sort(), `${f} ${k}`)
})

const png = () => encode(canvas(40, '#14150f'))
test('create: robots.txt closes pictures too', async () => {
  const seen = [], serve = robots => createServer((q, r) => { seen.push(q.url); if (q.url === '/robots.txt') { r.writeHead(robots ? 200 : 500, { 'content-type': 'text/plain' }); return r.end(robots) } r.end(png()) })
  const b = url => blueprint({ site: { ...blueprint().site, url }, products: ['private/a', 'open/b'].map((p, i) => ({ id: `p${i}`, url: `${url}/p/${i}`, title: `P${i}`, images: [`${url}/${p}.png`] })) })
  await open(serve('User-agent: *\nDisallow: /private'), async url => { const { dir, r } = await make(b(url), { pictures: true }); assert.equal(readdirSync(join(dir, 'assets/content')).length, 1); assert.match(r.notes.join('\n'), /1 pictures were not downloaded: robots\.txt/) })
  assert.ok(!seen.includes('/private/a.png'))
  await open(serve(''), async url => { const { dir, r } = await make(b(url), { pictures: true }); assert.equal(readdirSync(join(dir, 'assets/content')).length, 0); assert.match(r.notes.join('\n'), /2 pictures were not downloaded: robots\.txt answered 500/) })
})
test('create: pictures on another host are counted, and downloaded only when it is named', async () => {
  let hits = 0
  await open(createServer((q, r) => { if (q.url === '/robots.txt') { r.writeHead(404); return r.end() } hits++; r.end(png()) }), async cdn => {
    const { host } = new URL(cdn), b = blueprint({ products: [{ id: 'a', url: 'https://bakery.test/a', title: 'A', images: [`${cdn}/a.png`] }] })
    const no = await make(b, { pictures: true }); assert.equal(hits, 0); assert.ok(no.r.notes.some(n => n.includes(`1 pictures are on ${host}`) && n.includes(`--pictures-from ${host}`)))
    const yes = await make(b, { pictures: true, from: [host] }); assert.equal(hits, 1); assert.equal(readdirSync(join(yes.dir, 'assets/content')).length, 1)
  })
})
test('create: what is left out is said', async () => {
  const p = blueprint().products[0], { r } = await make(blueprint({ products: [...Array.from({ length: 1004 }, (_, i) => ({ ...p, id: `p${i}` })), { ...p, id: 'x', price: '10-20' }] }))
  assert.equal(r.counts.products, 1000); assert.match(r.notes.join('\n'), /5 of 1005 products were left out/); assert.match(r.notes.join('\n'), /1 prices are not clear.*"10-20"/)
})
test('create: every item carries the day it was read', () => {
  const c = toContent(blueprint({ site: { ...blueprint().site, language: 'fr_FR' } })); assert.ok(c.products.every(p => p.checked === '2026-12-01')); assert.equal(c.site.language, 'fr-FR')
})
test('create: no word of the Java language in an identifier', () => {
  const id = (url, given) => names({ site: { url, name: 'A' } }, given).id
  assert.equal(id('https://tienda.com.do/'), 'ado.com.tienda.app'); assert.equal(id('https://new.org/'), 'org.anew.app'); assert.equal(id('https://shop.co.in/'), 'ain.co.shop.app'); assert.equal(id('https://1.2go.is/'), 'ais.a2go.a1.app')
  for (const x of ['com.new.app', 'do.shop.app', 'com.Class.app']) assert.throws(() => id('https://a.org/', x), /Java/)
})
test('app: web tab bar names its source', () => {
  assert.match(readFileSync(join(template, 'src/components/app-tabs.web.tsx'), 'utf8'), /650 Industries/); assert.match(readFileSync(join(template, 'THIRD_PARTY.txt'), 'utf8'), /Permission is hereby granted/)
})
