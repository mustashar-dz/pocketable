// A small seed shop with a journal, to try Pocketable on. Everything in it is invented.
//   node lab/server.mjs            English, http://localhost:4020
//   node lab/server.mjs --arabic   Arabic, right to left, http://localhost:4021
import { createServer } from 'node:http'
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sites } from './content.mjs'
import { mark } from './draw.mjs'

const file = path => readFileSync(new URL(path, import.meta.url))
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function lab({ arabic = false, seen = [] } = {}) {
  const s = sites[arabic ? 'ar' : 'en'], w = s.words
  const logo = `<svg viewBox="0 0 120 86" width="46" height="33" aria-hidden="true">${mark('var(--brand)', 'var(--lime)')}</svg>`
  const row = b => b[0] === 'h' ? `<h2>${esc(b[1])}</h2>` : b[0] === 'q' ? `<blockquote><p>${esc(b[1])}</p></blockquote>` : b[0] === 'l' ? `<li>${esc(b[1])}</li>` : `<p>${esc(b[1])}</p>`
  const prose = body => body.map(row).join('').replace(/(?:<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`)
  const when = d => new Intl.DateTimeFormat(arabic ? 'ar-AE-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d))
  const hours = `<table class="hours"><caption>${w.hours}</caption>${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = s.hours.find(x => x[0] === d); return `<tr><th scope="row">${s.days[d]}</th><td>${h ? `${h[1]} – ${h[2]}` : w.closed}</td></tr>` }).join('')}</table>`

  const server = createServer((req, res) => {
    const root = `http://${req.headers.host}`, path = decodeURIComponent(new URL(req.url, root).pathname)
    seen.push(path)
    const send = (status, type, body) => { res.writeHead(status, { 'content-type': type, 'access-control-allow-origin': '*' }); res.end(body) }
    if (path === '/site.css') return send(200, 'text/css', file('site.css'))
    let m = /^\/(pictures|fonts)\/([a-z-]+\.(png|woff2))$/.exec(path)
    if (m) { try { return send(200, m[3] === 'png' ? 'image/png' : 'font/woff2', file(`${m[1]}/${m[2]}`)) } catch { return send(404, 'text/plain', 'Not found') } }
    if (path === '/robots.txt') return send(200, 'text/plain', `User-agent: *\nDisallow: /basket\n\nSitemap: ${root}/sitemap.xml\n`)

    const pic = id => `${root}/pictures/${id}.png`
    const product = p => ({ '@type': 'Product', name: p.title, url: `${root}/seeds/${p.id}`, image: pic(p.id), description: p.text, category: p.category, additionalProperty: p.facts.map(f => ({ '@type': 'PropertyValue', ...f })), offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: s.currency, availability: `https://schema.org/${p.stock === 'in' ? 'InStock' : 'OutOfStock'}` } })
    const card = p => `<li><a href="/seeds/${p.id}"><img src="/pictures/${p.id}.png" alt="" width="450" height="450" loading="lazy"><span class="name">${esc(p.title)}</span></a><span class="price">${p.stock === 'in' ? s.price(p.price) : w.out}</span></li>`
    const page = (title, body, { head = '', description = s.description, image = pic('icon'), type = 'website' } = {}) => send(200, 'text/html; charset=utf-8', `<!doctype html>
<html lang="${s.lang}" dir="${s.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title === s.name ? `${s.name}: ${s.tagline}` : `${title} | ${s.name}`)}</title><meta name="description" content="${esc(description)}">
<meta property="og:site_name" content="${s.name}"><meta property="og:title" content="${esc(title)}"><meta property="og:type" content="${type}"><meta property="og:image" content="${image}">
<meta name="theme-color" content="#14150f"><link rel="stylesheet" href="/site.css">${arabic ? '' : '<link rel="icon" type="image/png" sizes="1024x1024" href="/pictures/icon.png">'}
<link rel="alternate" type="application/rss+xml" title="${s.menu['/journal']}" href="/feed.xml">${head}</head><body>
<header class="top"><a class="logo" href="/">${logo}<span>${s.name}</span></a><nav aria-label="${w.home}">${Object.entries(s.menu).map(([u, t]) => `<a href="${u}"${path.startsWith(u) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><a class="basket" href="/basket">${w.basket} (0)</a></header>
<main>${body}</main>
<footer><p>${s.name}, ${s.addressLine}</p><p><a href="tel:${s.phone.replace(/ /g, '')}" dir="ltr">${s.phone}</a> <a href="mailto:${s.email}">${s.email}</a>${s.whatsapp ? ` <a href="https://wa.me/${s.whatsapp}">WhatsApp</a>` : ''}</p><p><a href="/delivery">${s.shipping[0]}</a> <a href="/privacy">${w.privacy}</a></p></footer></body></html>`)

    if (path === '/') {
      const [a, ...rest] = s.stories
      return page(s.name, `<section class="hero"><div class="say"><h1>${s.hero.map(l => `<span>${l}</span>`).join(' ')}</h1><p>${s.lead}</p><a class="button" href="/seeds">${w.all}</a></div>${['breakfast-radish', 'tall-pea', 'giant-sunflower', 'market-tomato', 'candy-beetroot', 'long-red-chilli'].map(id => `<a class="tile" href="/seeds/${id}"><img src="/pictures/${id}.png" alt="${esc(s.products.find(p => p.id === id).title)}" width="450" height="450"></a>`).join('')}</section>
<section class="sow"><h2>${w.sow}</h2><ol>${s.products.slice(0, 8).map(p => `<li><a href="/seeds/${p.id}">${esc(p.title)}</a><span>${esc(p.facts[0].value)}</span><span>${s.price(p.price)}</span></li>`).join('')}</ol></section>
<section class="notes"><h2>${w.notes}</h2><a class="lead" href="/journal/${a.id}"><img src="/pictures/${a.id}.png" alt="" width="1200" height="800"><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p></a><ul>${rest.map(x => `<li><a href="/journal/${x.id}"><img src="/pictures/${x.id}.png" alt="" width="240" height="160"><span>${esc(x.title)}</span></a></li>`).join('')}</ul></section>
<section class="visit"><div><h2>${w.visit}</h2><p>${s.addressLine}</p><p><a href="tel:${s.phone.replace(/ /g, '')}" dir="ltr">${s.phone}</a></p></div>${hours}</section>`, {
        head: ld({ '@context': 'https://schema.org', '@type': 'Store', name: s.name, description: s.description, url: root, telephone: s.phone, email: s.email, address: { '@type': 'PostalAddress', ...s.address }, openingHoursSpecification: s.hours.map(([d, opens, closes]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: DAY[d], opens, closes })) }),
      })
    }
    if (path === '/seeds') return page(s.menu['/seeds'], `<h1 class="title">${w.all}</h1>${[...new Set(s.products.map(p => p.category))].map(c => `<section class="shelf"><h2>${c}</h2><ul class="cards">${s.products.filter(p => p.category === c).map(card).join('')}</ul></section>`).join('')}${arabic ? '' : '<p class="plain">Cannot choose? Take the <a href="/seeds/surprise-packet">surprise packet</a>.</p>'}`, {
      head: ld({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: s.products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: product(p) })) }),
    })
    // Planted: the structured data of this page is broken, as it happens on real sites. `inspect` has to say so.
    if (path === '/seeds/surprise-packet' && !arabic) return page('Surprise packet', '<h1 class="title">Surprise packet</h1><div class="prose"><p>Five kinds that we choose for the month you order in.</p></div>', { head: '<script type="application/ld+json">{"@type":"Product","name":"Surprise packet","offers":{"price": 9.50 "priceCurrency"</script>' })
    m = /^\/seeds\/([a-z-]+)$/.exec(path)
    const p = m && s.products.find(x => x.id === m[1])
    if (p) return page(p.title, `<article class="product"><img src="/pictures/${p.id}.png" alt="${esc(p.title)}" width="900" height="900"><div><p class="kind">${p.category}</p><h1>${esc(p.title)}</h1><p class="big">${s.price(p.price)} <small>${w.packet}</small></p>${p.text.split('\n').map(t => `<p>${esc(t)}</p>`).join('')}<table>${p.facts.map(f => `<tr><th scope="row">${f.name}</th><td>${f.value}</td></tr>`).join('')}</table><p>${p.stock === 'in' ? `<button class="button">${w.buy}</button>` : `<strong>${w.out}</strong>`}</p></div></article>`, { head: ld({ '@context': 'https://schema.org', ...product(p) }), description: p.text.split('\n')[0], image: pic(p.id), type: 'product' })
    if (path === '/journal') return page(s.menu['/journal'], `<h1 class="title">${s.menu['/journal']}</h1><ul class="stories">${s.stories.map(a => `<li><a href="/journal/${a.id}"><img src="/pictures/${a.id}.png" alt="" width="1200" height="800" loading="lazy"><h2>${esc(a.title)}</h2></a><p>${esc(a.summary)}</p><time datetime="${a.date}">${when(a.date)}</time></li>`).join('')}</ul>`)
    m = /^\/journal\/([a-z-]+)$/.exec(path)
    const a = m && s.stories.find(x => x.id === m[1])
    if (a) return page(a.title, `<article class="story"><h1>${esc(a.title)}</h1><p class="by">${esc(a.author)}, <time datetime="${a.date}">${when(a.date)}</time></p><img src="/pictures/${a.id}.png" alt="" width="1200" height="800"><div class="prose">${prose(a.body)}</div></article>`, { head: ld({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.title, description: a.summary, datePublished: a.date, author: { '@type': 'Person', name: a.author }, image: pic(a.id), url: `${root}/journal/${a.id}` }), description: a.summary, image: pic(a.id), type: 'article' })
    const text = (title, paragraphs, more = '') => page(title, `<h1 class="title">${title}</h1><div class="prose">${paragraphs.map(t => `<p>${esc(t)}</p>`).join('')}</div>${more}`, { description: paragraphs[0] })
    if (path === '/about') return text(s.menu['/about'], s.about)
    if (path === '/visit') return page(w.visit, `<section class="visit"><div><h1>${w.visit}</h1><p>${s.addressLine}</p><p><a href="tel:${s.phone.replace(/ /g, '')}" dir="ltr">${s.phone}</a></p><p><a href="mailto:${s.email}">${s.email}</a></p></div>${hours}</section>`)
    if (path === '/delivery') return text(s.shipping[0], s.shipping.slice(1))
    if (path === '/privacy') return text(w.privacy, s.privacy)
    if (path === '/basket') return text(w.basket, ['0'])
    if (path === '/feed.xml') return send(200, 'application/rss+xml; charset=utf-8', `<?xml version="1.0" encoding="utf-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${s.name}</title><link>${root}</link>${s.stories.map(x => `<item><title>${esc(x.title)}</title><link>${root}/journal/${x.id}</link><description>${esc(x.summary)}</description><dc:creator>${esc(x.author)}</dc:creator><pubDate>${new Date(x.date).toUTCString()}</pubDate><enclosure url="${pic(x.id)}" type="image/png" length="1"/><content:encoded><![CDATA[${prose(x.body)}]]></content:encoded></item>`).join('')}</channel></rss>`)
    if (path === '/sitemap.xml') return send(200, 'application/xml', `<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/seeds', '/journal', '/about', '/visit', '/delivery', '/privacy', ...s.products.map(x => `/seeds/${x.id}`), ...s.stories.map(x => `/journal/${x.id}`)].map(u => `<url><loc>${root}${u}</loc></url>`).join('')}</urlset>`)
    send(404, 'text/html; charset=utf-8', '<!doctype html><title>Not found</title><h1>Not found</h1>')
  })
  return server
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arabic = process.argv.includes('--arabic'), port = arabic ? 4021 : 4020
  lab({ arabic }).listen(port, '127.0.0.1', () => console.log(`${sites[arabic ? 'ar' : 'en'].name}: http://localhost:${port}`))
}
