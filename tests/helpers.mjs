// Shared by the test files. It has no tests of its own.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { create } from '../skills/pocketable/scripts/create.mjs'
import { encode } from '../skills/pocketable/scripts/png.mjs'

export const root = fileURLToPath(new URL('..', import.meta.url)), template = join(root, 'skills/pocketable/template')
export const temp = () => mkdtempSync(join(tmpdir(), 'pocketable-'))
export const files = (dir, base = '') => readdirSync(join(dir, base), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir, join(base, e.name)) : [join(base, e.name)]).sort()
export const json = (dir, f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
export const blueprint = (more = {}) => ({
  pocketable: 1, inspected: '2026-12-01', site: { url: 'https://bakery.test/', name: 'Bakery', headline: '', description: 'Bread', language: 'en', direction: 'ltr' }, colours: { brand: '#b3261e' }, icon: null,
  products: [1, 2, 3].map(n => ({ id: `p${n}`, url: `https://bakery.test/p/${n}`, title: `Loaf ${n}`, summary: 's', body: [{ type: 'p', text: 'Baked today.' }], images: [`https://bakery.test/${n}.jpg`], price: n, currency: 'EUR', stock: 'in', source: 'https://bakery.test/' })),
  articles: [], pages: [{ id: 'a', url: 'https://bakery.test/about', title: 'About', body: [{ type: 'p', text: 'We bake.' }] }, { id: 'b', url: 'https://bakery.test/team', title: 'Team', body: [{ type: 'p', text: 'Three people.' }] }],
  contact: { phones: [{ number: '+441632960100', label: '+44 1632 960100' }], emails: [] }, hours: [], links: { privacy: 'https://bakery.test/privacy' }, refresh: ['https://bakery.test/'], ...more,
})
export const make = async (b, options) => { const dir = join(temp(), 'app'); const r = await create(b, dir, { pictures: false, ...options }); return { dir, r } }

export const U = 'https://shop.test/'
export async function open(server, fn) {
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  try { return await fn(`http://127.0.0.1:${server.address().port}`) } finally { server.closeAllConnections(); server.close() }
}
export const site = routes => createServer((q, r) => {
  const a = routes[q.url] ?? [404, 'Not found']
  const [status, body, headers = {}] = Array.isArray(a) ? a : [200, a]
  r.writeHead(status, { 'content-type': 'text/html', ...headers }); r.end(body)
})
export const ld = data => `<script type="application/ld+json">${typeof data === 'string' ? data : JSON.stringify(data)}</script>`

export async function clean_() {
  const { dir } = await make(blueprint(), { id: 'com.bakehouse.app' })
  const c = join(dir, 'src/content/content.json'); writeFileSync(c, readFileSync(c, 'utf8').replaceAll('bakery.test', 'www.bakehouse.com'))
  mkdirSync(join(dir, 'store/screenshots'), { recursive: true })
  for (const n of [1, 2]) writeFileSync(join(dir, `store/screenshots/${n}.png`), encode({ width: 1320, height: 2868, pixels: Buffer.alloc(1320 * 2868 * 4) }, { alpha: false }))
  return dir
}
export const edit = (dir, f, fn) => { const d = json(dir, f); fn(d); writeFileSync(join(dir, f), JSON.stringify(d, null, 2)) }
