#!/usr/bin/env node
// Reads a website you own, slowly and by its own rules, and writes down what an app could show.
import { existsSync, realpathSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { byDate, clean, isFeed, itemId, LIMIT, mergeItem, readFeed, readPage, safeUrl, sameSite } from './reader.mjs'
import { brandColours, brandOf, parseColour } from './colour.mjs'
import { info } from './png.mjs'

const HELP = `Usage: inspect.mjs <url> --owned [--out blueprint.json] [--force] [--pages 40] [--delay 500] [--json]

  --owned    confirm that you own the site or have written permission (not needed for localhost)
  --out      where to write the result, blueprint.json by default
  --force    replace that file if it exists. Without it, your corrections are safe
  --pages    how many requests to send at most, style sheets and robots.txt included. From 3 to 200
  --delay    milliseconds between two requests. The site can ask for more in robots.txt
  --json     print the result instead of writing a file

Exit code: 0 content found, 1 not enough for an app, 2 could not run.`

export const AGENT = 'Pocketable'
const SENT = 'Pocketable/1.0 (+https://github.com/mustashar-dz/pocketable)'
const isLocal = h => /^(localhost|127(\.\d+){3}|\[::1\]|.+\.localhost|.+\.test)$/i.test(h)
const wait = ms => new Promise(r => setTimeout(r, ms))

/* ---------- robots.txt ---------- */

/** Returns { allowed(path), delay, sitemaps } for our name, by the rules of RFC 9309. */
export function robots(text, agent = AGENT) {
  const groups = [], sitemaps = []
  let names = [], open = false
  for (const line of String(text).slice(0, 500000).split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*(?:#.*)?$/i.exec(line)
    if (!m) continue
    const key = m[1].toLowerCase(), value = m[2]
    if (key === 'sitemap') sitemaps.push(value)
    else if (key === 'user-agent') { if (!open) { names = []; open = true; groups.push({ names, rules: [], delay: 0 }) } names.push(value.toLowerCase()) }
    else if (groups.length) { open = false; const g = groups[groups.length - 1]; if (key === 'allow' || key === 'disallow') { if (value) g.rules.push({ allow: key === 'allow', path: plainPath(value) }) } else if (key === 'crawl-delay') g.delay = Number(value) || 0 }
  }
  const me = agent.toLowerCase()
  let mine = groups.filter(g => g.names.includes(me))
  if (!mine.length) mine = groups.filter(g => g.names.includes('*'))
  const rules = mine.flatMap(g => g.rules)
  return {
    sitemaps, delay: Math.max(0, ...mine.map(g => g.delay)) * 1000,
    allowed(path) {
      path = plainPath(path)
      let best = null
      for (const r of rules) if (matches(r.path, path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r
      return !best || best.allow
    },
  }
}
// "/سري", "/%D8%B3%D8%B1%D9%8A" and "/%d8%b3..." are the same path, so both sides are written in one way before they are compared.
const plainPath = s => s.replace(/%([\da-f]{2})/gi, (all, h) => { const c = String.fromCharCode(parseInt(h, 16)); return /[\w.~-]/.test(c) ? c : all.toUpperCase() }).replace(/[^\x21-\x7e]+/g, x => { try { return encodeURIComponent(x) } catch { return x } })
// "*" and a final "$" without turning the rule into a regular expression, so a strange rule cannot make it slow.
function matches(rule, path) {
  const end = rule.endsWith('$'), parts = (end ? rule.slice(0, -1) : rule).split('*')
  if (!path.startsWith(parts[0])) return false
  let at = parts[0].length
  for (let i = 1; i < parts.length; i++) {
    const last = i === parts.length - 1
    if (last && end) return path.length - parts[i].length >= at && path.endsWith(parts[i])
    const k = path.indexOf(parts[i], at)
    if (k < 0) return false
    at = k + parts[i].length
  }
  return !end || at === path.length
}

/* ---------- requests ---------- */

async function body(r, limit) {
  const parts = []
  let size = 0
  if (r.body) for await (const c of r.body) { parts.push(c); size += c.length; if (size > limit) break }
  return Buffer.concat(parts).subarray(0, limit)
}
function toText(buffer, type) {
  const name = /charset=["']?([\w-]+)/i.exec(type)?.[1] || /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(buffer.toString('latin1', 0, 2048))?.[1] || 'utf-8'
  try { return new TextDecoder(name).decode(buffer) } catch { return buffer.toString('utf8') }
}

/** One GET inside the site. Redirects are followed by hand and never to another host. `before` runs before each request, and may refuse it. */
export async function get(url, start, { limit = 3e6, allowed = () => true, before } = {}) {
  let at = url
  for (let i = 0; i < 6; i++) {
    if (!sameSite(at, start)) return { status: 0, away: new URL(at).hostname, url: at }
    const u = new URL(at)
    if (!allowed(u.pathname + u.search)) return { status: 0, refused: true, url: at }
    if (before && await before() === false) return { status: 0, over: true, url: at }
    const r = await fetch(at, { redirect: 'manual', headers: { 'user-agent': SENT, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' }, signal: AbortSignal.timeout(15000) })
    const to = r.status >= 300 && r.status < 400 && r.headers.get('location')
    if (to) { await r.body?.cancel(); at = safeUrl(to, at) || 'http://invalid.example/'; continue }
    const type = r.headers.get('content-type') || ''
    const bytes = await body(r, limit)
    return { status: r.status, url: at, type, bytes, cut: bytes.length >= limit, text: /image\/(?!svg)|font|octet-stream|pdf|zip|video|audio/i.test(type) ? '' : toText(bytes, type) }
  }
  return { status: 0, url: at, loop: true }
}

/** Reads robots.txt. `ask` is get(), or a function around it. Throws when the rules cannot be known. */
export async function rulesOf(start, ask = get) {
  start = new URL(start)
  const r = await ask(new URL('/robots.txt', start).href, start.href, { limit: 500000 })
  if (r.error) throw new Error(`${start.host} does not answer (${r.error})`)
  if (r.away) throw new Error(`The site sends visitors to ${r.away}. Inspect that address if it is yours too`)
  if (r.status >= 500 || r.status === 429) throw new Error(`robots.txt answered ${r.status}. The rules of the site are unknown, so nothing was read. Try again later`)
  const rule = robots(r.status === 200 && !/<html/i.test(r.text) ? r.text : '')
  if (rule.delay > 10000) throw new Error(`robots.txt asks for ${rule.delay / 1000} seconds between two requests. Allow "${AGENT}" in robots.txt with a shorter Crawl-delay`)
  return rule
}

/* ---------- which pages ---------- */

const NEVER = /\/(cart|basket|checkout|panier|login|log-in|signin|sign-in|register|logout|my-account|account|wp-admin|wp-login\.php|wp-json|search|tag|tags|author|admin|cdn-cgi)(\/|$|\?)|[?&](add-to-cart|replytocom|s|orderby|filter|sort|variant)=|\/page\/\d+/i
const PRODUCT = /\/(products?|produits?|productos?|produkte?|items?|shop|store|boutique|tienda|seeds|p|dp)\/[^/]+/i
const ARTICLE = /\/(blog|news|journal|articles?|posts?|stories|story|insights|magazine|actualites|noticias)\/[^/]+|\/20\d\d\/\d\d\//i
const LISTS = /\/(products|produits|productos|shop|store|boutique|tienda|collections?|categor(y|ies)|product-category|menu|blog|news|journal|articles|posts|stories|actualites|noticias)(\/[^/]+)?\/?$/i
const PRIVACY = /privacy|confidentialit|datenschutz|privacidad|privacidade|خصوصي|פרטיות|حریم[\s-]خصوصی|رازداری/i
const TERMS = /\bterms\b|conditions|\bcgv\b|\bcgu\b|\bagb\b|الشروط|תנאי|شرایط/i
const INFO = /about|a-propos|contact|visit|find-us|delivery|shipping|livraison|faq|services?|من-نحن|اتصل|تواصل/i
const CONTACT = /contact|visit|find-us|impressum|اتصل|تواصل|צור-קשר/i
const match = (re, l) => { let path = l.url; try { path = decodeURIComponent(new URL(l.url).pathname) } catch {} return re.test(path) || re.test(l.title || '') }
const RTL = /^(ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i

export async function inspect(address, { owned = false, pages = 40, delay = 500, now = new Date() } = {}) {
  const start = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`)
  if (!/^https?:$/.test(start.protocol)) throw new Error('Give an http or https address')
  if (!isLocal(start.hostname) && !owned) throw new Error(`Add --owned to confirm that you own ${start.hostname} or have written permission`)
  pages = Math.max(3, Math.min(200, Number(pages) || 40))
  delay = Math.max(0, Number(delay) || 0)

  const notes = [], note = (what, todo) => { if (!notes.some(n => n.what === what)) notes.push({ what, todo }) }
  let requests = 0, rule = robots(''), last = 0, over = false
  const blocked = []
  const before = async () => {
    if (requests >= pages) { over = true; return false }
    const pause = last + Math.max(isLocal(start.hostname) ? 0 : delay, rule.delay) - Date.now()
    if (requests && pause > 0) await wait(pause)
    requests++; last = Date.now()
  }
  const load = async (url, options = {}) => {
    try { return await get(url, start.href, { allowed: rule.allowed, before, ...options }) } catch (e) { return { status: 0, url, error: e.cause?.code || e.message } } finally { last = Date.now() }
  }
  rule = await rulesOf(start, (url, _, options) => load(url, { allowed: () => true, ...options }))

  const first = await load(start.href)
  if (first.away) throw new Error(`The site sends visitors to ${first.away}. Inspect that address if it is yours too`)
  if (first.refused) throw new Error(`robots.txt does not allow ${start.pathname}. Add "User-agent: ${AGENT}" and "Allow: /" to it if you want this tool to read your site`)
  if (first.status !== 200) throw new Error(`${start.href} answered ${first.error || first.status || 'with too many redirects'}`)
  const home = readPage(first.text, first.url)
  const origin = new URL(first.url).origin

  const read = new Map([[home.url, home]])
  const products = new Map(), articles = new Map(), feeds = [], lists = new Map()
  const alias = new Map(), unread = [], long = []
  let cut = 0
  const keep = (map, items, source, isList) => {
    if (isList) lists.set(source, (lists.get(source) || 0) + items.length)
    for (const i of items) {
      const id = alias.get(i.id) || i.id
      let old = map.get(id)
      // Other addresses of the same item: what was found under them belongs here too.
      for (const a of i.also || []) { const k = alias.get(a) || a; if (k !== id && map.has(k)) { old = mergeItem(map.get(k), old || {}); map.delete(k) } alias.set(a, id) }
      const one = mergeItem(old, i)
      one.id = id
      if (old && !i.also) one.url = old.url
      one.source = old && (lists.has(old.source) || !isList) ? old.source : i.source
      map.set(id, one)
      if (i.body.length >= LIMIT.blocks) long.push(i.url)
    }
  }
  const mine = (p, l) => l.length > 1 && !l.some(i => i.also)
  const take = p => { cut += p.cut; keep(products, p.products, p.url, mine(p, p.products)); keep(articles, p.articles, p.url, mine(p, p.articles)) }
  take(home)

  // Style sheets and the manifest say more about the colours and icons than the page does.
  let css = home.css, manifest = {}
  for (const s of home.stylesheets.filter(s => sameSite(s, start.href)).slice(0, 3)) { const x = await load(s, { limit: 1.5e6 }); if (x.status === 200) css += `\n${x.text}` }
  if (home.manifest && sameSite(home.manifest, start.href)) { const x = await load(home.manifest, { limit: 200000 }); try { const m = JSON.parse(x.text); if (m && typeof m === 'object' && !Array.isArray(m)) manifest = m } catch {} }

  // Feeds: the declared ones, else the two usual addresses.
  for (const f of home.feeds.length ? home.feeds.filter(f => !/comments/i.test(f)).slice(0, 2) : ['/feed/', '/rss.xml'].map(p => new URL(p, origin).href)) {
    const x = await load(f)
    if (x.status === 200 && isFeed(x.text)) { const items = readFeed(x.text, x.url); if (items.length) { feeds.push(f); keep(articles, items.map(i => ({ ...i, source: f })), f, true) } if (!home.feeds.length) break }
  }

  // Other languages of the same site are other apps. Stay in one.
  const elsewhere = new Set(), folders = []
  const other = p => { for (const a of p.alternates) if (a.language.slice(0, 2).toLowerCase() !== (home.language || 'en').slice(0, 2).toLowerCase() && a.language !== 'x-default' && sameSite(a.url, start.href)) { elsewhere.add(a.url); const path = new URL(a.url).pathname; if (/^\/[a-z]{2}(-[a-z]{2})?\/$/i.test(path)) folders.push(path) } }
  other(home)

  const queue = new Map()
  const add = (l, base) => {
    if (!sameSite(l.url, start.href)) return
    const u = new URL(l.url), path = u.pathname + u.search
    if (read.has(l.url) || elsewhere.has(l.url) || folders.some(f => u.pathname.startsWith(f) && !new URL(home.url).pathname.startsWith(f)) || NEVER.test(path) || /\.(xml|json|txt|css|js|jpe?g|png|pdf)$/i.test(u.pathname)) return
    const score = base + (match(PRIVACY, l) ? 60 : match(TERMS, l) ? 5 : match(INFO, l) ? 45 : LISTS.test(u.pathname) ? 40 : PRODUCT.test(u.pathname) ? 25 : ARTICLE.test(u.pathname) ? 20 : 0)
    if (!queue.has(l.url) || queue.get(l.url).score < score) queue.set(l.url, { ...l, score })
  }
  const spread = p => { for (const m of p.menu) add(m, p === home ? 50 : 5); for (const l of p.links) add(l, p === home ? 10 : 5) }
  spread(home)
  const maps = (rule.sitemaps.length ? rule.sitemaps : [new URL('/sitemap.xml', origin).href]).map(m => safeUrl(m, origin)).filter(m => m && sameSite(m, start.href))
  for (let i = 0; i < maps.length && i < 4; i++) {
    const x = await load(maps[i])
    if (x.status !== 200) continue
    const locs = [...x.text.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]{1,2000})/gi)].map(m => safeUrl(m[1], maps[i])).filter(Boolean).slice(0, 5000)
    if (/<sitemapindex/i.test(x.text.slice(0, 3000))) maps.push(...locs.filter(l => sameSite(l, start.href) && /product|post|page|article|blog/i.test(l) && !/image|author|tag/i.test(l)))
    else for (const l of locs) add({ url: l, title: '' }, 0)
  }

  const wanted = u => !articles.get(alias.get(itemId(u)) || itemId(u))?.body.length
  let failed = 0, foreign = 0
  while (queue.size && requests < Math.max(pages - 3, 3)) {
    const next = [...queue.values()].reduce((a, b) => b.score > a.score ? b : a)
    queue.delete(next.url)
    if (!wanted(next.url)) continue
    const x = await load(next.url)
    if (x.refused) { blocked.push(next.url); continue }
    if (x.over) { queue.set(next.url, next); break }
    if (x.away) continue
    if (x.cut) long.push(x.url)
    if (x.status !== 200 || !/html/i.test(x.type)) { failed++; continue }
    const p = readPage(x.text, x.url)
    if (read.has(p.url)) continue
    // A page in another language belongs to another app. Learn how its address is marked, so its sisters are not asked for.
    const speaks = p.language.slice(0, 2).toLowerCase()
    if (speaks && home.language && speaks !== home.language.slice(0, 2).toLowerCase()) {
      const mark = new RegExp(`[-_/]${speaks.replace(/[^a-z]/g, '')}(?=[./]|$)`, 'i').exec(new URL(p.url).pathname)
      if (mark) for (const u of queue.keys()) if (new RegExp(`[-_/]${speaks}(?=[./]|$)`, 'i').test(new URL(u).pathname)) queue.delete(u)
      foreign++
      continue
    }
    p.menuTitle = next.title
    read.set(p.url, p)
    other(p)
    take(p)
    spread(p)
  }

  /* ---------- put it together ---------- */

  const all = [...read.values()]
  const words = home.blocks.map(b => b.text || '').join(' ')
  const arabic = (words.match(/[\u0590-\u06ff]/g) || []).length > words.length * 0.3
  const spoken = /^[a-z]{2,3}(-[a-z\d]{2,8})*$/i.test(home.language), language = spoken ? home.language : arabic ? 'ar' : 'en'
  if (!spoken) note(home.language ? `The language of the page is not a language code: "${home.language}"` : 'The page does not say its language', `"${language}" was assumed. Correct "language" in the blueprint if it is wrong`)
  const contact = { phones: [], emails: [], address: null, map: null, whatsapp: null, social: [] }
  let hours = []
  for (const p of all) {
    const c = p.contact
    for (const x of c.phones) if (contact.phones.length < 3 && !contact.phones.some(y => y.number.slice(-8) === x.number.slice(-8))) contact.phones.push(x)
    for (const x of c.emails) if (contact.emails.length < 3 && !contact.emails.includes(x)) contact.emails.push(x)
    for (const x of c.social) if (contact.social.length < 8 && !contact.social.some(y => y.name === x.name)) contact.social.push(x)
    contact.address ||= c.address; contact.map ||= c.map; contact.whatsapp ||= c.whatsapp
    if (!hours.length) hours = p.hours
  }
  const business = all.find(p => p.business?.name)?.business
  // "Home | Acme" and "Acme - Lyon": the name is the part that the address or the other pages repeat.
  const parts = t => t.split(/\s+[|–—·-]\s+|:\s+/).map(x => x.trim()).filter(Boolean)
  const letters = t => t.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), host = letters(start.hostname.replace(/^www\.|\.[a-z]+$/g, ''))
  const worth = (t, i) => (all.filter(p => p !== home && parts(p.title).includes(t)).length ? 4 : 0) + (host.length > 2 && letters(t).length > 2 && (letters(t).includes(host) || host.includes(letters(t))) ? 3 : 0) - (/^(home|homepage|welcome|accueil|bienvenue|inicio|startseite|الرئيسية|صفحه اصلی|דף הבית)$/i.test(t) ? 9 : 0) - i * 0.1
  const best = parts(home.title).map((t, i) => [t, worth(t, i)]).sort((a, b) => b[1] - a[1])[0]?.[0]
  const short = t => t && t.length > 30 ? parts(t)[0] : t
  const name = clean(short(home.siteName) || short(business?.name) || (typeof manifest.name === 'string' && short(manifest.name)) || best || start.hostname, 60)

  const titles = new Set([...products.values(), ...articles.values()].map(i => i.title))
  const itemUrls = new Set([...products.values(), ...articles.values()].map(i => i.url))
  const known = u => { const id = alias.get(itemId(u)) || itemId(u); return products.has(id) || articles.has(id) }
  const links = { privacy: null, terms: null }
  for (const p of all) for (const l of p.links) { if (!links.privacy && match(PRIVACY, l)) links.privacy = l.url; if (!links.terms && match(TERMS, l)) links.terms = l.url }
  const place = p => home.menu.findIndex(m => m.url === p.url), inMenu = p => home.menu[place(p)]?.title, rank = p => (place(p) + 100) % 100
  const info_ = all.filter(p => p !== home && !itemUrls.has(p.url) && !known(p.url) && p.products.length < 2 && p.articles.length < 2 && p.url !== links.privacy && p.url !== links.terms)
  const asText = p => ({ id: p.url, url: p.url, title: inMenu(p) || p.heading || p.menuTitle || p.title.split(/\s+[|–—]\s+/)[0], heading: p.heading, summary: p.description, image: p.image && p.image !== home.image ? p.image : null, body: p.blocks.filter(b => b.type === 'img' || (b.text !== p.heading && b.text !== inMenu(p))) })
  let texts = info_.map(asText)
    .sort((a, b) => rank(a) - rank(b))
    // A page that only lists items, or only repeats the address, already has its own screen.
    .filter(p => p.body.filter(b => titles.has(b.text)).length < 3 && !(CONTACT.test(p.url) && p.body.reduce((n, b) => n + (b.text || '').length, 0) < 600))
    .filter(p => p.title && p.body.reduce((n, b) => n + (b.type === 'img' ? 0 : b.text.length), 0) >= 60)
  // On a site of one page, the text of that page is the content.
  if (texts.length < 2 && home.products.length < 2 && home.articles.length < 2) {
    const one = asText(home), size = one.body.reduce((n, b) => n + (b.type === 'img' ? 0 : b.text.length), 0)
    if (size >= 60) texts = [{ ...one, title: clean(home.heading || name, 120), image: home.image }, ...texts]
  }
  const pagesFound = texts.length
  texts = texts.slice(0, 40)
  // The site's own words for its shop and its journal become the names of the tabs.
  const called = items => {
    const urls = [...items.values()].map(i => new URL(i.url).pathname)
    const hit = home.menu.map(m => ({ ...m, path: new URL(m.url).pathname.replace(/\/$/, '') })).filter(m => m.path && (lists.has(m.url) || urls.filter(u => u.startsWith(`${m.path}/`)).length > urls.length / 2) && [...items.values()].some(i => i.source === m.url || i.url.startsWith(`${m.url.replace(/\/$/, '')}/`)))
    return hit.length && hit[0].title.length <= 18 ? hit[0].title : null
  }
  const sections = { products: called(products), articles: called(articles) }
  // Lines that repeat on several pages are banners and calls to action, not the text of the page.
  const often = new Map()
  for (const t of texts) for (const k of new Set(t.body.map(b => b.type + (b.url || b.text)))) often.set(k, (often.get(k) || 0) + 1)
  for (const t of texts) if (texts.length > 3) { const own = t.body.filter(b => often.get(b.type + (b.url || b.text)) < 3); if (own.length > 1) t.body = own }

  const theme = parseColour(home.themeColour) ? home.themeColour : typeof manifest.theme_color === 'string' ? manifest.theme_color : ''
  const colours = brandColours(css, theme)
  if (!colours.length && !parseColour(theme)) note('No brand colour in the style sheets', 'A dark neutral is used. Set "colours.brand" in the blueprint to your own')

  // Icons: ask only for the ones that can be large enough, and measure them.
  const icons = []
  const candidates = [...(Array.isArray(manifest.icons) ? manifest.icons : []).slice(0, 12).map(i => ({ url: safeUrl(i?.src, home.manifest || origin), size: parseInt(i?.sizes) || 0, mask: /maskable/.test(i?.purpose || '') })), ...home.icons, ...(business?.logo ? [{ url: business.logo, size: 1 }] : [])]
    .filter((c, i, l) => c.url && l.findIndex(x => x.url === c.url) === i && !/\.(ico|svg)(\?|$)/i.test(c.url)).sort((a, b) => (b.size || 0) - (a.size || 0)).slice(0, 4)
  for (const c of candidates) {
    if (!sameSite(c.url, start.href)) { icons.push({ url: c.url, width: null, height: null, usable: false, why: 'on another host' }); continue }
    const x = await load(c.url, { limit: 4e6 }), i = x.bytes && info(x.bytes)
    if (!i) continue
    const usable = i.width === i.height && i.width >= 512 && i.depth === 8 && !i.interlaced
    icons.push({ url: c.url, width: i.width, height: i.height, usable, ...(usable ? {} : { why: i.width !== i.height ? 'not square' : i.width < 512 ? 'smaller than 512 pixels' : 'a kind of PNG that is not supported' }) })
    if (usable) break
  }

  /* ---------- what is missing ---------- */

  const broken = all.filter(p => p.broken)
  if (broken.length) note(`Structured data that is not valid JSON on ${broken.length} ${broken.length === 1 ? 'page' : 'pages'}: ${broken.slice(0, 3).map(p => new URL(p.url).pathname).join(', ')}`, 'Repair the JSON-LD on the site, or add these items to the blueprint by hand')
  const some = l => `${l.slice(0, 3).map(u => { try { return decodeURIComponent(new URL(u).pathname) } catch { return u } }).join(', ')}${l.length > 3 ? ' and others' : ''}`
  for (const p of products.values()) if (p.priceText) unread.push(p)
  if (unread.length) note(`${unread.length} ${unread.length === 1 ? 'price' : 'prices'} that could mean more than one thing: ${unread.slice(0, 3).map(p => `"${p.priceText}" (${p.title})`).join(', ')}`, 'They are left empty. Write "price" and "currency" in the blueprint, and correct the structured data of the site')
  if (cut) note('Structured data that is too long to read to its end', `At most ${LIMIT.items} items of one page are read. Compare the number of products with your shop`)
  if (long.length) note(`Text that was cut because it is very long: ${some([...new Set(long)])}`, 'The app ends it early. Read the end of these pages, and shorten or split them')
  const dateless = info_.filter(p => ARTICLE.test(new URL(p.url).pathname))
  if (dateless.length) note(`${dateless.length} pages look like articles but carry no date or Article data: ${some(dateless.map(p => p.url))}`, 'They are kept as plain pages. Add Article data (JSON-LD) or article:published_time to the site')
  const micro = all.filter(p => p.microdata && !p.products.length && !p.articles.length)
  if (micro.length) note(`Microdata (itemprop) on ${micro.length} pages`, 'This tool reads JSON-LD, Open Graph and feeds. Switch your theme or SEO plugin to JSON-LD')
  const silent = info_.filter(p => PRODUCT.test(new URL(p.url).pathname) && !p.products.length && !p.broken && !LISTS.test(new URL(p.url).pathname))
  if (silent.length) note(`${silent.length} pages look like products but carry no product data, for example ${new URL(silent[0].url).pathname}`, 'They are kept as plain pages. Add Product data (JSON-LD) to the site to get names, prices and stock')
  if (words.length < 200 && /<script/i.test(first.text)) note('The home page has almost no text before JavaScript runs', 'This tool does not run JavaScript. Turn on server rendering, or fill the blueprint by hand')
  if (blocked.length) note(`${blocked.length} addresses are closed by robots.txt`, `Add "User-agent: ${AGENT}" with "Allow: /" if the app needs them`)
  if (foreign || elsewhere.size) note('Pages in other languages', 'One app is made for one language. Inspect the address of the other language for a second app')
  if (failed) note(`${failed} addresses did not answer with a page`, 'Check for dead links on the site')
  const left = [...queue.values()].filter(q => q.score >= 20).length
  if (left || over) note(left ? `${left} more pages were seen but not read: the limit is ${pages} requests` : `The limit of ${pages} requests was reached before everything was read`, pages < 200 ? `Run again with --pages ${Math.min(200, pages + left + 10)} and another --out, or with --force to replace the blueprint` : '200 is the highest. Add what is missing to the blueprint by hand')
  if (maps.length > 4) note(`${maps.length - 4} more sitemaps were not read`, 'Compare the numbers above with your site')
  for (const [k, n] of [['products', products.size], ['articles', articles.size]]) if (n > LIMIT.items) note(`${n - LIMIT.items} of ${n} ${k} were left out`, `An app made here holds ${LIMIT.items} at most. A larger shop needs an app that asks its server`)
  if (pagesFound > 40) note(`${pagesFound - 40} of ${pagesFound} pages were left out`, 'The app holds 40. Remove what nobody needs on a phone')
  if (!products.size) note('No products with structured data', 'Fine if you sell nothing. Otherwise add Product JSON-LD to the site')
  const noPrice = [...products.values()].filter(p => p.price === null).length
  if (noPrice) note(`${noPrice} products have no price`, 'The app shows them without a price')
  if (!articles.size) note('No articles or feed', 'Fine if you publish nothing')
  if (!hours.length) note('No opening hours', 'Add openingHoursSpecification to the site, or "hours" to the blueprint')
  if (!contact.phones.length && !contact.emails.length) note('No phone number or email address', 'Add one to the blueprint. Both stores ask for a way to reach you')
  if (!links.privacy) note('No link to a privacy policy', 'Both stores require one. Publish it, then set "links.privacy" in the blueprint')
  if (!icons.some(i => i.usable)) note('No square PNG icon of 512 pixels or more', 'A letter icon is drawn. For your own, set "icon" in the blueprint to a PNG file next to it')
  note('Anything behind a login, in a form, in a PDF or a video', 'Decide with the owner whether the app needs it')

  // What the app reads at each update. The other items are read from their own pages, a few at a time.
  const shared = [...new Set([...feeds, ...[...lists].filter(([u]) => !feeds.includes(u)).sort((a, b) => b[1] - a[1]).map(([u]) => u)])].slice(0, 11)
  const refresh = hours.length || products.size || articles.size ? [...new Set([...shared, home.url])] : []
  const { brand, accents } = brandOf(colours, theme)
  return {
    pocketable: 1, inspected: now.toISOString().slice(0, 10), owned: owned || isLocal(start.hostname),
    site: { url: home.url, name, headline: home.heading.length <= 70 && home.heading !== name ? home.heading : '', description: home.description || business?.description || '', language, direction: home.direction === 'rtl' || (home.direction !== 'ltr' && RTL.test(language)) ? 'rtl' : 'ltr' },
    colours: { brand, accents, candidates: colours }, icon: icons.find(i => i.usable)?.url || null, icons,
    menu: home.menu.filter(m => m.url !== home.url), sections, links, contact, hours,
    products: [...products.values()].slice(0, LIMIT.items), articles: byDate([...articles.values()]).slice(0, LIMIT.items), pages: texts.map(t => ({ ...t, id: `p${[...t.url].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261).toString(36)}` })),
    refresh, couldNotRead: notes, requests,
  }
}

export function format(b, file) {
  const n = (k, v, t) => `  ${String(k).padEnd(10)} ${String(v).padStart(3)}   ${t}`
  const priced = b.products.filter(p => p.price !== null).length, sections = [...new Set(b.products.map(p => p.category).filter(Boolean))]
  const lines = [`${b.site.url}: ${b.site.name} (${b.site.language}, ${b.site.direction === 'rtl' ? 'right to left' : 'left to right'})`, '',
    n('products', b.products.length, b.products.length ? `${priced} with a price${sections.length > 1 ? `, in ${sections.length} categories` : ''}` : ''),
    n('articles', b.articles.length, b.articles.length ? `${b.articles.filter(a => a.body.length).length} with their full text` : ''),
    n('pages', b.pages.length, b.pages.slice(0, 4).map(p => p.title).join(', ').slice(0, 70)),
    n('menu', b.menu.length, b.menu.slice(0, 6).map(m => m.title).join(', ').slice(0, 70)),
    `  contact          ${[b.contact.phones.length && 'phone', b.contact.emails.length && 'email', b.contact.address && 'address', b.contact.whatsapp && 'WhatsApp', b.contact.social.length && `${b.contact.social.length} social`, b.hours.length && 'opening hours'].filter(Boolean).join(', ') || 'nothing'}`,
    `  colour           ${b.colours.brand}${b.colours.accents[0] ? ` with ${b.colours.accents.slice(0, 2).join(' and ')}` : ''}${b.icon ? ', icon large enough' : ', no large icon'}`,
    '', 'Could not read or find:', ...b.couldNotRead.flatMap(c => [`  ${c.what}`, `      ${c.todo}`]), '', `${b.requests} requests.${file ? ` Wrote ${file}` : ''}`]
  return lines.map(l => l.trimEnd()).join('\n')
}

export async function main(argv) {
  const value = k => { const i = argv.indexOf(k); return i < 0 ? undefined : argv[i + 1] }
  const taken = new Set(['--out', '--pages', '--delay'].map(k => argv.indexOf(k) + 1).filter(Boolean))
  const url = argv.find((a, i) => !a.startsWith('--') && !taken.has(i))
  if (!url || argv.includes('--help')) { console.log(HELP); return argv.includes('--help') ? 0 : 2 }
  const json = argv.includes('--json'), out = value('--out') || (json ? null : 'blueprint.json'), flag = argv.includes('--force') ? 'w' : 'wx'
  if (out && flag === 'wx' && existsSync(out)) throw new Error(`${out} exists, and may hold your corrections. Choose another file with --out, or replace it with --force`)
  const b = await inspect(url, { owned: argv.includes('--owned'), pages: value('--pages'), delay: value('--delay') ?? 500 })
  if (out) writeFileSync(out, `${JSON.stringify(b, null, 2)}\n`, { flag })
  console.log(json ? JSON.stringify(b, null, 2) : format(b, out))
  return b.products.length + b.articles.length >= 3 || b.pages.length >= 3 ? 0 : 1
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then(c => { process.exitCode = c }, e => { console.error(`Could not run: ${e.cause?.message || e.message}`); process.exitCode = 2 })
