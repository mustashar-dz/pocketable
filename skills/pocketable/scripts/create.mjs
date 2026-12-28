#!/usr/bin/env node
// Writes an Expo app from a blueprint. The source files are copied as they are: everything that came
// from the website goes into JSON files and pictures, never into code.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { get, robots, rulesOf } from './inspect.mjs'
import { byDate, clean, date, email, idOf, itemId, LIMIT, parsePrice, phone, safeUrl, sameSite } from './reader.mjs'
import { hex, isHex, palette, parseColour } from './colour.mjs'
import { canvas, decode, drawLetter, edgeColour, encode, letterOf, place } from './png.mjs'

const HELP = `Usage: create.mjs <blueprint.json> <new folder> [--id com.company.app] [--no-pictures] [--pictures-from host] [--json]

  --id           identifier of the app in both stores. By default it is made from the web address.
                 It can never change after the first upload
  --pictures-from host  also download pictures from this host, for example cdn.shopify.com. Only the site
                 itself by default. Can be given several times
  --no-pictures  do not download pictures. The app then loads them from the site when needed

Exit code: 0 the app was written, 2 could not run.`

const HERE = dirname(fileURLToPath(import.meta.url))
const TEMPLATE = join(HERE, '..', 'template')
const LANGUAGES = ['ar', 'en', 'es', 'fa', 'fr', 'he', 'ur']

/* ---------- checking the blueprint ---------- */

const arr = v => Array.isArray(v) ? v : []
const web = v => safeUrl(v, undefined)
const within = (v, site) => { const u = web(v); return u && sameSite(u, site) ? u : null }

/** The blueprint may have been edited by hand, so every value is checked again before it is written. */
export function toContent(b) {
  if (!b || typeof b !== 'object' || b.pocketable !== 1) throw new Error('This is not a blueprint written by "inspect"')
  const url = web(b.site?.url), name = clean(b.site?.name, 60)
  if (!url || !name) throw new Error('The blueprint needs site.url and site.name')
  const said = String(b.site.language || '').replace(/_/g, '-'), language = /^[a-z]{2,3}(-[a-z\d]{2,8})*$/i.test(said) ? said : 'en', read = date(b.inspected) || '2026-01-01'
  const blocks = l => arr(l).slice(0, LIMIT.blocks).map(x => x?.type === 'img' ? { type: 'img', url: web(x.url), text: clean(x.text, 200) } : { type: ['h2', 'h3', 'li', 'quote'].includes(x?.type) ? x.type : 'p', text: clean(x?.text, 2000) }).filter(x => x.type === 'img' ? x.url : x.text)
  const base = (i, title) => ({ id: /^[\w-]{1,40}$/.test(i.id) ? i.id : web(i.url) ? itemId(web(i.url)) : idOf(String(i.url)), url: within(i.url, url), title: clean(i.title, title), summary: clean(i.summary, 300), body: blocks(i.body), images: arr(i.images).map(web).filter(Boolean).slice(0, 8) })
  const good = l => { const seen = new Set(); return l.filter(i => i.url && i.title && !seen.has(i.id) && seen.add(i.id)) }
  const kept = i => ({ checked: read, ...(arr(i.also).length ? { also: i.also.filter(x => /^[\w-]{1,40}$/.test(x)).slice(0, 20) } : {}) })
  const c = b.contact || {}
  return {
    read,
    site: { url, name, headline: clean(b.site.headline, 70), description: clean(b.site.description, 300), language, direction: b.site.direction === 'rtl' ? 'rtl' : 'ltr' },
    sections: { products: clean(b.sections?.products, 18) || null, articles: clean(b.sections?.articles, 18) || null },
    products: good(arr(b.products).map(i => ({ ...base(i, 160), ...kept(i), price: parsePrice(i.price, i.currency), currency: /^[A-Z]{3}$/.test(i.currency) ? i.currency : null, from: i.from === true, stock: ['in', 'out', 'order'].includes(i.stock) ? i.stock : null, category: clean(i.category, 60) || null, brand: clean(i.brand, 60) || null, facts: arr(i.facts).slice(0, 12).map(f => ({ name: clean(f?.name, 60), value: clean(f?.value, 120) })).filter(f => f.name && f.value), source: within(i.source, url) || url }))).slice(0, LIMIT.items),
    articles: byDate(good(arr(b.articles).map(i => ({ ...base(i, 200), ...kept(i), date: date(i.date), author: clean(i.author, 80) || null, source: within(i.source, url) || url })))).slice(0, LIMIT.items),
    pages: good(arr(b.pages).map(i => ({ ...base({ ...i, images: i.image ? [i.image] : i.images }, 120), heading: clean(i.heading, 200) }))).slice(0, 40),
    contact: {
      phones: arr(c.phones).map(p => { const x = phone(p?.number); return x && { number: x.number, label: phone(p.label)?.label || x.label } }).filter(Boolean).slice(0, 3),
      emails: arr(c.emails).map(email).filter(Boolean).slice(0, 3), address: clean(c.address, 240) || null, map: web(c.map),
      whatsapp: /^\d{7,15}$/.test(c.whatsapp) ? c.whatsapp : null,
      social: arr(c.social).map(s => ({ name: clean(s?.name, 30), url: web(s?.url) })).filter(s => s.name && s.url).slice(0, 8),
    },
    hours: arr(b.hours).filter(h => Number.isInteger(h?.day) && h.day >= 0 && h.day < 7 && /^\d\d:\d\d$/.test(h.opens) && /^\d\d:\d\d$/.test(h.closes)).map(({ day, opens, closes }) => ({ day, opens, closes })).slice(0, 21),
    links: { privacy: web(b.links?.privacy), terms: web(b.links?.terms) },
    refresh: arr(b.refresh).map(u => within(u, url)).filter(Boolean).slice(0, 12),
  }
}

const ascii = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\d]+/g, '-').replace(/^-+|-+$/g, '')
// Android turns the identifier into a Java package, so no part of it may be a word of the language. "in" and "is" are Kotlin's.
const RESERVED = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends false final finally float for goto if implements import instanceof int interface long native new null package private protected public return short static strictfp super switch synchronized this throw throws transient true try void volatile while'.split(' '))
export const isReserved = part => RESERVED.has(part.toLowerCase())
const KOTLIN = /^(as|fun|in|is|object|typealias|typeof|val|var|when)$/
export function names(content, id) {
  const host = new URL(content.site.url).hostname.replace(/^www\./, ''), local = !host.includes('.') || /^[\d.]+$|\.(test|localhost)$/.test(host)
  const labels = host.split('.').map(l => ascii(l).replace(/-/g, '')).filter(Boolean)
  const slug = ascii(content.site.name).slice(0, 40) || (local ? 'app' : ascii(host.split('.')[0])) || 'app'
  const part = l => /^[a-z]/.test(l) && !isReserved(l) && !KOTLIN.test(l) ? l : `a${l}`
  const made = local ? `com.example.${part(slug.replace(/-/g, ''))}` : `${labels.reverse().map(part).join('.')}.app`
  if (id !== undefined && !/^[a-z][a-z\d]*(\.[a-z][a-z\d]*){1,5}$/i.test(id)) throw new Error('--id needs the form com.company.app, with letters and digits only')
  const word = id?.split('.').find(isReserved)
  if (word) throw new Error(`--id cannot contain "${word}": it is a word of the Java language, and Android refuses it`)
  return { slug, id: id || made }
}

/** At most five, as both systems allow. */
export function tabsOf(c) {
  const t = ['index']
  if (c.products.length) t.push('shop')
  if (c.articles.length) t.push('journal')
  if (c.pages.length && t.length < 3) t.push('explore')
  return [...t, 'saved', 'contact']
}

/* ---------- icons ---------- */

export function drawIcons(folder, { name, brand, icon }) {
  const p = palette(brand).light, files = {}
  const save = (file, img, options) => { files[file] = `${img.width}x${img.height}`; writeFileSync(join(folder, file), encode(img, options)) }
  const flat = { alpha: false }
  if (icon) {
    // The site's own icon. Its edge colour continues around it, so no white border appears on Android.
    const edge = edgeColour(icon), ground = edge ? hex(edge) : '#ffffff'
    const clear = !edge
    save('icon.png', place(canvas(1024, ground), icon, clear ? 0.76 : 1), flat)
    save('adaptive-front.png', place(canvas(1024), icon, clear ? 0.5 : 0.68))
    save('splash.png', place(canvas(512), icon, 1, clear ? 0 : 0.22))
    save('favicon.png', place(canvas(64, clear ? undefined : ground), icon, 1))
    return { ground, letter: null, files }
  }
  const letter = letterOf(name)
  save('icon.png', drawLetter(canvas(1024, p.brand), letter, p.onBrand, 0.52), flat)
  save('adaptive-front.png', drawLetter(canvas(1024), letter, p.onBrand, 0.36))
  save('adaptive-single.png', drawLetter(canvas(1024), letter, '#ffffff', 0.36))
  save('splash.png', place(canvas(512), drawLetter(canvas(512, p.brand), letter, p.onBrand, 0.52), 1, 0.22))
  save('favicon.png', drawLetter(canvas(64, p.brand), letter, p.onBrand, 0.6), flat)
  return { ground: p.brand, letter: letter || 'ring', files }
}

const KINDS = [['png', b => b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n'], ['jpg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], ['webp', b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'], ['gif', b => /^GIF8[79]a/.test(b.toString('latin1', 0, 6))]]
/** The kind of a picture by its first bytes. The name and the server may say anything. */
export const kindOf = b => KINDS.find(([, is]) => b.length > 32 && is(b))?.[0] || null

/* ---------- writing ---------- */

const json = data => `${JSON.stringify(data, null, 2)}\n`

export async function create(blueprint, folder, { id, pictures = true, from = [], base = process.cwd() } = {}) {
  const content = toContent(blueprint)
  const { slug, id: identifier } = names(content, id)
  folder = resolve(folder)
  if (existsSync(folder) && readdirSync(folder).length) throw new Error(`${folder} is not empty`)
  const notes = [], brand = isHex(blueprint.colours?.brand) ? blueprint.colours.brand : parseColour(blueprint.colours?.brand || '') ? hex(parseColour(blueprint.colours.brand)) : '#14150f'
  const accents = [blueprint.colours?.accents ?? []].flat().slice(0, 8).filter(c => typeof c === 'string')

  for (const k of ['products', 'articles', 'pages']) {
    const n = arr(blueprint[k]).length, lost = n - content[k].length
    if (lost) notes.push(`${lost} of ${n} ${k} were left out: ${n > (k === 'pages' ? 40 : LIMIT.items) ? `an app holds ${k === 'pages' ? 40 : LIMIT.items} at most` : 'no title, listed twice, or an address outside the site'}`)
  }
  const odd = arr(blueprint.products).filter(p => p?.price !== null && p?.price !== undefined && p.price !== '' && parsePrice(p.price, p.currency) === null)
  if (odd.length) notes.push(`${odd.length} prices are not clear and stay empty, for example "${clean(String(odd[0].price), 40)}". Write a plain number in the blueprint`)

  // robots.txt counts for pictures too. Without its rules, nothing is downloaded.
  const local = u => /^(localhost|127\.|\[::1\])/.test(new URL(u).hostname), rules = new Map()
  const ruleFor = async url => {
    const { origin } = new URL(url)
    if (!rules.has(origin)) rules.set(origin, await rulesOf(origin).catch(e => ({ ...robots('User-agent: *\nDisallow: /'), why: e.cause?.code || e.message })))
    return rules.get(origin)
  }
  const fetchPicture = async (url, limit) => {
    const rule = await ruleFor(url), wait = Math.max(local(url) ? 0 : 150, rule.delay)
    return get(url, url, { limit, allowed: rule.allowed, before: () => new Promise(r => setTimeout(r, wait)) })
  }

  // The icon: a file next to the blueprint, or a picture of the site.
  let icon = null
  if (typeof blueprint.icon === 'string' && blueprint.icon) {
    try {
      const far = /^https?:/i.test(blueprint.icon)
      if (far && !sameSite(blueprint.icon, content.site.url)) throw new Error('it is on another host. Save it next to the blueprint and give its file name')
      const r = far ? await fetchPicture(blueprint.icon, 4e6) : { status: 200, bytes: readFileSync(isAbsolute(blueprint.icon) ? blueprint.icon : join(base, blueprint.icon)) }
      if (r.refused) throw new Error((await ruleFor(blueprint.icon)).why || 'robots.txt does not allow it')
      if (r.status !== 200) throw new Error(`it answered ${r.status || 'nothing'}`)
      const pic = decode(r.bytes)
      if (pic.width !== pic.height || pic.width < 512) throw new Error('it is not a square of at least 512 pixels')
      icon = pic
    } catch (e) { notes.push(`The icon was not used: ${e.cause?.code || e.message}. A letter icon was drawn`) }
  }

  mkdirSync(folder, { recursive: true })
  cpSync(TEMPLATE, folder, { recursive: true, filter: f => !/node_modules|\.DS_Store/.test(f.slice(TEMPLATE.length)) })
  renameSync(join(folder, 'gitignore'), join(folder, '.gitignore'))
  cpSync(join(HERE, 'reader.mjs'), join(folder, 'src/content/reader.js'))
  const tabs = tabsOf(content)
  for (const f of readdirSync(join(folder, 'src/app/(tabs)'))) if (f !== '_layout.tsx' && !tabs.includes(f.replace('.tsx', ''))) rmSync(join(folder, 'src/app/(tabs)', f))

  const assets = join(folder, 'assets')
  mkdirSync(join(assets, 'content'), { recursive: true })
  const { ground, letter } = drawIcons(assets, { name: content.site.name, brand, icon })

  // Pictures of the site itself travel inside the app, so the first start works without a connection.
  const map = new Map()
  let bytes = 0, missed = 0, closed = 0, late = 0, stopped = null
  const elsewhere = new Map(), hosts = from.map(h => String(h).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
  if (pictures) {
    const items = [...content.products, ...content.articles, ...content.pages]
    const all = [...new Set([...items.map(i => i.images[0]), ...items.flatMap(i => i.body.filter(b => b.type === 'img').map(b => b.url)), ...items.flatMap(i => i.images.slice(1))])].filter(Boolean)
    for (const url of all) {
      const { host } = new URL(url)
      if (!sameSite(url, content.site.url) && !hosts.includes(host)) { elsewhere.set(host, (elsewhere.get(host) || 0) + 1); continue }
      if (bytes > 25e6 || map.size >= 300) { late++; continue }
      try {
        const r = await fetchPicture(url, 2e6 + 1)
        if (r.refused) { const { why } = await ruleFor(url); if (why) stopped = why; closed++; continue }
        const kind = r.status === 200 && kindOf(r.bytes)
        if (!kind || r.bytes.length > 2e6) { missed++; continue }
        const file = `${idOf(url)}.${kind}`
        writeFileSync(join(assets, 'content', file), r.bytes)
        map.set(url, file); bytes += r.bytes.length
      } catch { missed++ }
    }
  }
  // Metro needs a literal require() for every file. Names and keys are made here from a checksum: no word of the site enters code.
  const files = [...map.values()].sort()
  writeFileSync(join(folder, 'src/content/pictures.ts'), `// Written by Pocketable. The key is idOf(address) from reader.js.\nexport const pictures: Record<string, number> = {\n${files.map(f => `  '${f.split('.')[0]}': require('../../assets/content/${f}'),\n`).join('')}};\n`)

  writeFileSync(join(folder, 'src/content/content.json'), json(content))
  const colours = palette(brand, accents)
  writeFileSync(join(folder, 'src/content/brand.json'), json({ tabs, palette: colours }))
  const pkg = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
  writeFileSync(join(folder, 'package.json'), json({ ...pkg, name: slug }))
  const rtl = content.site.direction === 'rtl', language = content.site.language
  writeFileSync(join(folder, 'app.json'), json({
    expo: {
      name: content.site.name.slice(0, 30).trim(), slug, version: '1.0.0', orientation: 'portrait', icon: './assets/icon.png', scheme: (slug === 'app' ? identifier : slug).toLowerCase().replace(/[^a-z\d]/g, '').replace(/^(\d)/, 'a$1'), userInterfaceStyle: 'automatic',
      ios: { bundleIdentifier: identifier, supportsTablet: false, config: { usesNonExemptEncryption: false }, infoPlist: { CFBundleDevelopmentRegion: language.slice(0, 2) } },
      android: {
        package: identifier, adaptiveIcon: { foregroundImage: './assets/adaptive-front.png', ...(letter ? { monochromeImage: './assets/adaptive-single.png' } : {}), backgroundColor: ground },
        permissions: [], blockedPermissions: ['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.VIBRATE'],
      },
      web: { output: 'single', favicon: './assets/favicon.png' },
      plugins: ['expo-router', ['expo-splash-screen', { image: './assets/splash.png', imageWidth: 120, backgroundColor: colours.light.paper, dark: { image: './assets/splash.png', backgroundColor: colours.dark.paper } }], ['expo-localization', { supportsRTL: rtl, forcesRTL: rtl }], 'expo-font', 'expo-image', 'expo-web-browser'],
      experiments: { typedRoutes: true, reactCompiler: true },
    },
  }))

  if (map.size) notes.push(`${map.size} pictures (${(bytes / 1e6).toFixed(1)} MB) travel inside the app`)
  if (missed) notes.push(`${missed} pictures stay on the site: too large, not a bitmap, or no answer`)
  if (closed) notes.push(`${closed} pictures were not downloaded: ${stopped || 'robots.txt does not allow it'}. The app loads them when they are shown`)
  if (late) notes.push(`${late} more pictures stay on the site, to keep the app small (300 pictures or 25 MB)`)
  for (const [host, n] of elsewhere) notes.push(`${n} pictures are on ${host}. Without a connection the app shows them only after they were seen once. To put them inside the app: --pictures-from ${host}`)
  if (letter) notes.push(letter === 'ring' ? 'No letter of the name could be drawn, so the icon is a plain ring. Replace assets/icon.png' : `Letter icon "${letter}". To use your own, replace the files in assets/`)
  if (identifier.startsWith('com.example.')) notes.push('The identifier is a placeholder. Set ios.bundleIdentifier and android.package in app.json before the first build')
  if (!LANGUAGES.includes(language.slice(0, 2).toLowerCase())) notes.push(`The buttons are in English. Translate src/text/en.json to "${language}" and add it to src/text/index.ts`)
  else if (['fa', 'he', 'ur'].includes(language.slice(0, 2))) notes.push(`Have a native speaker read src/text/${language.slice(0, 2)}.json`)
  if (content.products.length + content.articles.length + content.pages.length < 3) notes.push('There is very little content. A store may call the app too thin')
  return { folder, name: content.site.name, identifier, tabs, counts: { products: content.products.length, articles: content.articles.length, pages: content.pages.length }, notes }
}

export async function main(argv) {
  const at = argv.indexOf('--id'), id = at < 0 ? undefined : argv[at + 1] ?? '', from = argv.filter((a, i) => argv[i - 1] === '--pictures-from')
  const [file, folder] = argv.filter((a, i) => !a.startsWith('--') && !['--id', '--pictures-from'].includes(argv[i - 1]))
  if (!file || !folder || argv.includes('--help')) { console.log(HELP); return argv.includes('--help') ? 0 : 2 }
  let blueprint
  try { blueprint = JSON.parse(readFileSync(file, 'utf8')) } catch (e) { throw new Error(`${file}: ${e.message}`) }
  const r = await create(blueprint, folder, { id, pictures: !argv.includes('--no-pictures'), from, base: dirname(resolve(file)) })
  console.log(argv.includes('--json') ? JSON.stringify(r, null, 2) : [`${r.name}: an app with ${r.tabs.length} tabs (${r.tabs.map(t => t === 'index' ? 'home' : t).join(', ')})`, '',
    `  identifier  ${r.identifier}`, `  content     ${r.counts.products} products, ${r.counts.articles} articles, ${r.counts.pages} pages`, ...r.notes.map(n => `  note        ${n}`), '',
    'Next:', `  cd ${folder}`, '  npm install', '  npx expo start'].join('\n'))
  return 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then(c => { process.exitCode = c }, e => { console.error(`Could not run: ${e.cause?.message || e.message}`); process.exitCode = 2 })
