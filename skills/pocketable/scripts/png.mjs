// Reads and writes PNG files, and draws the app icons. Only Node's own zlib is used.
import { deflateSync, inflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { parseColour } from './colour.mjs'

const SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = b => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(type, data) {
  const b = Buffer.alloc(data.length + 12)
  b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8)
  return b
}

/** `pixels` holds RGBA. With alpha false the file has no transparency channel at all, as the App Store asks. */
export function encode({ width, height, pixels }, { alpha = true } = {}) {
  const n = alpha ? 4 : 3, raw = Buffer.alloc(height * (width * n + 1))
  for (let y = 0, o = 0; y < height; y++) {
    raw[o++] = 1
    for (let x = 0; x < width; x++) for (let k = 0; k < n; k++) { const i = (y * width + x) * 4 + k; raw[o++] = pixels[i] - (x ? pixels[i - 4] : 0) }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = alpha ? 6 : 2
  return Buffer.concat([SIGN, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/** Size and kind only: enough to judge a file without decoding it. Returns null if it is not a PNG. */
export function info(b) {
  if (b.length < 33 || !b.subarray(0, 8).equals(SIGN) || b.toString('latin1', 12, 16) !== 'IHDR') return null
  let trns = false
  for (let i = 8; i + 12 <= b.length;) { const len = b.readUInt32BE(i), type = b.toString('latin1', i + 4, i + 8); if (type === 'tRNS') trns = true; if (type === 'IDAT') break; i += len + 12 }
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), depth: b[24], type: b[25], interlaced: b[28] === 1, alpha: b[25] === 4 || b[25] === 6 || trns }
}

/** Decodes the common kinds: 8 bits per channel, not interlaced, up to 4096 pixels wide. */
export function decode(b) {
  const h = info(b)
  if (!h) throw new Error('not a PNG file')
  if (h.depth !== 8 || h.interlaced || ![0, 2, 3, 4, 6].includes(h.type)) throw new Error('this kind of PNG is not supported')
  if (!h.width || !h.height || h.width > 4096 || h.height > 4096) throw new Error('the PNG is too large')
  const data = []
  let colours = null, clear = null
  for (let i = 8; i + 12 <= b.length;) {
    const len = b.readUInt32BE(i), type = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + len)
    if (type === 'IDAT') data.push(d); else if (type === 'PLTE') colours = d; else if (type === 'tRNS') clear = d; else if (type === 'IEND') break
    i += len + 12
  }
  const n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[h.type], row = h.width * n
  const raw = inflateSync(Buffer.concat(data), { maxOutputLength: (row + 1) * h.height + 1024 })
  if (raw.length < (row + 1) * h.height) throw new Error('the PNG is damaged')
  const pixels = Buffer.alloc(h.width * h.height * 4)
  let prev = Buffer.alloc(row)
  for (let y = 0; y < h.height; y++) {
    const f = raw[y * (row + 1)], line = Buffer.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)))
    for (let x = 0; x < row; x++) {
      const a = x >= n ? line[x - n] : 0, u = prev[x], c = x >= n ? prev[x - n] : 0
      let add = 0
      if (f === 1) add = a; else if (f === 2) add = u; else if (f === 3) add = (a + u) >> 1
      else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? u : c }
      line[x] += add
    }
    for (let x = 0; x < h.width; x++) {
      const i = x * n, o = (y * h.width + x) * 4
      if (h.type === 3) { const k = line[i]; if (!colours || k * 3 + 2 >= colours.length) throw new Error('the PNG is damaged'); pixels.set([colours[k * 3], colours[k * 3 + 1], colours[k * 3 + 2], clear && k < clear.length ? clear[k] : 255], o) }
      else if (n < 3) pixels.set([line[i], line[i], line[i], n === 2 ? line[i + 1] : 255], o)
      else pixels.set([line[i], line[i + 1], line[i + 2], n === 4 ? line[i + 3] : 255], o)
    }
    prev = line
  }
  return { width: h.width, height: h.height, pixels }
}

/* ---------- drawing ---------- */

export const canvas = (size, colour) => { const pixels = Buffer.alloc(size * size * 4); if (colour) { const c = parseColour(colour); for (let i = 0; i < pixels.length; i += 4) pixels.set([...c, 255], i) } return { width: size, height: size, pixels } }

let letters
/** The first character of the name that can be drawn, or null. */
export function letterOf(name) {
  letters ||= JSON.parse(readFileSync(new URL('./letters.json', import.meta.url), 'utf8'))
  for (const raw of String(name).normalize('NFC').replace(/^ال(?=\S{2})/, '')) { const c = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ة': 'ه', 'ى': 'ی' }[raw] || raw.toUpperCase(); if (Object.hasOwn(letters, c)) return c }
  return null
}

function edges(path) {
  const out = []
  let x = 0, y = 0, sx = 0, sy = 0
  for (const [, op, rest] of path.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const p = rest.trim().split(' ').map(Number)
    if (op === 'M') { [x, y] = p; sx = x; sy = y }
    else if (op === 'L') { out.push([x, y, p[0], p[1]]); [x, y] = p }
    else if (op === 'Q') { const [cx, cy, ex, ey] = p; let px = x, py = y; for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t, nx = u * u * x + 2 * u * t * cx + t * t * ex, ny = u * u * y + 2 * u * t * cy + t * t * ey; out.push([px, py, nx, ny]); px = nx; py = ny } x = ex; y = ey }
    else { if (x !== sx || y !== sy) out.push([x, y, sx, sy]); x = sx; y = sy }
  }
  return out
}

/** Fills a shape in the middle of the picture, `scale` of its height or width at most. Smooth edges by 4 lines per pixel and exact widths. */
function fill(img, path, colour, scale) {
  const shape = edges(path), xs = shape.flatMap(e => [e[0], e[2]]), ys = shape.flatMap(e => [e[1], e[3]])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const size = img.width, k = size * scale / Math.max(maxX - minX, maxY - minY), SUB = 4
  const px = x => size / 2 + (x - (minX + maxX) / 2) * k, py = y => size / 2 - (y - (minY + maxY) / 2) * k
  const lines = shape.map(([a, b, c, d]) => [px(a), py(b), px(c), py(d)]).filter(l => l[1] !== l[3])
  const cover = new Float32Array(size), c = parseColour(colour)
  for (let y = 0; y < size; y++) {
    cover.fill(0)
    let any = false
    for (let s = 0; s < SUB; s++) {
      const at = y + (s + 0.5) / SUB, hits = []
      for (const [x1, y1, x2, y2] of lines) if ((y1 <= at) !== (y2 <= at)) hits.push([x1 + (at - y1) / (y2 - y1) * (x2 - x1), y2 > y1 ? 1 : -1])
      hits.sort((a, b) => a[0] - b[0])
      for (let i = 0, w = 0; i < hits.length - 1; i++) {
        w += hits[i][1]
        if (!w) continue
        any = true
        const from = Math.max(0, hits[i][0]), to = Math.min(size, hits[i + 1][0])
        for (let x = Math.floor(from); x < to; x++) cover[x] += (Math.min(x + 1, to) - Math.max(x, from)) / SUB
      }
    }
    if (any) for (let x = 0; x < size; x++) if (cover[x] > 0) blend(img.pixels, (y * size + x) * 4, c, Math.min(1, cover[x]))
  }
  return img
}
function blend(p, i, c, a) {
  const under = p[i + 3] / 255, out = a + under * (1 - a)
  for (let k = 0; k < 3; k++) p[i + k] = Math.round((c[k] * a + p[i + k] * under * (1 - a)) / out)
  p[i + 3] = Math.round(out * 255)
}

// Used when no letter of the name can be drawn: a plain ring.
const RING = (() => { const arc = (r, back) => { const p = Array.from({ length: 49 }, (_, i) => { const t = (back ? -1 : 1) * i / 48 * 2 * Math.PI; return `${Math.round(r * Math.cos(t))} ${Math.round(r * Math.sin(t))}` }); return `M${p[0]}${p.slice(1).map(q => `L${q}`).join('')}Z` }; return arc(500) + arc(270, true) })()

/** Draws the letter on `img`, `scale` of the picture. */
export const drawLetter = (img, letter, colour, scale) => fill(img, letter ? letters[letter] : RING, colour, scale)

/** Puts a picture in the middle, `scale` of the width. Averages when it gets smaller, interpolates when it grows. `round` cuts the corners. */
export function place(img, pic, scale, round = 0) {
  const size = Math.round(img.width * scale), off = Math.round((img.width - size) / 2), fx = pic.width / size, fy = pic.height / size
  const r = size * round
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let edge = 1
    if (r) { const dx = Math.max(r - x - 0.5, x + 0.5 - (size - r), 0), dy = Math.max(r - y - 0.5, y + 0.5 - (size - r), 0); edge = Math.max(0, Math.min(1, r - Math.hypot(dx, dy) + 0.5)); if (dx === 0 || dy === 0) edge = 1; if (!edge) continue }
    const sum = [0, 0, 0, 0]
    let n = 0
    const nx = Math.max(2, Math.ceil(fx)), ny = Math.max(2, Math.ceil(fy))
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const sx = Math.max(0, (x + (a + 0.5) / nx) * fx - 0.5), sy = Math.max(0, (y + (b + 0.5) / ny) * fy - 0.5)
      const x0 = Math.min(pic.width - 1, Math.floor(sx)), y0 = Math.min(pic.height - 1, Math.floor(sy)), x1 = Math.min(pic.width - 1, x0 + 1), y1 = Math.min(pic.height - 1, y0 + 1), tx = sx - x0, ty = sy - y0
      for (const [qx, qy, w] of [[x0, y0, (1 - tx) * (1 - ty)], [x1, y0, tx * (1 - ty)], [x0, y1, (1 - tx) * ty], [x1, y1, tx * ty]]) {
        const i = (qy * pic.width + qx) * 4, al = pic.pixels[i + 3] * w
        for (let k = 0; k < 3; k++) sum[k] += pic.pixels[i + k] * al
        sum[3] += al
      }
      n++
    }
    if (sum[3] > 0) blend(img.pixels, ((y + off) * img.width + x + off) * 4, [0, 1, 2].map(k => sum[k] / sum[3]), Math.min(1, sum[3] / n / 255) * edge)
  }
  return img
}

/** The colour of the picture's edge when it is one solid colour, otherwise null. */
export function edgeColour(pic) {
  const at = (x, y) => [...pic.pixels.subarray((y * pic.width + x) * 4, (y * pic.width + x) * 4 + 4)]
  const w = pic.width - 1, h = pic.height - 1, m = Math.floor(w / 2)
  const spots = [[m, 1], [1, Math.floor(h / 2)], [w - 1, Math.floor(h / 2)], [m, h - 1], [2, 2], [w - 2, 2], [2, h - 2], [w - 2, h - 2]].map(p => at(...p)).filter(c => c[3] > 250)
  if (spots.length < 4 || spots.some(c => c.some((v, k) => Math.abs(v - spots[0][k]) > 10))) return null
  return spots[0].slice(0, 3)
}
