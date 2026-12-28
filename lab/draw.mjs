// The drawings of the lab site, as SVG. lab/pictures holds them as PNG, because shops use bitmap pictures.
// Eight colours, as if printed with four inks: ink, ivory, violet and lime, and the neutrals between them.
const C = { ink: '#14150f', dark: '#3f3e3c', stone: '#b9b4ab', sand: '#e2e0da', ivory: '#f4f2ec', white: '#ffffff', violet: '#6b3fd4', lime: '#c9f24d' }
const svg = (w, h, bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`
const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const line = (d, stroke, w) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const o = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`
const at = (x, y, rot, s, body) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${body}</g>`
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i, i * 360 / n)).join('')
// A leaf that points up from 0,0. Half of it is darker, as folded paper.
const leaf = (len, wide, a = C.lime, b = C.dark) => p(`M0 0C${-wide} ${-len * .3} ${-wide} ${-len * .75} 0 ${-len}Z`, a) + p(`M0 0C${wide} ${-len * .3} ${wide} ${-len * .75} 0 ${-len}Z`, b)

const radish = () => at(0, 0, 0, 1,
  at(0, -150, -30, 1, leaf(210, 74)) + at(0, -150, 32, 1, leaf(200, 70)) + at(0, -150, 2, 1, leaf(250, 80, C.lime, C.ink)) +
  p('M0-170C70-170 92-110 88-30C84 60 50 130 14 190C8 230 4 250 0 290C-4 250-8 230-14 190C-50 130-84 60-88-30C-92-110-70-170 0-170Z', C.violet) +
  p('M-68 90C-48 130-28 160-14 190C-8 230-4 250 0 290C4 250 8 230 14 190C28 160 48 130 68 90C40 112-30 116-68 90Z', C.white) +
  p('M-58-110C-70-70-70-20-62 30C-46 10-44-70-32-130C-44-128-54-122-58-110Z', C.ivory))
const carrot = (c = C.ivory, d = C.stone) => at(0, -150, -24, 1, leaf(190, 40)) + at(0, -150, 24, 1, leaf(180, 40)) + at(0, -150, 0, 1, leaf(230, 46, C.lime, C.stone)) +
  p('M0-172C60-172 82-140 74-88C58 40 26 170 0 270C-26 170-58 40-74-88C-82-140-60-172 0-172Z', c) + p('M0-172C60-172 82-140 74-88C58 40 26 170 0 270C10 120 24-60 0-172Z', d) +
  line('M-62-70L-24-62M-46 10L-14 18M44-30L16-24M28 80L6 86', C.ink, 7)
const pod = () => p('M-270 40C-190-120 150-150 270-30C190 130-150 160-270 40Z', C.lime) + p('M-236 36C-160-70 140-100 240-24C160 76-140 110-236 36Z', C.dark) +
  [[-150, 22, 40], [-72, 6, 48], [18, -6, 52], [108, -14, 46], [180, -20, 32]].map(([x, y, r]) => o(x, y, r, C.lime) + p(`M${x - r * .55} ${y - r * .2}A${r * .6} ${r * .6} 0 0 1 ${x} ${y - r * .62}`, 'none', `stroke="${C.white}" stroke-width="8" stroke-linecap="round"`)).join('') +
  line('M-270 40C-310 52-330 30-346 0', C.lime, 16) + line('M270-30C300-40 316-60 312-86', C.lime, 10)
const tomatoCut = () => o(0, 0, 206, C.ink) + o(0, 0, 176, C.stone) + o(0, 0, 44, C.ivory) +
  ring(5, (i, a) => at(0, 0, a, 1, p('M-14-52C-70-70-92-120-62-146C-30-166 30-166 62-146C92-120 70-70 14-52C6-48-6-48-14-52Z', C.ink) + [[-34, -124], [0, -136], [34, -124], [-22, -92], [22, -92]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="13" fill="${C.lime}" transform="rotate(${x * .6} ${x} ${y})"/>`).join('')))
const beet = () => o(0, 0, 210, C.ink) + [[186, C.ivory], [162, C.violet], [136, C.ivory], [110, C.violet], [84, C.ivory], [58, C.violet], [32, C.ivory], [12, C.violet]].map(([r, c]) => o(0, 0, r, c)).join('')
const sunflower = () => ring(18, (i, a) => at(0, 0, a, 1, p('M0-90C-50-150-34-230 0-262C34-230 50-150 0-90Z', i % 2 ? C.ivory : C.stone))) + o(0, 0, 118, C.ink) + ring(20, (i, a) => at(0, 0, a, 1, o(0, -98, 7, C.lime))) + ring(14, (i, a) => at(0, 0, a, 1, o(0, -70, 7, C.stone))) + ring(8, (i, a) => at(0, 0, a, 1, o(0, -42, 7, C.lime))) + o(0, 0, 12, C.stone)
const chilli = (c = C.ink, d = C.dark) => p('M-40-150C10-176 58-150 60-90C64 20 40 130-60 220C-40 120-60 30-70-50C-76-100-70-134-40-150Z', c) + p('M60-90C64 20 40 130-60 220C0 120 22 0 14-162C44-150 58-126 60-90Z', d) + p('M-52-138C-30-190 40-190 56-128C30-146-20-150-52-138Z', C.lime) + line('M2-172C0-210 14-232 40-246', C.lime, 16)
const pumpkin = () => `<ellipse cx="-130" cy="20" rx="104" ry="150" fill="${C.stone}"/><ellipse cx="130" cy="20" rx="104" ry="150" fill="${C.stone}"/><ellipse cx="-72" cy="20" rx="100" ry="168" fill="${C.sand}"/><ellipse cx="72" cy="20" rx="100" ry="168" fill="${C.sand}"/><ellipse cx="0" cy="24" rx="76" ry="176" fill="${C.white}"/>` + p('M-26-146C-20-190-34-226-62-250L-10-268C16-240 30-196 28-146Z', C.lime) + at(20, -160, 74, 1, leaf(190, 70, C.lime, C.ink))
const onion = () => p('M0-250C10-190 40-168 92-140C190-88 214-10 196 66C176 150 90 196 0 196C-90 196-176 150-196 66C-214-10-190-88-92-140C-40-168-10-190 0-250Z', C.ink) +
  [[.86, C.white], [.74, C.violet], [.64, C.white], [.5, C.violet], [.4, C.white], [.24, C.violet], [.15, C.white]].map(([s, c]) => `<g transform="translate(0 ${28 * (1 - s)}) scale(${s})">${p('M0-214C14-170 44-156 92-132C184-84 208-10 190 64C170 146 86 188 0 188C-86 188-170 146-190 64C-208-10-184-84-92-132C-44-156-14-170 0-214Z', c)}</g>`).join('') + line('M-30 196L-44 236M-10 198L-14 246M12 198L18 244M34 196L50 232', C.ink, 7)
const basil = () => line('M0 280C-6 140 0 0 0-120', C.ink, 16) + at(0, 150, -66, 1, leaf(210, 104)) + at(0, 150, 66, 1, leaf(210, 104)) + at(0, 20, -56, 1, leaf(220, 112, C.lime, C.ink)) + at(0, 20, 56, 1, leaf(220, 112, C.lime, C.ink)) + at(0, -110, -40, 1, leaf(150, 74)) + at(0, -110, 40, 1, leaf(150, 74)) + at(0, -120, 0, 1, leaf(150, 66, C.ivory, C.lime))
const corn = () => { let k = ''; for (let r = 0; r < 15; r++) for (let c = -3; c <= 3; c++) { const y = -236 + r * 32, half = 104 * Math.sqrt(Math.max(0, 1 - ((y - 20) / 290) ** 2)); const w = half * 2 / 7; k += `<rect x="${(c * w - w / 2 + 2).toFixed(1)}" y="${y}" width="${(w - 4).toFixed(1)}" height="27" rx="9" fill="${(r * 3 + c * 5) % 7 === 0 ? C.lime : (r + c) % 5 === 0 ? C.stone : C.ivory}"/>` } return p('M0-262C90-230 118-80 108 60C96 200 50 262 0 262C-50 262-96 200-108 60C-118-80-90-230 0-262Z', C.dark) + k + p('M-10 290C-150 220-190 60-150-110C-110 0-60 120-6 190Z', C.lime) + p('M10 290C150 220 190 60 150-110C110 0 60 120 6 190Z', C.stone) + p('M0 300C-70 240-90 130-70 30C-30 120 0 180 0 300Z', C.stone) + p('M0 300C70 240 90 130 70 30C30 120 0 180 0 300Z', C.lime) }
const poppy = () => p('M0-10C-150 40-240-60-190-160C-140-240-30-220 0-150C30-220 140-240 190-160C240-60 150 40 0-10Z', C.white) + p('M0-20C-170-40-200 110-110 160C-40 196 0 130 0 100C0 130 40 196 110 160C200 110 170-40 0-20Z', C.sand) + o(0, 0, 58, C.ink) + ring(16, (i, a) => at(0, 0, a, 1, line('M0-62L0-92', C.ink, 6) + o(0, -96, 8, C.ink))) + o(0, 0, 26, C.lime) + ring(6, (i, a) => at(0, 0, a, 1, line('M0 0L0-22', C.ink, 5)))

const S = 600
export const packets = {
  'breakfast-radish': svg(S, S, C.sand, at(300, 300, 14, 1.02, radish())),
  'amber-carrot': svg(S, S, C.ink, at(150, 330, -10, .92, carrot()) + at(450, 330, 10, .92, carrot(C.stone, C.dark)) + at(300, 312, 0, 1.06, carrot())),
  'tall-pea': svg(S, S, C.ink, at(312, 180, -18, .84, pod()) + at(292, 424, -18, .84, pod())),
  'market-tomato': svg(S, S, C.ivory, at(300, 306, 10, 1.14, tomatoCut())),
  'candy-beetroot': svg(S, S, C.stone, at(286, 312, 0, 1.16, beet()) + at(300, 76, 34, .9, leaf(120, 44)) + at(300, 82, -20, .9, leaf(140, 44, C.lime, C.ink))),
  'giant-sunflower': svg(S, S, C.dark, at(300, 300, 6, 1.06, sunflower())),
  'long-red-chilli': svg(S, S, C.sand, at(170, 306, 14, 1, chilli()) + at(330, 316, 2, 1.06, chilli(C.violet, C.ink)) + at(478, 310, -10, 1, chilli())),
  'winter-squash': svg(S, S, C.dark, at(300, 340, 0, 1.12, pumpkin())),
  'red-onion': svg(S, S, C.ivory, at(300, 318, 0, 1.12, onion())),
  'broad-basil': svg(S, S, C.stone, at(300, 308, 0, 1.0, basil())),
  'golden-corn': svg(S, S, C.ink, at(300, 300, 18, 1.04, corn())),
  'field-poppy': svg(S, S, C.stone, at(196, 220, -8, .92, poppy()) + at(428, 418, 24, .8, poppy()) + line('M196 330C200 440 190 520 180 600M428 500C430 540 424 570 420 600', C.ink, 12) + at(188, 520, -58, .8, leaf(130, 34))),
}

const W = 1200, H = 800
const sprout = (x, y, s = 1, t = 0) => at(x, y, t, s, line('M0 0C-4-30 2-60 0-86', C.ink, 11) + at(0, -84, -58, 1, leaf(74, 34)) + at(0, -84, 58, 1, leaf(74, 34)))
const soil = (y, a = C.dark) => `<rect y="${y}" width="${W}" height="${H - y}" fill="${a}"/>`
const stones = [[90, 700, 16], [330, 740, 11], [520, 690, 9], [760, 746, 18], [1010, 700, 12], [1130, 640, 10], [220, 610, 8], [900, 610, 9]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r}" fill="${C.ink}"/>`).join('')
const depth = [[130, 40, 10], [340, 90, 16], [560, 150, 22], [790, 220, 28], [1040, 300, 40]]
export const stories = {
  'how-deep': svg(W, H, C.sand, o(210, 130, 78, C.white) + soil(360) + stones + depth.map(([x, d, r], i) => line(`M${x} 360L${x} ${360 + d}`, C.stone, 4) + `<ellipse cx="${x}" cy="${360 + d + r}" rx="${r * 1.15}" ry="${r}" fill="${[C.white, C.ivory, C.violet, C.lime, C.ivory][i]}"/>` + line(`M${x - 34} 360L${x + 34} 360`, C.stone, 4) + sprout(x, 360, .75 + i * .2)).join('')),
  'saving-tomato-seed': svg(W, H, C.ivory, `<rect y="600" width="${W}" height="200" fill="${C.stone}"/>` + at(360, 400, -8, 1.24, tomatoCut()) + `<rect x="720" y="230" width="300" height="440" rx="44" fill="${C.white}" stroke="${C.ink}" stroke-width="10"/><rect x="744" y="400" width="252" height="246" rx="26" fill="${C.dark}"/><rect x="746" y="150" width="248" height="90" rx="14" fill="${C.ink}"/>` + [[790, 450], [850, 500], [920, 440], [950, 540], [800, 580], [880, 600], [830, 420], [960, 470], [780, 520], [910, 560]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="16" fill="${C.lime}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')),
  'first-warm-week': svg(W, H, C.sand, soil(610) + [100, 210, 320, 430, 540].map((x, i) => sprout(x, 612, .9 + (i % 3) * .16)).join('') + [[590, 452], [556, 500], [600, 520], [534, 440], [566, 560], [616, 574]].map(([x, y]) => p(`M${x} ${y}c-12 18-12 30 0 34c12-4 12-16 0-34Z`, C.violet)).join('') + p('M760 330L620 408L596 372L748 236Z', C.ink) + p('M752 250H1040L1070 610H722Z', C.stone) + p('M900 250H1040L1070 610H912Z', C.dark) + line('M806 250C816 110 1010 110 1024 250', C.ink, 26) + line('M1050 330C1180 320 1180 520 1064 540', C.ink, 26) + at(606, 392, 58, 1, `<rect x="-60" y="-16" width="120" height="32" rx="10" fill="${C.ink}"/>`)),
  'four-square-metres': svg(W, H, C.ivory, (() => { const bed = (x, y, w, h, body) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.stone}"/><rect x="${x + 18}" y="${y + 18}" width="${w - 36}" height="${h - 36}" fill="${C.ink}"/>${body}`; const cab = (x, y, s, a, b) => at(x, y, 0, s, ring(8, (i, d) => at(0, 0, d, 1, leaf(62, 34, a, b))) + o(0, 0, 12, C.white)); let r = ''; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) r += cab(150 + i * 98, 140 + j * 98, .74, j % 2 ? C.lime : C.stone, C.dark); let q = ''; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) q += o(690 + i * 80, 128 + j * 66, 21, C.violet) + at(690 + i * 80, 128 + j * 66, i * 50, .32, leaf(74, 34) + at(0, 0, 120, 1, leaf(74, 34)) + at(0, 0, 240, 1, leaf(74, 34))); let t = ''; for (let i = 0; i < 9; i++) t += at(168 + i * 108, 595, i * 24, .27, sunflower()); return bed(70, 60, 452, 356, r) + bed(610, 60, 520, 316, q) + bed(70, 490, 1060, 210, t) })()),
  'peas-on-string': svg(W, H, C.sand, line('M120 0V800M420 0V800M720 0V800M1020 0V800', C.white, 8) + line('M0 170H1200M0 430H1200M0 690H1200', C.white, 5) + [120, 420, 720, 1020].map((x, i) => line(`M${x} 800C${x - 70} 660 ${x + 80} 560 ${x} 430C${x - 70} 310 ${x + 60} 220 ${x + (i % 2 ? 8 : -8)} ${90 + i * 26}`, C.ink, 14) + [[-1, 620], [1, 500], [-1, 360], [1, 240]].map(([d, y]) => at(x + d * 12, y, d * 62, .9, leaf(120, 58, C.lime, i % 2 ? C.dark : C.ink))).join('')).join('') + at(290, 330, 62, .52, pod()) + at(880, 560, 118, .52, pod()) + at(590, 600, 74, .44, pod())),
}

/** The pea pod of the logo, drawn in one or two colours. */
export const mark = (a, b) => p('M14 60C24 20 74 6 106 24C98 70 46 88 14 60Z', a) + o(44, 52, 11, b) + o(66, 45, 12, b) + o(86, 35, 8, b)
export const icon = svg(1024, 1024, C.ink, `<g transform="translate(-22 118) scale(8.9)">${mark(C.lime, C.ink)}</g>`)
