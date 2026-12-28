// Reads content out of web pages and feeds: products, articles, contact details, opening hours.
// The same file runs in Node (inspect) and inside the app (refresh at start), so it uses no library and no Node module.
// Everything it reads is untrusted: it returns plain text, numbers and checked links, never HTML and never code.

export const LIMIT = { html: 3e6, block: 1500, blocks: 400, nodes: 6000, visits: 40000, items: 1000 }
const RAW = new Set(['script', 'style', 'textarea', 'title', 'template', 'noscript'])
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
const SKIP = new Set(['nav', 'footer', 'aside', 'form', 'svg', 'button', 'select', 'dialog', 'video', 'audio', 'iframe', 'object', 'canvas'])
const BLOCK = new Set(['p', 'div', 'section', 'article', 'main', 'header', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'dl', 'dt', 'dd', 'blockquote', 'figure', 'figcaption', 'table', 'tr', 'td', 'th', 'hr', 'pre', 'address', 'details', 'summary', 'body', 'br', ...SKIP])
const LATIN = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'
const GREEK = 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho _ Sigma Tau Upsilon Phi Chi Psi Omega'
const from = (names, at) => Object.fromEntries(names.split(' ').map((n, i) => [n, String.fromCharCode(at + i)]))
const NAMED = {
  ...from(LATIN, 160), ...from(GREEK, 913), ...from(GREEK.toLowerCase().replace('_', 'sigmaf'), 945), nbsp: ' ', shy: '', ensp: ' ', emsp: ' ', thinsp: ' ',
  amp: '&', AMP: '&', lt: '<', LT: '<', gt: '>', GT: '>', quot: '"', QUOT: '"', COPY: '©', REG: '®', apos: "'", ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', lsaquo: '‹', rsaquo: '›',
  bull: '•', trade: '™', euro: '€', oelig: 'œ', OElig: 'Œ', scaron: 'š', Scaron: 'Š', Yuml: 'Ÿ', fnof: 'ƒ', circ: 'ˆ', tilde: '˜', dagger: '†', Dagger: '‡', permil: '‰', prime: '′', Prime: '″', larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔', lArr: '⇐', rArr: '⇒', hArr: '⇔',
  minus: '−', infin: '∞', asymp: '≈', ne: '≠', le: '≤', ge: '≥', radic: '√', sum: '∑', hearts: '♥', spades: '♠', clubs: '♣', diams: '♦', check: '✓', star: '☆', starf: '★', zwnj: '\u200c', zwj: '\u200d', lrm: '', rlm: '',
}

/* ---------- text ---------- */

export const decode = s => String(s).replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,9}));/gi, (all, dec, hex, name) => {
  if (name) return Object.hasOwn(NAMED, name) ? NAMED[name] : all
  const n = dec ? Number(dec) : parseInt(hex, 16)
  return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' '
})

/** One line of plain text: no control characters, no characters that reverse the reading direction, cut at `max`. */
export function clean(s, max = 300) {
  if (typeof s !== 'string' && typeof s !== 'number') return ''
  const t = decode(s).slice(0, max * 4).replace(/[\u202a-\u202e\u2066-\u2069\ufeff\u200b]/g, '').replace(/[\u0000-\u001f\u007f-\u009f\s]+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = Array.from(t).slice(0, max - 1).join('')
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), cut.length - 30))}…`
}

/** Text without tags. Shops often put HTML, or HTML written as entities, in their structured data. */
export function plain(s, max = 300) {
  if (typeof s !== 'string') return clean(s, max)
  let t = s.slice(0, 20000)
  for (let i = 0; i < 2 && /<[a-z/!]|&lt;[a-z/]/i.test(t); i++) t = toBlocks(/<[a-z/!]/i.test(t) ? t : decode(t)).map(b => b.text || '').join(' ')
  return clean(t, max)
}

/** A stable short name for an address. */
export function idOf(text) {
  let a = 0x811c9dc5, b = 0x1b873593
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; b ^= b >>> 13 }
  return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0').slice(0, 4)
}

/* ---------- links ---------- */

/** Returns the address when it uses an allowed scheme, otherwise null. */
export function safeUrl(value, base, schemes = ['https:', 'http:']) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) return null
  try {
    const u = new URL(decode(value.trim()), base)
    if (!schemes.includes(u.protocol)) return null
    if (u.protocol.startsWith('http') && (!u.hostname || u.username || u.password)) return null
    return u.href
  } catch { return null }
}
const bare = h => h.toLowerCase().replace(/^www\./, '')
export const sameSite = (a, b) => { try { const x = new URL(a), y = new URL(b); return bare(x.host) === bare(y.host) } catch { return false } }
const page = u => { const x = new URL(u); x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|variant$)/.test(k)) x.searchParams.delete(k); return x.href }
/** The name of an item. Addresses of the same page that differ only in scheme, "www.", a last slash or a variant give the same one. */
export const itemId = u => { const x = new URL(page(u)); return idOf(bare(x.host) + x.pathname.replace(/\/+$/, '') + x.search) }
/** A link to another page of the same site. Never leaves the site. */
const inside = (value, base) => { const u = safeUrl(value, base); return u && sameSite(u, base) ? page(u) : null }
/** A picture may live on another host. On an https page, http pictures are asked for over https, as phones refuse http. */
function picture(value, base) {
  const u = safeUrl(value, base)
  if (!u) return null
  return base.startsWith('https:') && u.startsWith('http:') ? u.replace('http:', 'https:') : u
}

/* ---------- HTML ---------- */

/** A small tokenizer. Each character is read once, so a hostile page cannot make it slow. */
export function* tokens(html) {
  const n = html.length
  let i = 0
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt < 0) { yield { text: html.slice(i) }; return }
    if (lt > i) yield { text: html.slice(i, lt) }
    const c = html[lt + 1] || ''
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); if (e < 0) return; i = e + 3; continue }
    if (html.startsWith('<![CDATA[', lt)) { const e = html.indexOf(']]>', lt); if (e < 0) return; yield { text: html.slice(lt + 9, e) }; i = e + 3; continue }
    if (c === '!' || c === '?') { const e = html.indexOf('>', lt); if (e < 0) return; i = e + 1; continue }
    const close = c === '/'
    if (!/[a-z]/i.test(close ? html[lt + 2] || '' : c)) { yield { text: '<' }; i = lt + 1; continue }
    let p = lt + (close ? 2 : 1), q = p
    while (q < n && !/[\s/>]/.test(html[q])) q++
    const name = html.slice(p, q).toLowerCase()
    const attrs = Object.create(null)
    while (q < n && html[q] !== '>') {
      while (q < n && /[\s/]/.test(html[q])) q++
      if (html[q] === '>' || q >= n) break
      p = q
      if (html[q] === '=') q++
      while (q < n && !/[\s/>=]/.test(html[q])) q++
      const key = html.slice(p, q).toLowerCase()
      while (q < n && /\s/.test(html[q])) q++
      let value = ''
      if (html[q] === '=') {
        q++
        while (q < n && /\s/.test(html[q])) q++
        const quote = html[q]
        if (quote === '"' || quote === "'") { const e = html.indexOf(quote, q + 1); if (e < 0) return; value = html.slice(q + 1, e); q = e + 1 }
        else { p = q; while (q < n && !/[\s>]/.test(html[q])) q++; value = html.slice(p, q) }
      }
      if (!close && !(key in attrs)) attrs[key] = value
    }
    if (q >= n) return
    i = q + 1
    if (close) { yield { close: name }; continue }
    if (RAW.has(name)) {
      const re = new RegExp(`</${name}[\\s/>]`, 'gi')
      re.lastIndex = i
      const m = re.exec(html)
      yield { open: name, attrs, raw: html.slice(i, m ? m.index : n) }
      if (!m) return
      const e = html.indexOf('>', m.index)
      if (e < 0) return
      i = e + 1
      continue
    }
    yield { open: name, attrs }
  }
}

/** Turns HTML into a list of headings, paragraphs, list items, quotes and pictures. */
export function toBlocks(html, base = 'https://invalid.example/') {
  const c = collector(base)
  for (const t of tokens(String(html).slice(0, LIMIT.html))) c.take(t)
  return c.result()
}

/** The largest picture of a srcset that a phone still needs. */
function largest(set) {
  const all = String(set || '').slice(0, 8000).split(/,\s+/).slice(0, 40).map(x => { const [url, size] = x.trim().split(/\s+/); return { url: (url || '').replace(/,$/, ''), size: parseFloat(size) * (/x$/.test(size || '') ? 800 : 1) || 1 } }).filter(x => x.url && !x.url.startsWith('data:'))
  const fit = all.filter(x => x.size <= 1700)
  return (fit.length ? fit.sort((a, b) => b.size - a.size) : all.sort((a, b) => a.size - b.size))[0]?.url || null
}
/** The real picture of an <img>. Themes that load pictures late keep it in another attribute and put an empty one in src. */
function drawn(a, offered, base) {
  const late = ['data-src', 'data-lazy-src', 'data-original', 'data-lazy', 'data-orig-file'].map(k => a[k]).find(v => v && !v.startsWith('data:'))
  const empty = !a.src || /^data:|(?:^|[/_-])(?:placeholder|blank|spacer|pixel|transparent|lazy|1x1)[\w-]*\.(?:gif|png|svg|jpe?g|webp)/i.test(a.src)
  const value = late || (!empty && a.src) || largest(a['data-srcset'] || a['data-lazy-srcset'] || a.srcset) || offered
  return picture(value && value.replace(/\{width\}/g, '800'), base)
}

function collector(base) {
  const lists = { article: [], main: [], body: [] }
  let offered = null
  const depth = Object.create(null)
  let articles = 0, buf = '', kind = 'p', hidden = 0, hiddenTag = '', closed = false
  const area = () => depth.article > 0 ? 'article' : depth.main > 0 ? 'main' : 'body'
  const skipping = () => { for (const k of SKIP) if (depth[k] > 0) return true; return depth.header > 0 && area() === 'body' }
  const push = b => {
    const l = lists[area()]
    const last = l[l.length - 1]
    if (l.length <= LIMIT.blocks && !(last && last.type === b.type && last.text === b.text && last.url === b.url)) l.push(b)
  }
  const flush = () => { const text = clean(buf, LIMIT.block); buf = ''; if (text.length > 1) push({ type: kind, text }) }
  return {
    take(t) {
      if (t.text !== undefined) { closed = false; if (!hidden && !skipping()) buf += t.text; return }
      const name = t.open || t.close
      // "<b>Name</b><span>text</span>" is drawn as two lines by the style sheet, so keep the words apart.
      if (t.open && closed && !hidden) buf += ' '
      closed = !!t.close
      if (hidden) {
        if (name === hiddenTag) hidden += t.open ? 1 : -1
        return
      }
      if (BLOCK.has(name)) flush()
      if (t.open) {
        if (!VOID.has(name) && (t.attrs.hidden !== undefined || t.attrs['aria-hidden'] === 'true') && !RAW.has(name)) { hidden = 1; hiddenTag = name; return }
        if (!VOID.has(name)) depth[name] = (depth[name] || 0) + 1
        if (name === 'article') articles++
        if (/^h[1-6]$/.test(name)) kind = name < 'h3' ? 'h2' : 'h3'
        else if (name === 'li') kind = 'li'
        else if (name === 'blockquote') kind = 'quote'
        else if (name === 'p' && kind !== 'quote' && kind !== 'li') kind = 'p'
        else if (name === 'td' || name === 'dd') { /* keeps the kind */ }
        if (name === 'source' && depth.picture > 0) offered ||= largest(t.attrs.srcset || t.attrs['data-srcset'])
        if (name === 'img' && !skipping()) {
          const url = drawn(t.attrs, offered, base)
          offered = null
          const small = Number(t.attrs.width) < 80 && t.attrs.width
          if (url && !small) push({ type: 'img', url, text: clean(t.attrs.alt || '', 200) })
        }
      } else if (depth[name] > 0) {
        depth[name]--
        if (/^h[1-6]$|^li$|^blockquote$/.test(name)) kind = 'p'
      }
    },
    result() {
      flush()
      const long = l => l.reduce((n, b) => n + (b.text || '').length, 0)
      const pick = articles === 1 && long(lists.article) > 200 ? lists.article : lists.main.length || lists.article.length ? [...lists.main, ...(articles > 1 || !lists.main.length ? lists.article : [])] : lists.body
      return pick.slice(0, LIMIT.blocks)
    },
  }
}

/* ---------- structured data ---------- */

const list = v => v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]
const own = (o, k) => o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined
const typesOf = o => list(own(o, '@type')).map(t => String(t).replace(/^https?:\/\/schema\.org\//, ''))
const first = v => list(v)[0]
const text = (v, max) => { const x = first(v); return plain(typeof x === 'object' && x ? own(x, 'name') ?? own(x, '@value') ?? '' : x ?? '', max) }

// Currencies with three decimals, and currencies that are written without any.
const THREE = /^(KWD|BHD|OMR|JOD|TND|LYD|IQD)$/, NONE = /^(JPY|KRW|VND|IDR|CLP|PYG|ISK|UGX|COP)$/
export const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
/** Reads a price that holds exactly one number. Returns null when there is none, or when it could mean two things. */
export function parsePrice(v, code) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v < 1e12 ? v : null
  if (typeof v !== 'string' || v.length > 80) return null
  const s = digits(decode(v)).replace(/٫/g, ',').replace(/٬/g, "'").replace(/[\u00a0\u202f\u2009]/g, ' ')
  const found = s.match(/\d+(?:[.,]\d+|['’ ]\d{3}(?!\d))*/g)
  if (found?.length !== 1 || /%|[-−]\s*\d/.test(s)) return null
  const t = found[0].replace(/['’ ]/g, "'"), marks = [...new Set(t.replace(/\d/g, ''))]
  const grouped = (x, m) => { const g = x.split(m); return g.length === 1 || (/^\d{1,3}$/.test(g[0]) && g.at(-1).length === 3 && g.slice(1, -1).every(p => p.length === 2 || p.length === 3)) }
  const whole = (x, m) => grouped(x, m) ? Number(x.split(m).join('')) : null
  let n
  if (!marks.length) n = Number(t)
  else if (marks.length > 2) n = null
  else if (marks.length === 2) {
    // The last mark is the decimal one, and it stands there once.
    const last = marks.sort((a, b) => t.lastIndexOf(a) - t.lastIndexOf(b))[1], [a, b, more] = t.split(last), before = whole(a, marks[0])
    n = last === "'" || more !== undefined || before === null ? null : Number(`${before}.${b}`)
  } else {
    const [m] = marks, parts = t.split(m), after = parts[1].length
    if (m === "'" || parts.length > 2) n = whole(t, m)
    else if (after !== 3 || parts[0] === '0' || THREE.test(code)) n = m === ',' && THREE.test(code) && after === 3 ? null : Number(parts.join('.'))
    // "1,299" is a thousand. "1.299" is one thing in Berlin and another in London.
    else n = m === ',' || NONE.test(code) ? whole(t, m) : null
  }
  return n !== null && Number.isFinite(n) && n < 1e12 ? n : null
}
const currency = v => { const c = clean(first(v) ?? '', 5).toUpperCase(); return /^[A-Z]{3}$/.test(c) ? c : null }
const stock = v => {
  const s = clean(first(v) ?? '', 80).replace(/^https?:\/\/schema\.org\//i, '').replace(/[\s_-]/g, '').toLowerCase()
  return /^(instock|onlineonly|limitedavailability|available|instoreonly)$/.test(s) ? 'in' : /^(outofstock|soldout|discontinued|oos)$/.test(s) ? 'out' : /^(preorder|presale|backorder|madetoorder)$/.test(s) ? 'order' : null
}
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** The day as it is written, in the time zone of the writer. */
export const date = v => {
  const s = clean(first(v) ?? '', 60), real = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && +y > 1969 ? x.toISOString().slice(0, 10) : null }
  let m = /^(\d{4})-(\d\d)-(\d\d)(?!\d)/.exec(s)
  if (m) return real(m[1], m[2], m[3])
  m = /(?:^|\s)(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})(?!\d)/i.exec(s)
  if (m && MONTHS.includes(m[2].toLowerCase())) return real(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1])
  const n = Date.parse(s), x = new Date(n)
  return s && Number.isFinite(n) ? real(x.getFullYear(), x.getMonth() + 1, x.getDate()) : null
}
const images = (v, base) => [...new Set(list(v).slice(0, 12).map(i => picture(typeof i === 'object' && i ? first(own(i, 'url') ?? own(i, 'contentUrl')) : i, base)).filter(Boolean))].slice(0, 8)

/** The offers of a product and of its variants, as one price and one state. */
function offerOf(nodes) {
  const open = o => { const inner = list(own(o, 'offers')).slice(0, 500); return inner.some(i => own(i, 'price') !== undefined || own(i, 'priceSpecification')) || (own(o, 'price') === undefined && own(o, 'lowPrice') === undefined && inner.length) ? inner : [o] }
  const offers = nodes.flatMap(n => [...list(own(n, 'offers')), ...list(own(n, 'hasVariant')).slice(0, 500).flatMap(v => list(own(v, 'offers')))]).slice(0, 1000).flatMap(open)
  const all = offers.map(o => {
    const specs = list(own(o, 'priceSpecification')), spec = specs.find(x => !/ListPrice|Strikethrough|MSRP|SRP|RegularPrice/i.test(String(own(x, 'priceType') ?? ''))) ?? specs[0]
    const code = currency(own(o, 'priceCurrency') ?? own(spec, 'priceCurrency'))
    const said = first(own(o, 'lowPrice') ?? own(o, 'price') ?? own(spec, 'price')), price = parsePrice(said, code)
    return { price, high: own(o, 'lowPrice') === undefined ? price : parsePrice(first(own(o, 'highPrice')), code) ?? price, currency: code, stock: stock(own(o, 'availability')), said: price === null && (typeof said === 'string' || typeof said === 'number') ? clean(said, 40) : '' }
  })
  const has = s => all.some(o => o.stock === s)
  const state = has('in') ? 'in' : has('order') ? 'order' : all.length && all.every(o => o.stock === 'out') ? 'out' : null
  // Only what can be bought sets the price, and only prices in one currency are compared.
  const open_ = state === 'out' ? all : all.filter(o => o.stock === state)
  const money = open_.find(o => o.price !== null && o.currency)?.currency ?? null
  const pool = open_.filter(o => o.price !== null && (o.currency === money || o.currency === null))
  const price = pool.length ? Math.min(...pool.map(o => o.price)) : null
  const said = price === null ? all.find(o => o.said)?.said : ''
  return { price, currency: money, stock: state, from: price !== null && pool.some(o => o.high > price), ...(said ? { priceText: said } : {}) }
}

/** Named facts such as size or material, from additionalProperty and a few plain fields. */
const factsOf = node => [...list(own(node, 'additionalProperty')), ...['color', 'material', 'size', 'pattern'].filter(k => typeof own(node, k) === 'string').map(k => ({ name: k[0].toUpperCase() + k.slice(1), value: node[k] }))]
  .map(p => ({ name: text(own(p, 'name'), 60), value: clean(first(own(p, 'value')) ?? '', 120) })).filter(f => f.name && f.value).slice(0, 12)

const addressOfProduct = (node, base) => inside(first(own(node, 'url') ?? own(first(own(node, 'offers')), 'url')), base)
const addressOfArticle = (node, base) => { const main = first(own(node, 'mainEntityOfPage')); return inside(first(own(node, 'url')) ?? (typeof main === 'string' ? main : own(main, '@id')), base) }

/** `nodes` are the parts of one product, for example one per colour. `url` is its address. */
function productOf(nodes, base, url, source) {
  const [node] = nodes, title = text(own(node, 'name'), 160)
  if (!title || !url) return null
  const description = String(first(own(node, 'description')) ?? '')
  const body = (/<[a-z/!]|&lt;[a-z/]/i.test(description) ? toBlocks(/<[a-z]/i.test(description) ? description : decode(description), base) : description.split(/\n+/).map(t => ({ type: 'p', text: clean(t, LIMIT.block) }))).filter(b => b.text && b.type !== 'img').slice(0, 40)
  return {
    id: itemId(url), url, title, summary: clean(body.map(b => b.text).join(' '), 180), body, facts: factsOf(node), images: images(own(node, 'image') ?? own(first(own(node, 'hasVariant')), 'image'), base),
    ...offerOf(nodes), category: text(own(node, 'category'), 60).split(/\s*[>/]\s*/).pop() || null, brand: text(own(node, 'brand'), 60) || null, source,
  }
}

function articleOf([node], base, url, source) {
  const title = text(own(node, 'headline') ?? own(node, 'name'), 200)
  if (!title || !url) return null
  const full = first(own(node, 'articleBody'))
  const body = typeof full === 'string' ? (/<[a-z]/i.test(full) ? toBlocks(full, base) : full.split(/\n+/).map(t => ({ type: 'p', text: clean(t, LIMIT.block) }))).filter(b => b.text || b.url).slice(0, LIMIT.blocks) : []
  return { id: itemId(url), url, title, summary: plain(first(own(node, 'description')) ?? '', 220), body, images: images(own(node, 'image'), base), date: date(own(node, 'datePublished')), author: text(own(node, 'author'), 80) || null, source }
}

const DAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa']
const dayOf = v => DAYS.indexOf(clean(v, 60).replace(/^https?:\/\/schema\.org\//i, '').slice(0, 2).toLowerCase())
const clock = v => { const m = /^(\d{1,2}):(\d{2})/.exec(clean(v, 30)); return m && +m[1] < 25 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null }
function hoursOf(node) {
  const out = []
  const add = (days, opens, closes) => { if (opens && closes && !(opens === '00:00' && closes === '00:00')) for (const day of days) if (day >= 0) out.push({ day, opens, closes }) }
  for (const s of list(own(node, 'openingHoursSpecification')).slice(0, 40)) add(list(own(s, 'dayOfWeek')).map(dayOf), clock(own(s, 'opens')), clock(own(s, 'closes')))
  // "Mo-Fr 09:00-12:00, 13:00-17:00; Sa,Su 10:00-14:00"
  for (const s of list(own(node, 'openingHours')).slice(0, 20)) {
    let days = []
    for (const part of clean(s, 300).replace(/(\d)\s*,/g, '$1;').split(/[;|]/)) {
      const m = /^\s*([a-z ,–-]*?)\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/i.exec(part)
      if (!m) continue
      if (m[1]) days = m[1].split(',').flatMap(r => { const [a, b] = r.split(/[-–]/).map(d => dayOf(d.trim())); if (b === undefined) return [a]; const l = []; for (let i = a, k = 0; i >= 0 && b >= 0 && k < 7; i = (i + 1) % 7, k++) { l.push(i); if (i === b) break } return l })
      add(days, clock(m[2]), clock(m[3]))
    }
  }
  const seen = new Set()
  return out.filter(h => { const k = `${h.day}${h.opens}${h.closes}`; return !seen.has(k) && seen.add(k) }).sort((a, b) => (a.day + 6) % 7 - (b.day + 6) % 7 || (a.opens < b.opens ? -1 : 1)).slice(0, 21)
}

export const phone = v => { const t = digits(clean(v, 40)).replace(/^tel:/i, ''); const d = t.replace(/[^\d+]/g, ''); return /^\+?\d{6,15}$/.test(d) ? { number: d, label: t.replace(/[^\d+()\s.-]/g, '').trim() || d } : null }
export const email = v => { const t = clean(v, 120).replace(/^mailto:/i, '').split('?')[0]; return /^[\w.+-]{1,64}@[a-z\d-]+(\.[a-z\d-]+)+$/i.test(t) ? t : null }
function addressOf(v) {
  const a = first(v)
  if (typeof a === 'string') return clean(a, 240) || null
  if (!a) return null
  const country = own(a, 'addressCountry')
  const parts = [own(a, 'streetAddress'), [own(a, 'postalCode'), own(a, 'addressLocality')].map(x => text(x, 80)).filter(Boolean).join(' '), own(a, 'addressRegion'), typeof country === 'object' ? own(country, 'name') : country].map(x => text(x, 120)).filter((x, i, l) => x && l.indexOf(x) === i)
  return parts.join(/[\u0600-\u06ff]/.test(parts[0] || '') ? '، ' : ', ') || null
}

const SOCIAL = [['facebook.com', 'Facebook'], ['instagram.com', 'Instagram'], ['x.com', 'X'], ['twitter.com', 'X'], ['linkedin.com', 'LinkedIn'], ['youtube.com', 'YouTube'], ['tiktok.com', 'TikTok'], ['pinterest.com', 'Pinterest'], ['t.me', 'Telegram'], ['github.com', 'GitHub'], ['threads.net', 'Threads'], ['bsky.app', 'Bluesky']]
function social(url) {
  const u = new URL(url), host = bare(u.hostname).replace(/^m\./, '')
  const hit = SOCIAL.find(([h]) => host === h || host.endsWith(`.${h}`))
  return hit && u.pathname.length > 1 && !/\/(share|sharer|intent|dialog|plugins|embed|watch|p|status)\b/i.test(u.pathname) ? { name: hit[1], url } : null
}
function whatsapp(url) {
  const u = new URL(url), host = bare(u.hostname)
  const n = host === 'wa.me' ? u.pathname.slice(1) : /(^|\.)whatsapp\.com$/.test(host) ? u.searchParams.get('phone') : null
  const d = n && n.replace(/\D/g, '')
  return d && /^\d{7,15}$/.test(d) ? d : null
}

/** Reads one page. `url` is the address it really came from. */
export function readPage(html, url) {
  html = String(html).slice(0, LIMIT.html)
  const out = {
    url: page(url), title: '', heading: '', description: '', siteName: '', language: '', direction: '', themeColour: '', canonical: null, noindex: false,
    links: [], menu: [], icons: [], feeds: [], stylesheets: [], manifest: null, alternates: [], css: '', products: [], articles: [], blocks: [],
    contact: { phones: [], emails: [], address: null, map: null, whatsapp: null, social: [] }, hours: [], business: null,
    broken: 0, cut: 0, microdata: false,
  }
  const og = Object.create(null)
  const body = collector(url)
  const blocks = []
  let nav = 0, header = 0, footer = 0, link = null, h1 = 0, shut = false, base = url
  const menus = { nav: [], header: [] }
  for (const t of tokens(html)) {
    body.take(t)
    if (t.text !== undefined) { if (link) link.title += t.text; if (h1) out.heading += t.text; shut = false; continue }
    if (h1 && t.open && (shut || t.open === 'br')) out.heading += ' '
    shut = !!t.close
    if (t.close) {
      if (t.close === 'nav') nav = Math.max(0, nav - 1)
      if (t.close === 'header') header = Math.max(0, header - 1)
      if (t.close === 'footer') footer = Math.max(0, footer - 1)
      if (t.close === 'h1') h1 = 0
      if (t.close === 'a' && link) { finish(link); link = null }
      continue
    }
    const a = t.attrs
    if (link) link.title += '\n'
    switch (t.open) {
      case 'html': out.language = clean(a.lang || '', 20).replace(/_/g, '-'); out.direction = clean(a.dir || '', 5).toLowerCase(); break
      case 'body': if (!out.direction) out.direction = clean(a.dir || '', 5).toLowerCase(); break
      case 'base': base = safeUrl(a.href, url) || url; break
      case 'title': if (!out.title) out.title = clean(t.raw, 200); break
      case 'nav': nav++; break
      case 'header': header++; break
      case 'footer': footer++; break
      case 'h1': if (!out.heading) h1 = 1; break
      case 'img': if (link && !link.title.trim()) link.title += a.alt || ''; break
      case 'style': out.css += `${t.raw}\n`; break
      case 'script': if (/^application\/ld\+json/i.test((a.type || '').trim())) blocks.push(t.raw); break
      case 'meta': {
        const key = (a.property || a.name || '').toLowerCase(), v = a.content || ''
        if (key && !(key in og)) og[key] = v
        break
      }
      case 'link': {
        const rel = (a.rel || '').toLowerCase().split(/\s+/)
        const href = safeUrl(a.href, base)
        if (!href) break
        if (rel.includes('canonical')) out.canonical = inside(a.href, url)
        else if (rel.includes('stylesheet')) out.stylesheets.push(href)
        else if (rel.includes('manifest')) out.manifest = href
        else if (rel.includes('icon') || rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed')) out.icons.push({ url: href, size: Math.max(0, ...(a.sizes || '').split(/\s+/).map(s => parseInt(s) || 0)) })
        else if (rel.includes('alternate') && /(rss|atom)\+xml/i.test(a.type || '')) { if (sameSite(href, url)) out.feeds.push(href) }
        else if (rel.includes('alternate') && a.hreflang) out.alternates.push({ language: clean(a.hreflang, 20), url: href })
        break
      }
      case 'a': if (link) finish(link); link = { href: a.href || '', title: '', label: a['aria-label'] || a.title || '', nav, header, footer }; break
    }
    if (/schema\.org\/(Product|Article|BlogPosting|NewsArticle)/i.test(a.itemtype || '')) out.microdata = true
    if (a.style && /#|rgb|hsl/i.test(a.style) && out.css.length < 2e6) out.css += `{${a.style}}\n`
  }
  if (link) finish(link)

  function finish(l) {
    // A menu entry with a description under its name: keep the name.
    const lines = l.title.split('\n').map(x => clean(x, 80)).filter(Boolean), whole = clean(l.title, 80)
    const title = (whole.length > 28 && lines.length > 1 ? lines[0] : whole) || clean(l.label, 80)
    const any = safeUrl(l.href, base, ['https:', 'http:', 'mailto:', 'tel:'])
    const c = out.contact
    if (!any || out.links.length > 2000 || c.phones.length > 50 || c.emails.length > 50 || c.social.length > 50) return
    if (any.startsWith('tel:')) { let v = l.href; try { v = decodeURIComponent(l.href) } catch {} const p = phone(v); if (p) c.phones.push(phone(title)?.number.replace(/\D/g, '').slice(-6) === p.number.slice(-6) ? { number: p.number, label: phone(title).label } : p); return }
    if (any.startsWith('mailto:')) { let v = l.href; try { v = decodeURIComponent(l.href) } catch {} const e = email(v); if (e) c.emails.push(e); return }
    const wa = whatsapp(any)
    if (wa) { c.whatsapp ||= wa; return }
    if (/^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple\.com)/i.test(any)) { c.map ||= any; return }
    const s = social(any)
    if (s) { if (!c.social.some(x => x.url === s.url)) c.social.push(s); return }
    const u = inside(l.href, base)
    if (!u || /\.(pdf|zip|jpe?g|png|webp|svg|gif|mp4|docx?|xlsx?)$/i.test(new URL(u).pathname)) return
    out.links.push({ url: u, title, footer: !!l.footer })
    if (title && !l.footer && !/^#/.test(l.href) && !(p => p === '/' || /^\/(index|home|accueil)\.\w+$/i.test(p))(new URL(u).pathname)) {
      if (l.nav) menus.nav.push({ title, url: u })
      else if (l.header) menus.header.push({ title, url: u })
    }
  }

  const menu = menus.nav.length > 1 ? menus.nav : menus.header
  out.menu = menu.filter((m, i) => menu.findIndex(x => x.url === m.url) === i).slice(0, 14)
  out.heading = clean(out.heading, 200)
  out.description = plain(og.description || og['og:description'] || '', 300)
  out.siteName = clean(og['og:site_name'] || og['application-name'] || og['apple-mobile-web-app-title'] || '', 80)
  out.themeColour = clean(og['theme-color'] || '', 40)
  out.noindex = /noindex/i.test(og.robots || '')
  out.image = picture(og['og:image'] || og['og:image:url'] || og['twitter:image'], url)
  out.blocks = body.result()

  // The canonical address is the name of the page. One that sends every page to the home page is a mistake, so it is ignored.
  const raw = page(url), root = u => new URL(u).pathname === '/' && !new URL(u).search
  if (out.canonical && root(out.canonical) && !root(raw)) out.canonical = null
  const here = out.url = out.canonical || raw

  // JSON-LD: a flat walk with a limit, so depth and size cannot hurt.
  const nodes = []
  let visits = 0
  for (const raw of blocks.slice(0, 40)) {
    const data = parseLoose(raw)
    if (data === undefined) { out.broken++; continue }
    const queue = [data]
    for (let i = 0; i < queue.length; i++) {
      if (nodes.length >= LIMIT.nodes || visits++ >= LIMIT.visits) { out.cut++; break }
      const v = queue[i], push = x => { if (x && typeof x === 'object' && queue.length < LIMIT.visits) queue.push(x) }
      if (Array.isArray(v)) for (let k = 0; k < v.length && k < LIMIT.visits; k++) push(v[k])
      else if (v && typeof v === 'object') {
        nodes.push(v)
        for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item', 'hasPart', 'blogPost', 'about', 'publisher', 'department', 'location', 'hasOfferCatalog']) if (Object.hasOwn(v, k)) push(v[k])
      }
    }
  }
  const is = (n, re) => typesOf(n).some(t => re.test(t))
  const PRODUCT = /^(Product|ProductGroup|ProductModel|IndividualProduct|Vehicle|Car|Book)$/, ARTICLE = /^(\w*Article|BlogPosting|Report|Recipe|HowTo)$/
  const products = nodes.filter(n => is(n, PRODUCT)), articles = nodes.filter(n => is(n, ARTICLE))
  // The one item without an address, or with the address of the home page, is the page itself.
  const gather = (nodes, address, make) => {
    const urls = nodes.map(n => { const u = address(n, url); return u && root(u) && !root(raw) ? null : u }), own_ = nodes.filter((n, i) => !urls[i] && (nodes.length === 1 || own(n, 'url') === undefined || address(n, url))), alone = own_.length === 1
    const groups = new Map()
    nodes.forEach((n, i) => { const u = urls[i] || (alone && own_[0] === n ? here : null); if (!u) return; const id = itemId(u); groups.has(id) ? groups.get(id).nodes.push(n) : groups.set(id, { u, nodes: [n] }) })
    const self = new Set([itemId(raw), itemId(here)]), all = []
    for (const [id, g] of groups) {
      const mine = self.has(id), item = make(g.nodes, url, mine ? here : g.u, here)
      if (item) all.push(mine ? { ...item, also: [...new Set([id, ...self])].filter(x => x !== item.id) } : item)
    }
    const kept = unique(all)
    out.cut += Math.max(0, all.length - LIMIT.items)
    return kept
  }
  out.products = gather(products, addressOfProduct, productOf)
  out.articles = gather(articles, addressOfArticle, articleOf)
  const crumbs = nodes.find(n => is(n, /^BreadcrumbList$/))
  if (crumbs && out.products.length === 1 && !out.products[0].category) {
    const names = list(own(crumbs, 'itemListElement')).slice(0, 10).map(e => text(own(e, 'name') ?? own(e, 'item'), 60)).filter(Boolean)
    if (names.length > 2) out.products[0].category = names[names.length - 2]
  }
  for (const n of nodes) {
    if (is(n, /^WebSite$/)) out.siteName ||= text(own(n, 'name'), 80)
    const isPlace = is(n, /(Organization|Business|Store|Shop|Restaurant|Cafe|Bakery|Salon|Hotel|Clinic|Dentist|Place|Corporation|Service|School|NGO)$/)
    if (!isPlace) continue
    out.business ||= { name: text(own(n, 'name'), 80), description: plain(first(own(n, 'description')) ?? '', 300), logo: images(own(n, 'logo'), url)[0] || null }
    const c = out.contact
    for (const p of [...list(own(n, 'telephone')), ...list(own(n, 'contactPoint')).map(x => own(x, 'telephone'))]) { const x = phone(p); if (x) c.phones.unshift(x) }
    for (const e of [...list(own(n, 'email')), ...list(own(n, 'contactPoint')).map(x => own(x, 'email'))]) { const x = email(e); if (x) c.emails.unshift(x) }
    c.address ||= addressOf(own(n, 'address'))
    c.map ||= safeUrl(first(own(n, 'hasMap')), url, ['https:'])
    for (const s of list(own(n, 'sameAs')).slice(0, 20)) { const u = safeUrl(s, url), x = u && social(u); if (x && !c.social.some(y => y.url === x.url)) c.social.push(x) }
    if (!out.hours.length) out.hours = hoursOf(n)
  }

  // Open Graph, for pages without JSON-LD.
  const type = clean(og['og:type'] || '', 40).toLowerCase()
  const title = clean(og['og:title'] || '', 200) || out.heading || out.title
  const self = { id: itemId(here), url: here, also: itemId(raw) === itemId(here) ? [] : [itemId(raw)], source: here }
  const amount = og['product:price:amount'] || og['og:price:amount']
  if (!out.products.length && (type.includes('product') || amount) && title) {
    const code = currency(og['product:price:currency'] || og['og:price:currency']), price = parsePrice(amount, code)
    out.products.push({ ...self, title: clean(title, 160), summary: out.description, body: out.description ? [{ type: 'p', text: out.description }] : [], facts: [], images: out.image ? [out.image] : [], price, currency: code, stock: stock(og['product:availability'] || og['og:availability']), from: false, ...(price === null && amount ? { priceText: clean(amount, 40) } : {}), category: clean(og['product:category'] || '', 60) || null, brand: clean(og['product:brand'] || '', 60) || null })
  }
  // SEO plugins call every page an "article". Only one with a date of publication is.
  if (!out.articles.length && !out.products.length && type === 'article' && og['article:published_time'] && title) {
    out.articles.push({ ...self, title, summary: out.description, body: [], images: out.image ? [out.image] : [], date: date(og['article:published_time']), author: /^https?:/.test(og['article:author'] || '') ? null : clean(og['article:author'] || '', 80) || null })
  }
  const mine = out.articles.length === 1 && out.articles[0].url === here ? out.articles[0] : null
  if (mine) {
    if (!mine.body.length) mine.body = story(out.blocks, mine)
    if (!mine.images.length && out.image) mine.images = [out.image]
    if (!mine.summary) mine.summary = out.description
  }
  if (out.products.length === 1 && !out.products[0].images.length && out.image) out.products[0].images = [out.image]
  const key = (l, k) => l.filter((x, i) => l.findIndex(y => k(y) === k(x)) === i)
  out.contact.phones = key(out.contact.phones, p => p.number.replace(/\D/g, '').slice(-8)).slice(0, 3)
  out.contact.emails = key(out.contact.emails, e => e.toLowerCase()).slice(0, 3)
  return out
}

/** The text of an article without its own title and lead picture, which the app shows itself. */
export const story = (blocks, item) => blocks.filter(b => !(b.type === 'h2' && b.text === item.title) && !(b.type === 'img' && item.images.includes(b.url)))

function parseLoose(raw) {
  const t = raw.trim().replace(/^<!--|-->$/g, '').replace(/^\s*(?:\/\*\s*)?(?:\/\/\s*)?<!\[CDATA\[(?:\s*\*\/)?|(?:\/\*\s*)?(?:\/\/\s*)?\]\]>(?:\s*\*\/)?\s*$/g, '').trim()
  for (const s of [t, t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')]) { try { return JSON.parse(s) } catch {} }
  return undefined
}
const unique = l => { const seen = new Set(); return l.filter(x => x && !seen.has(x.id) && seen.add(x.id)).slice(0, LIMIT.items) }

/* ---------- feeds ---------- */

/** RSS 2.0 and Atom. */
export function readFeed(xml, url) {
  xml = String(xml).slice(0, LIMIT.html)
  const items = []
  let at = 0
  while (items.length < 200) {
    const m = /<(item|entry)[\s>]/g
    m.lastIndex = at
    const open = m.exec(xml)
    if (!open) break
    const end = xml.indexOf(`</${open[1]}>`, open.index)
    if (end < 0) break
    at = end
    const part = xml.slice(open.index, end)
    const tag = name => { const o = new RegExp(`<${name}(?:\\s[^>]{0,1000})?>`).exec(part); if (!o) return ''; const e = part.indexOf(`</${name}>`, o.index); const v = e < 0 ? '' : part.slice(o.index + o[0].length, e).trim(); return v.startsWith('<![CDATA[') ? v.slice(9).split(']]>')[0] : decode(v) }
    let href = tag('link')
    const pictures = []
    for (const t of tokens(part)) {
      if (t.open === 'link' && t.attrs.href && (t.attrs.rel || 'alternate') === 'alternate') href ||= decode(t.attrs.href)
      if ((t.open === 'enclosure' && /^image\//.test(t.attrs.type || '')) || (/^media:(content|thumbnail)$/.test(t.open || '') && !/^(video|audio)/.test(t.attrs.type || t.attrs.medium || ''))) pictures.push(t.attrs.url)
    }
    const link = inside(href, url), title = plain(tag('title'), 200)
    if (!link || !title) continue
    const body = toBlocks(tag('content:encoded') || tag('content') || '', url).filter(b => !/appeared first on/i.test(b.text || ''))
    const shown = [...new Set([...pictures.map(p => picture(p, url)), ...body.filter(b => b.type === 'img').map(b => b.url)])].filter(Boolean).slice(0, 1)
    const item = { id: itemId(link), url: link, title, summary: plain(tag('description') || tag('summary'), 220).replace(/\s*The post .* appeared first on .*$/i, ''), body, images: shown, date: date(tag('pubDate') || tag('published') || tag('updated') || tag('dc:date')), author: plain(tag('dc:creator') || tag('name'), 80) || null, source: page(url) }
    item.body = story(item.body, item)
    items.push(item)
  }
  return unique(items)
}
export const isFeed = t => /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]{0,2000}?-->\s*)?(?:<\?xml-stylesheet[^>]*>\s*)?<(rss|feed|rdf:RDF)[\s>]/i.test(String(t).slice(0, 4000))

/* ---------- keeping a copy up to date ---------- */

/** New facts win, but an empty or shorter answer never removes text that was already known. */
export function mergeItem(old, now) {
  if (!old) return now
  const out = { ...old }
  for (const [k, v] of Object.entries(now)) if (v !== null && v !== '' && !(Array.isArray(v) && !v.length)) out[k] = v
  if (JSON.stringify(now.body || []).length < JSON.stringify(old.body || []).length * 0.6) out.body = old.body
  if ('price' in now) { if (now.price === null) out.from = old.from; else delete out.priceText }
  if (old.also || now.also) out.also = [...new Set([...(old.also || []), ...(now.also || [])])].filter(x => x !== out.id)
  return out
}

/**
 * Brings the copy up to date and returns { content, changed, read, failed }. `load(url)` returns { status, text, url }.
 *
 * The lists and feeds in `content.refresh` are read every time. Items they do not confirm are read from their own
 * pages, `pages` of them per call, the longest unchecked first, so every item has its turn.
 * `checked` on an item is the time of the last answer that confirmed its price and stock.
 * An item disappears when its own page is gone, or leads elsewhere after its list no longer shows it.
 * `only` checks one item and nothing else.
 */
export async function refresh(content, load, { now = Date.now(), pages = 12, only = null } = {}) {
  const stamp = new Date(now).toISOString(), site = content.site.url
  const kinds = { products: content.products.map(i => ({ ...i })), articles: content.articles.map(i => ({ ...i })) }
  const index = { products: new Map(), articles: new Map() }
  const enter = (k, i) => { for (const id of [...(i.also || []), i.id]) index[k].set(id, i) }
  for (const k of ['products', 'articles']) for (const i of kinds[k]) enter(k, i)
  const drop = (k, i) => { kinds[k] = kinds[k].filter(x => x !== i); for (const [id, x] of index[k]) if (x === i) index[k].delete(id) }
  let read = 0, failed = 0, hours = content.hours
  const ask = async url => {
    try {
      const r = await load(url)
      if (r.status === 404 || r.status === 410) { read++; return { gone: true } }
      if (r.status !== 200 || !sameSite(r.url || url, site)) { failed++; return null }
      read++
      return { text: r.text, at: r.url || url }
    } catch { failed++; return null }
  }
  // `own` means that `fresh` comes from the item's own page: then even "no price" is an answer.
  const apply = (k, item, fresh, own) => {
    const { id, url, source } = item, sure = own || k === 'articles' || ((fresh.price !== null || item.price === null) && (fresh.stock || !item.stock))
    Object.assign(item, mergeItem(item, fresh), { id, url: own ? fresh.url : url, source })
    if (own && k === 'products') Object.assign(item, { price: fresh.price, currency: fresh.currency, stock: fresh.stock, from: fresh.from })
    delete item.priceText
    if (sure) { item.checked = stamp; delete item.tried }
  }

  const missing = new Set()
  if (!only) for (const target of content.refresh || []) {
    if (!sameSite(target, site)) continue
    const a = await ask(target)
    if (!a || a.gone) continue
    const feed = isFeed(a.text), p = feed ? { products: [], articles: readFeed(a.text, target) } : readPage(a.text, a.at)
    if (p.hours?.length) hours = p.hours
    for (const k of ['products', 'articles']) {
      const seen = new Set()
      for (const i of p[k]) {
        let item = index[k].get(i.id)
        if (item) apply(k, item, i, !!i.also)
        else { const { priceText, ...rest } = i; item = { ...rest, checked: stamp }; kinds[k].push(item); enter(k, item) }
        seen.add(item)
      }
      if (!feed && seen.size) for (const i of kinds[k]) if (i.source === target && !seen.has(i)) missing.add(i)
    }
  }

  const last = i => i.tried || i.checked || ''
  const waiting = only ? ['products', 'articles'].flatMap(k => kinds[k].filter(i => i.id === only).map(i => [k, i]))
    : ['products', 'articles'].flatMap(k => kinds[k].filter(i => i.checked !== stamp).map(i => [k, i])).sort(([, a], [, b]) => missing.has(b) - missing.has(a) || (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0)).slice(0, pages)
  for (const [k, item] of waiting) {
    const a = await ask(item.url)
    if (a?.gone) { drop(k, item); continue }
    if (!a) { item.tried = stamp; continue }
    const p = readPage(a.text, a.at), found = p[k].find(i => i.id === item.id || item.also?.includes(i.id) || i.also?.includes(item.id))
    if (!found) {
      if (missing.has(item) && itemId(p.url) !== itemId(item.url)) drop(k, item)
      else item.tried = stamp
      continue
    }
    const twin = index[k].get(found.id)
    if (twin && twin !== item) { drop(k, item); apply(k, twin, { ...found, also: [...(found.also || []), item.id] }, true); enter(k, twin); continue }
    const was = item.id
    apply(k, item, found, true)
    if (found.id !== was) { item.id = found.id; item.also = [...new Set([...(item.also || []), was])].filter(x => x !== item.id); enter(k, item) }
  }

  const next = { ...content, hours, products: kinds.products.slice(0, LIMIT.items), articles: byDate(kinds.articles).slice(0, LIMIT.items) }
  const facts = c => JSON.stringify(c, (k, v) => k === 'checked' || k === 'tried' ? undefined : v)
  return { content: next, changed: facts(next) !== facts(content), read, failed }
}
export const byDate = l => [...l].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
