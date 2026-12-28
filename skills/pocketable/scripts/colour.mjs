// Colours: find the brand colour of a site, and derive readable light and dark palettes from it.

export function parseColour(s) {
  s = String(s).trim().toLowerCase()
  let m = /^#([\da-f]{3,8})$/.exec(s)
  if (m) {
    let h = m[1]
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('')
    if (h.length === 8 && parseInt(h.slice(6), 16) < 128) return null
    return h.length === 6 || h.length === 8 ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : null
  }
  m = /^(rgb|hsl)a?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(s)
  if (!m) return null
  if (m[5] !== undefined && Number(m[5]) / (m[6] ? 100 : 1) < 0.5) return null
  const [a, b, c] = [m[2], m[3], m[4]].map(Number)
  if (m[1] === 'rgb') return [a, b, c].every(x => x <= 255) ? [a, b, c].map(Math.round) : null
  return fromHsl(a % 360, Math.min(b, 100) / 100, Math.min(c, 100) / 100)
}
export const hex = c => `#${c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`
export const isHex = s => typeof s === 'string' && /^#[\da-f]{6}$/.test(s)

function fromHsl(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
  return [f(0), f(8), f(4)].map(Math.round)
}
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  if (!d) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}
const luminance = c => { const [r, g, b] = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** WCAG contrast between two colours, 1 to 21. */
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
export const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t))
const chroma = c => (Math.max(...c) - Math.min(...c)) / 255

/** Moves the lightness until the colour can be read on `on`. The hue stays. */
export function readable(c, on, min = 4.5) {
  const [h, s, l] = toHsl(c), dark = luminance(on) > 0.4
  for (let i = 0; i <= 100; i++) { const t = fromHsl(h, s, dark ? l * (1 - i / 100) : l + (1 - l) * i / 100); if (contrast(t, on) >= min) return t }
  return dark ? [0, 0, 0] : [255, 255, 255]
}

// Colours of other companies' buttons, which say nothing about this brand.
const FOREIGN = new Set(['#1877f2', '#3b5998', '#4267b2', '#25d366', '#128c7e', '#1da1f2', '#e4405f', '#e1306c', '#0a66c2', '#0077b5', '#ff0000', '#bd081c', '#e60023', '#0000ee', '#4285f4', '#34a853', '#fbbc05', '#ea4335'])

/** Scores the colours of a style sheet. Returns [{ colour, score }], the most likely brand colour first. */
export function brandColours(css, theme) {
  const score = new Map()
  const add = (value, n, own) => { const c = parseColour(value); if (!c) return; const k = hex(c); if ((!own && FOREIGN.has(k)) || chroma(c) < 0.12) return; const l = luminance(c); if (l > 0.93) return; score.set(k, (score.get(k) || 0) + n) }
  if (theme) add(theme, 25, true)
  const COLOUR = /#[\da-f]{3,8}\b|(?:rgb|hsl)a?\([^()]{3,60}\)/gi
  const parts = css.slice(0, 3e6).split(/[;{}]/)
  let button = false
  for (const p of parts) {
    if (p.length > 5000) continue
    const at = p.indexOf(':')
    const name = (at < 0 ? p : p.slice(0, at)).trim().toLowerCase()
    if (at < 0 || !/^[\w-]+$/.test(name)) { button = /btn|button|cta/i.test(p); continue }
    if (/^--wp--preset|^--bs-/.test(name)) continue
    const found = p.slice(at + 1).match(COLOUR)
    if (!found) continue
    const n = name.startsWith('--') ? (/brand|primary|accent|main|theme/.test(name) ? 18 : 3) : /^background/.test(name) ? (button ? 8 : 2) : 1
    for (const f of found.slice(0, 6)) add(f, n)
  }
  return [...score].map(([colour, n]) => ({ colour, score: Math.round(n * (0.6 + chroma(parseColour(colour)))) })).sort((a, b) => b.score - a.score || (a.colour < b.colour ? -1 : 1)).slice(0, 8)
}

const DARK = '#14150f'

/** The brand colour of a site and one accent. A site with a dark neutral theme colour keeps it, and its strongest colour becomes the accent. */
export function brandOf(candidates, theme) {
  const t = parseColour(theme || ''), first = candidates[0]?.colour
  if (t && chroma(t) < 0.12 && luminance(t) < 0.06) return { brand: hex(t), accents: candidates.slice(0, 4).map(c => c.colour) }
  return { brand: first || DARK, accents: [] }
}

const N = { white: '#ffffff', ivory: '#f4f2ec', sand: '#e2e0da', stone: '#b9b4ab', dark: '#3f3e3c', ink: DARK }
/** Neutral grounds and text, with the colours of the site on top. Every pair used for text reaches 4.5:1. The tests check it for many brand colours. */
export function palette(brandHex, accents = []) {
  const brand = parseColour(brandHex) || parseColour(DARK), white = parseColour(N.white), ink = parseColour(DARK)
  const on = c => hex(contrast(white, c) >= 4.5 ? white : ink)
  const wanted = accents.map(parseColour).filter(Boolean)
  const make = ({ paper, surface, line, text, soft }, dark) => {
    // The masthead keeps the brand colour itself. In the dark a very light brand is toned down a little.
    // A middle grey on which neither white nor ink can be read is made a little darker.
    const toned = dark && luminance(brand) > 0.5 ? mix(brand, ink, 0.12) : brand
    const block = contrast(white, toned) >= 4.5 || contrast(ink, toned) >= 4.5 ? toned : readable(toned, white)
    // The first accent that can be read as it is. If none can, the first one is made lighter or darker.
    const ground = parseColour(surface), fits = c => contrast(c, ground) >= 4.5 && (contrast(white, c) >= 4.5 || contrast(ink, c) >= 4.5)
    // A site without any colour gets ink on light ground and ivory on dark ground.
    const plain = !wanted.length && chroma(brand) < 0.12 ? parseColour(dark ? N.ivory : N.ink) : null
    let accent = plain || wanted.find(fits) || readable(wanted[0] || brand, ground)
    if (!fits(accent)) accent = readable(accent, ground, 5.5)
    return { paper, surface, line, ink: text, soft, brand: hex(block), onBrand: on(block), accent: hex(accent), onAccent: on(accent) }
  }
  return {
    light: make({ paper: N.white, surface: N.ivory, line: N.sand, text: N.ink, soft: N.dark }, false),
    dark: make({ paper: N.ink, surface: N.dark, line: N.dark, text: N.ivory, soft: N.stone }, true),
  }
}
