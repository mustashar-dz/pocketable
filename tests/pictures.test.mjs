import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { brandColours, brandOf, contrast, palette, parseColour } from '../skills/pocketable/scripts/colour.mjs'
import { canvas, decode, drawLetter, edgeColour, encode, info, letterOf, place } from '../skills/pocketable/scripts/png.mjs'

test('png: written files are correct, also for another reader', () => {
  const img = canvas(3, '#0a141e'); img.pixels.set([255, 0, 0, 128], 4)
  const back = decode(encode(img)); assert.ok(back.pixels.equals(img.pixels)); assert.equal(info(encode(img, { alpha: false })).alpha, false)
  assert.equal(encode(canvas(1, '#000000')).toString('hex').slice(0, 16), '89504e470d0a1a0a')
})
test('png: reads every filter, grey and palette pictures, and refuses damaged ones', () => {
  const crcless = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); return b }
  const png = (w, h, kind, raw, extra = []) => { const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = kind; return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), crcless('IHDR', head), ...extra, crcless('IDAT', deflateSync(Buffer.from(raw))), crcless('IEND', Buffer.alloc(0))]) }
  const grey = decode(png(2, 5, 0, [0, 10, 20, 1, 10, 10, 2, 0, 0, 3, 5, 5, 4, 0, 10])).pixels
  assert.deepEqual([...Array(10).keys()].map(i => grey[i * 4]), [10, 20, 10, 20, 10, 20, 10, 20, 10, 30])
  const colours = crcless('PLTE', Buffer.from([1, 2, 3, 4, 5, 6])), clear = crcless('tRNS', Buffer.from([0]))
  assert.deepEqual([...decode(png(2, 1, 3, [0, 0, 1], [colours, clear])).pixels], [1, 2, 3, 0, 4, 5, 6, 255])
  assert.throws(() => decode(png(2, 1, 3, [0, 0, 9], [colours])), /damaged/); assert.throws(() => decode(png(90, 90, 0, [0, 1])), /damaged/); assert.throws(() => decode(png(9000, 9000, 0, [0])), /too large/); assert.throws(() => decode(Buffer.from('GIF89a')), /not a PNG/)
})
test('png: letters, rings and pictures are drawn in the middle', () => {
  assert.deepEqual(['Peascod', 'البذار', '4 Bakers', '東京', 'école', 'إبرة'].map(letterOf), ['P', 'ب', '4', null, 'É', 'ا'])
  for (const l of ['P', null]) {
    const { pixels } = drawLetter(canvas(100, '#ffffff'), l, '#000000', 0.5)
    const dark = []; for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 128) dark.push([i / 4 % 100, Math.floor(i / 400)])
    assert.ok(dark.length > 300); assert.deepEqual([Math.min(...dark.map(d => d[1])), Math.max(...dark.map(d => d[1]))], [25, 74])
  }
  const p = place(canvas(100), canvas(400, '#ff0000'), 0.5, 0.2).pixels
  assert.equal(p[(50 * 100 + 50) * 4 + 3], 255); assert.equal(p[(25 * 100 + 25) * 4 + 3], 0); assert.equal(p[3], 0)
  assert.deepEqual(edgeColour(canvas(50, '#336699')), [0x33, 0x66, 0x99]); assert.equal(edgeColour(canvas(50)), null)
})
test('colour: text can be read with any brand colour, in light and dark', () => {
  for (const brand of ['#000000', '#ffffff', '#ffd400', '#1f6b3b', '#ff0000', '#00ffff', '#777777', '#0000ff', '#c9f24d', '#f5b5c1']) for (const p of Object.values(palette(brand))) {
    const c = (a, b) => contrast(parseColour(p[a]), parseColour(p[b]))
    for (const [a, b] of [['ink', 'paper'], ['ink', 'surface'], ['soft', 'paper'], ['soft', 'surface'], ['accent', 'paper'], ['accent', 'surface'], ['onAccent', 'accent'], ['onBrand', 'brand']]) assert.ok(c(a, b) >= 4.49, `${brand} ${a} on ${b}: ${c(a, b).toFixed(2)}`)
  }
})
test('colour: a dark site keeps its ground, and each mode takes an accent that can be read as it is', () => {
  const { brand, accents } = brandOf([{ colour: '#6b3fd4' }, { colour: '#c9f24d' }], '#14150f'), p = palette(brand, accents)
  assert.deepEqual([p.light.brand, p.light.accent, p.dark.accent, p.dark.onAccent], ['#14150f', '#6b3fd4', '#c9f24d', '#14150f'])
  assert.equal(brandOf([{ colour: '#aa0000' }], '#ffffff').brand, '#aa0000'); assert.equal(brandOf([], '').brand, '#14150f')
  assert.ok(palette('#14150f', ['#777777', 'x']).dark.accent)
})
test('colour: the brand is found in a style sheet, not the button of another company', () => {
  assert.equal(brandColours(':root{--wp--preset--color--vivid-red:#cf2e2e;--primary:rgb(20 90 200)}.fb{background:#1877f2}.fb2{background:#1877f2}a{color:#333}')[0].colour, '#145ac8')
  assert.deepEqual(brandColours('a{color:#222;background:#fff}'), []); assert.equal(brandColours('', 'hsl(0, 100%, 50%)')[0].colour, '#ff0000'); assert.equal(parseColour('url(x)'), null)
})
test('colour: without any colour, the app stays in ink and ivory', () => {
  const allowed = new Set(['#14150f', '#f4f2ec', '#ffffff', '#6b3fd4', '#c9f24d', '#e2e0da', '#b9b4ab', '#3f3e3c'])
  for (const p of [palette('#14150f'), palette('#14150f', ['#6b3fd4', '#c9f24d'])]) for (const m of Object.values(p)) for (const [k, c] of Object.entries(m)) assert.ok(allowed.has(c), `${k} ${c}`)
})
