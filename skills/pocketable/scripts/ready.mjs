#!/usr/bin/env node
// Looks through an Expo app for the things that stop a store submission, and lists what only a person can do.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decode, info } from './png.mjs'
import { isReserved } from './create.mjs'

const HELP = `Usage: ready.mjs <app folder> [--json]

Reads the files of the app. Nothing is changed, uploaded or sent.

Exit code: 0 nothing to fix, 1 something to fix, 2 could not run.`

const SKIP = new Set(['node_modules', '.git', '.expo', 'dist', 'web-build', 'ios', 'android', '.gradle', 'coverage'])
function* walk(folder) {
  for (const e of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    if (e.isSymbolicLink() || SKIP.has(e.name) || /^dist-/.test(e.name)) continue
    const path = join(folder, e.name)
    if (e.isDirectory()) yield* walk(path); else yield path
  }
}

// Package, what it asks the person for, and the iOS key that must explain it.
const NEEDS = [
  ['expo-camera', 'camera', 'NSCameraUsageDescription'], ['expo-image-picker', 'photo library', 'NSPhotoLibraryUsageDescription'], ['expo-media-library', 'photo library', 'NSPhotoLibraryUsageDescription'],
  ['expo-location', 'location', 'NSLocationWhenInUseUsageDescription'], ['expo-contacts', 'contacts', 'NSContactsUsageDescription'], ['expo-calendar', 'calendar', 'NSCalendarsUsageDescription'],
  ['expo-audio', 'microphone', 'NSMicrophoneUsageDescription'], ['expo-av', 'microphone', 'NSMicrophoneUsageDescription'], ['expo-local-authentication', 'Face ID', 'NSFaceIDUsageDescription'], ['expo-tracking-transparency', 'tracking', 'NSUserTrackingUsageDescription'],
]
const TRACKERS = /^(@react-native-firebase\/analytics|firebase-analytics|react-native-fbsdk-next|@amplitude\/|@segment\/|mixpanel-react-native|posthog-react-native|react-native-appsflyer|react-native-adjust|react-native-google-mobile-ads|@sentry\/react-native|sentry-expo|react-native-clarity|@microsoft\/react-native-clarity)/
const DRAFT = /lorem ipsum|your (?:text|company|name|app|email) here|\[(?:insert|your|write|add) [^\]]{0,60}\]|texte? à remplacer|نص تجريبي|لوريم/i
// In the code and the settings of the app these are signs too. In a shop or an article they are ordinary words.
const PLACEHOLDER = new RegExp(`${DRAFT.source}|\\bxxx+\\b|coming soon|placeholder text|sample text`, 'i')
const UNFINISHED = /\b(?:TODO|FIXME|TBD)\b/ // in capitals only: "todo" is a Spanish word
const FICTION = /(?:^|[/@.\s"'(])(example\.(?:com|org|net)|[\w-]+\.example)(?=$|[/\s"'),?:])/i
const LOCAL = /^http:\/\/(localhost|127\.|10\.|192\.168\.|\[::1\])/
// A policy of one of these companies is not the policy of this app.
const OTHERS = /(^|\.)(google|apple|facebook|meta|instagram|whatsapp|stripe|paypal|shopify|microsoft|amazon|expo|twitter|x|tiktok|youtube|cloudflare|vercel)\.(com|dev|org|[a-z]{2})$/i
const isPolicy = v => { try { const u = new URL(v); return u.protocol === 'https:' && !OTHERS.test(u.hostname) } catch { return false } }
const LOGIN = /secureTextEntry|signInWith|createUserWith|\bsignUp\s*\(|\bsignIn\s*\(|expo-apple-authentication|@react-native-google-signin|supabase\.auth|firebase\/auth|@clerk\/|react-native-auth0/
const DELETE = /delete[-_ ]?(?:my[-_ ]?)?(?:account|user)|deleteUser|account[-_ ]?deletion|remove[-_ ]?account/i

export function ready(folder) {
  folder = resolve(folder)
  if (!existsSync(join(folder, 'package.json'))) throw new Error(`${folder} has no package.json`)
  const fix = [], look = [], passed = [], notChecked = []
  const bad = (what, how, where) => fix.push({ what, how, ...(where ? { where } : {}) })
  const see = (what, how, where) => look.push({ what, how, ...(where ? { where } : {}) })
  const read = f => { try { return readFileSync(join(folder, f)) } catch { return null } }
  const data = f => { const t = read(f); if (!t) return null; try { return JSON.parse(t.toString('utf8')) } catch { throw new Error(`${f} is not valid JSON`) } }

  const pkg = data('package.json'), deps = { ...pkg.dependencies }
  const dynamic = ['app.config.js', 'app.config.ts', 'app.config.mjs', 'app.config.cjs'].find(f => existsSync(join(folder, f)))
  const raw = data('app.json')
  if (!raw && !dynamic) throw new Error('There is no app.json. This check reads Expo apps')
  if (dynamic) notChecked.push(`${dynamic}: it is a program, so its result is not read here. Compare with "npx expo config"`)
  const app = raw ? raw.expo || raw : {}
  const eas = data('eas.json')

  /* identity */
  const FAKE = /^(com\.example|com\.anonymous|com\.yourcompany|com\.company|com\.test|host\.exp)\b|^com\.app$/i
  for (const [key, value, form] of [['ios.bundleIdentifier', app.ios?.bundleIdentifier, /^[A-Za-z][A-Za-z\d-]*(\.[A-Za-z\d-]+)+$/], ['android.package', app.android?.package, /^[A-Za-z][A-Za-z\d_]*(\.[A-Za-z][A-Za-z\d_]*)+$/]]) {
    if (!value) bad(`${key} is missing`, 'Choose an identifier from a domain you own, for example com.company.app. It can never change after the first upload')
    else if (FAKE.test(value)) bad(`${key} is a placeholder: ${value}`, 'Use a domain you own. It can never change after the first upload')
    else if (key === 'android.package' && value.split('.').some(isReserved)) bad(`${key} contains a word of the Java language: ${value}`, `Android refuses "${value.split('.').find(isReserved)}" as a part of it. Change that part`)
    else if (!form.test(value)) bad(`${key} has a wrong form: ${value}`, 'Letters and digits, in parts separated by dots')
    else passed.push(key)
  }
  if (!app.name) bad('The app has no name', 'Set "name" in app.json')
  else if ([...app.name].length > 30) bad(`The name has ${[...app.name].length} characters`, 'Both stores accept 30 at most')
  else passed.push('name')
  if (!/^\d+\.\d+(\.\d+)?$/.test(app.version || '')) bad(`The version is ${app.version ? `"${app.version}"` : 'missing'}`, 'Use three numbers, such as 1.0.0')
  else passed.push('version')
  const counted = eas?.build?.production?.autoIncrement || (app.ios?.buildNumber && app.android?.versionCode)
  if (!counted) see('Nothing raises the build number', 'Each upload needs a new one. Set "autoIncrement": true in the production profile of eas.json, or set ios.buildNumber and android.versionCode by hand')
  else passed.push('build number')

  /* pictures */
  const asset = f => typeof f === 'string' ? read(f) : null
  const iosIcon = typeof app.ios?.icon === 'string' && !app.ios.icon.endsWith('.icon') ? app.ios.icon : app.icon
  if (!iosIcon) bad('There is no app icon', 'Add a PNG of 1024 by 1024 pixels as "icon" in app.json')
  else {
    const file = asset(iosIcon), i = file && info(file)
    if (!file) bad(`The icon file is missing: ${iosIcon}`, 'Correct the path in app.json')
    else if (!i) bad(`The icon is not a PNG file: ${iosIcon}`, 'Export it as PNG')
    else {
      let clear = i.alpha
      if (clear) { try { const p = decode(file).pixels; clear = false; for (let k = 3; k < p.length; k += 4) if (p[k] < 255) { clear = true; break } if (!clear) see('The icon has a transparency channel, although nothing in it is transparent', 'Export it without alpha, to be safe', iosIcon) } catch {} }
      if (i.width !== 1024 || i.height !== 1024) bad(`The icon is ${i.width} by ${i.height} pixels`, 'Make it 1024 by 1024', iosIcon)
      if (clear) bad('The icon has transparent parts', 'Fill the whole square. The system cuts the corners itself', iosIcon)
      if (i.width === 1024 && i.height === 1024 && !clear) passed.push('icon')
    }
  }
  const front = app.android?.adaptiveIcon?.foregroundImage
  if (!front) see('No adaptive icon for Android', 'Without one, Android puts the icon in a white shape. Set android.adaptiveIcon')
  else if (!asset(front)) bad(`The Android icon file is missing: ${front}`, 'Correct the path in app.json')
  else passed.push('Android icon')
  const plugin = name => (Array.isArray(app.plugins) ? app.plugins : []).map(p => Array.isArray(p) ? p : [p]).find(p => p[0] === name)
  const splash = plugin('expo-splash-screen')?.[1] || app.splash
  if (!splash?.image) see('No splash screen picture', 'Set it in the expo-splash-screen plugin, or the first second of the app is blank')
  else if (!asset(splash.image) || (splash.dark?.image && !asset(splash.dark.image))) bad('A splash screen file is missing', 'Correct the path in app.json')
  else passed.push('splash screen')

  /* permissions */
  const plist = app.ios?.infoPlist || {}
  const texts = new Map(Object.entries(plist).filter(([k]) => /UsageDescription$/.test(k)))
  let asked = 0
  for (const [name, thing, key] of NEEDS) {
    if (!deps[name]) continue
    asked++
    const given = Object.entries(plugin(name)?.[1] || {}).filter(([k]) => /Permission$/.test(k)).map(([, v]) => v).filter(v => typeof v === 'string')
    const text = texts.get(key) ?? given[0]
    if (!text) bad(`${name} may ask for the ${thing}, and no text says why`, `Explain it in the ${name} plugin or in ios.infoPlist.${key}, or remove the package`)
  }
  for (const [k, v] of texts) if (typeof v !== 'string' || v.trim().length < 15 || PLACEHOLDER.test(v) || /^\s*(this app|the app|allow \$\(PRODUCT_NAME\)) (needs|requires|to) (access|use)?\s*(to )?(your |the )?\w+\.?\s*$/i.test(v)) bad(`The text of ${k} does not say why`, 'Write what the person gets from it, for example "To scan the code on your ticket"')
  const wide = (app.android?.permissions || []).map(p => String(p).replace('android.permission.', ''))
  if (wide.length) see(`Android permissions are asked for: ${wide.join(', ')}`, 'Remove those that no screen needs. Each one has to be explained in Play Console')
  if (!asked && !texts.size && !wide.length) passed.push('no permission is asked for')
  const trackers = Object.keys(deps).filter(d => TRACKERS.test(d))
  if (trackers.length) see(`Statistics or advertising packages: ${trackers.join(', ')}`, 'Declare what they collect in App Privacy (Apple) and Data safety (Google), and in the privacy policy')
  else passed.push('no known tracker')

  /* what is written in the files */
  const where = { http: [], local: [], words: [], fiction: [] }
  const content = existsSync(join(folder, 'src/content/content.json')) ? data('src/content/content.json') : null
  let login = null, deletion = false, total = 0
  // In a Pocketable app the policy has one place. Elsewhere, look for a setting or a link with that name.
  let policy = isPolicy(content?.links?.privacy)
  const framed = [], sources = new Map()
  const note = (list, file, line, text) => list.push(`${relative(folder, file)}:${line}  ${text.trim().slice(0, 90)}`)
  for (const file of walk(folder)) {
    if (!['.ts', '.tsx', '.js', '.jsx', '.json', '.mjs'].includes(extname(file)) || /package-lock\.json$|\.d\.ts$|\.test\.[jt]sx?$/.test(file) || statSync(file).size > 2e7) continue
    const name = relative(folder, file).replace(/\\/g, '/')
    // The reader is a copy of our own library. The content is looked at below, by what the app does with each part.
    if (name === 'src/content/reader.js' || name === 'src/content/content.json') continue
    total++
    const code = extname(file) !== '.json', text = readFileSync(file, 'utf8')
    if (code) { sources.set(name, text); if (/<WebView\b/.test(text)) framed.push(name) }
    if (code && !login && LOGIN.test(text)) login = name
    if (DELETE.test(text)) deletion = true
    if (!content) for (const m of text.slice(0, 2e6).matchAll(/["']?privacy(?:_?policy)?(?:_?ur[li]|_?link)?["']?\s*[:=]\s*["'`](https:\/\/[^"'`\s]+)|["'`](https:\/\/[^\s"'`<>]*(?:privacy|confidential|datenschutz|privacidad)[^\s"'`<>]*)["'`]/gi)) if ((m[1] || code) && isPolicy(m[1] || m[2])) policy = true
    text.split('\n').forEach((l, i) => {
      if (l.length > 20000) l = l.slice(0, 20000)
      const comment = code && /^\s*(\/\/|\*|\/\*)/.test(l)
      // Only an address that the app itself asks for. A link that opens in a browser may be http.
      const at = /["'`](http:\/\/([^\s"'`<>\\/:]+)[^\s"'`<>\\]*)/.exec(l)
      if (at && !comment && !/^(www\.w3\.org|schemas\.|schema\.org|ns\.adobe)/.test(at[2]) && !/openURL|openBrowser|href\s*=/.test(l)) note(LOCAL.test(at[1]) ? where.local : where.http, file, i + 1, at[1])
      const p = PLACEHOLDER.exec(l) || UNFINISHED.exec(l)
      if (p) note(where.words, file, i + 1, p[0])
      const f = !comment && FICTION.exec(l)
      if (f) note(where.fiction, file, i + 1, f[1])
    })
  }

  if (content) {
    const list = v => Array.isArray(v) ? v : [], say = (l, path, v) => l.push(`src/content/content.json  ${path}  ${String(v).slice(0, 90)}`)
    // The addresses the app reads or shows by itself, then the ones a person opens.
    const read_ = [['site.url', content.site?.url], ...list(content.refresh).map((u, i) => [`refresh[${i}]`, u])], opened = [['links.privacy', content.links?.privacy], ['links.terms', content.links?.terms], ['contact.map', content.contact?.map], ...list(content.contact?.social).map((s, i) => [`contact.social[${i}]`, s?.url])]
    for (const k of ['products', 'articles', 'pages']) list(content[k]).forEach((x, i) => {
      ;(k === 'pages' ? opened : read_).push([`${k}[${i}].url`, x?.url])
      for (const u of list(x?.images)) read_.push([`${k}[${i}].images`, u])
      for (const b of list(x?.body)) { if (b?.type === 'img') read_.push([`${k}[${i}].body`, b.url]); else if (DRAFT.test(b?.text)) say(where.words, `${k}[${i}].body`, DRAFT.exec(b.text)[0]) }
      for (const f of ['title', 'summary']) if (DRAFT.test(x?.[f])) say(where.words, `${k}[${i}].${f}`, x[f])
    })
    for (const f of ['name', 'headline', 'description']) if (DRAFT.test(content.site?.[f])) say(where.words, `site.${f}`, content.site[f])
    for (const [path, u] of read_) if (typeof u === 'string' && u.startsWith('http:')) say(LOCAL.test(u) ? where.local : where.http, path, u)
    for (const [path, u] of [...read_, ...opened, ...list(content.contact?.emails).map((e, i) => [`contact.emails[${i}]`, e])]) if (typeof u === 'string' && FICTION.test(u)) say(where.fiction, path, u)
  }
  const some = l => `${l.length} ${l.length === 1 ? 'place' : 'places'}`
  if (where.local.length) bad(`Addresses of your own computer in ${some(where.local)}`, 'Create the app again from the public https address', where.local.slice(0, 5))
  if (where.http.length) bad(`Addresses without encryption (http://) in ${some(where.http)}`, 'Change them to https://. iPhones refuse http by default', where.http.slice(0, 5))
  if (!where.http.length && !where.local.length) passed.push('everything the app loads uses https')
  if (where.words.length) bad(`Unfinished text in ${some(where.words)}`, 'Write the real text, or remove it', where.words.slice(0, 5))
  if (where.fiction.length) bad(`Example addresses in ${some(where.fiction)}`, 'Put your own', where.fiction.slice(0, 5))
  if (!where.words.length && !where.fiction.length) passed.push('no placeholder text')
  if (!policy) bad('No link to a privacy policy was found', 'Apple asks for it inside the app and in App Store Connect, Google in Play Console. In a Pocketable app: links.privacy in src/content/content.json')
  else passed.push('privacy policy link')
  if (login && !deletion) bad('The app has a login but no way to delete the account', 'Apple (5.1.1 v) asks for account deletion inside the app when accounts can be created. Google asks for it too, and for a web address', [login])
  else passed.push(login ? 'account deletion' : 'no login')
  // Which screens are a web page in a frame, directly or through a component of the app.
  const frames = new Set(framed.map(f => f.split('/').pop().replace(/\.\w+$/, '')))
  const inFrame = (f, t) => framed.includes(f) || [...t.matchAll(/from\s+["']([^"']+)["']/g)].some(m => /^[.@~]/.test(m[1]) && frames.has(m[1].split('/').pop()))
  const screens = [...sources].filter(([f]) => /^(src\/)?(app|screens|pages)\/|(^|\/)\w+Screen\.[jt]sx?$|^App\.[jt]sx?$|^src\/App\.[jt]sx?$/.test(f) && !/(^|\/)(_layout|\+[\w-]+)\.\w+$/.test(f))
  const web = screens.filter(([f, t]) => inFrame(f, t)), native = screens.length - web.length
  if (framed.length && native < 3 && web.length >= native) bad(`The app is a website in a frame: ${web.length || framed.length} of ${screens.length || framed.length} screens show a WebView`, 'App Review Guideline 4.2 refuses a repackaged website. Build real screens for the content', framed.slice(0, 5))
  else if (framed.length || deps['react-native-webview']) see('react-native-webview is used', 'Keep it to the pages that need it. If the app is mostly a website in a frame, expect a refusal under App Review Guideline 4.2')

  if (content) {
    const n = ['products', 'articles', 'pages'].reduce((s, k) => s + (content[k]?.length || 0), 0)
    if (!n) bad('The app has no content: no product, no article and no page', 'It would be refused as empty (4.2). Fill the blueprint and create the app again')
    else if (n < 5) see(`The app holds only ${n} ${n === 1 ? 'item' : 'items'}`, 'A thin app is often refused (4.2). Add what the phone can do better than the site')
    if (!content.contact?.phones?.length && !content.contact?.emails?.length) see('No phone number or email address in the app', 'People, and the reviewer, need a way to reach you')
  }

  /* screenshots */
  const shots = join(folder, 'store/screenshots'), found = existsSync(shots) ? [...walk(shots)].filter(f => /\.(png|jpe?g)$/i.test(f)) : []
  const iphone = found.map(f => info(readFileSync(f))).filter(i => i && [[1260, 2736], [1290, 2796], [1320, 2868], [1284, 2778], [1242, 2688]].some(([w, h]) => (i.width === w && i.height === h) || (i.width === h && i.height === w)))
  if (!iphone.length) see('No iPhone screenshots in store/screenshots', 'Apple: at least one, at most 10, for example 1320 by 2868 pixels, PNG or JPEG without transparency')
  else passed.push(`${iphone.length} iPhone screenshots`)
  if (found.length < 2) see('Fewer than two screenshots for Google Play', 'Google: 2 to 8 for phones, each side between 320 and 3840 pixels. Also a 512 by 512 icon and a 1024 by 500 feature graphic')
  if (app.ios?.supportsTablet) see('The app says that it supports iPad', 'Then Apple also asks for iPad screenshots (2064 by 2752), and tests it there')

  notChecked.push('How the app looks and behaves on a real phone', 'The build, the signing and the native code', 'Whether the content is correct and yours to publish', `Versions of the packages: run "npx expo-doctor"`)
  const human = [
    'Apple Developer Program membership and Google Play Console account, in the name of the owner of the site. Guideline 4.2.6 asks that the owner of the content submits the app, not an agency',
    'Signing: let EAS manage the certificates and the upload key, or do it in Xcode and Android Studio. Keep a copy of the Android key',
    'The questionnaires: App Privacy, Data safety, age rating, content rating, target audience',
    'Test on at least one real iPhone and one real Android phone: first start without internet, large text, VoiceOver and TalkBack',
    'Notes for the reviewer: what the app does that the website does not, a test login if there is one, and that you own the site',
    'If you sell digital goods or subscriptions: Apple and Google have their own payment rules. Physical goods may be paid outside of the store payment system',
    'Personal Google Play accounts created after 13 November 2023: a closed test with 12 testers during 14 days comes before the public release',
  ]
  return { folder, name: app.name || pkg.name, fix, look, passed, notChecked, onlyYou: human, files: total }
}

export function format(o) {
  const item = f => [`  ${f.what}`, `      ${f.how}`, ...(f.where || []).map(w => `      ${w}`)]
  return [`${o.name}: ${o.fix.length} to fix, ${o.look.length} to look at`,
    ...(o.fix.length ? ['', 'Fix before you submit:', ...o.fix.flatMap(item)] : []), ...(o.look.length ? ['', 'Look at:', ...o.look.flatMap(item)] : []),
    '', `Passed: ${o.passed.join(', ') || 'nothing'}`, '', 'Only you can do:', ...o.onlyYou.map(t => `  ${t}`), '', 'Not checked:', ...o.notChecked.map(t => `  ${t}`), '', 'A clean result is not an approval. The stores decide.'].join('\n')
}

export async function main(argv) {
  const folder = argv.find(a => !a.startsWith('--'))
  if (!folder || argv.includes('--help')) { console.log(HELP); return argv.includes('--help') ? 0 : 2 }
  const o = ready(folder)
  console.log(argv.includes('--json') ? JSON.stringify(o, null, 2) : format(o))
  return o.fix.length ? 1 : 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then(c => { process.exitCode = c }, e => { console.error(`Could not run: ${e.message}`); process.exitCode = 2 })
