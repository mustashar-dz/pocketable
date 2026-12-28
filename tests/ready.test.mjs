import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ready } from '../skills/pocketable/scripts/ready.mjs'
import { canvas, encode } from '../skills/pocketable/scripts/png.mjs'
import { clean_, edit, temp } from './helpers.mjs'

test('ready: a finished app has nothing to fix', async () => {
  const o = ready(await clean_())
  assert.deepEqual(o.fix, []); assert.deepEqual(o.look, []); assert.ok(o.onlyYou.length > 4)
})
test('ready: finds every planted fault', async () => {
  const dir = await clean_(), faults = [
    [/bundleIdentifier is a placeholder/, d => edit(d, 'app.json', a => { a.expo.ios.bundleIdentifier = 'com.example.x' })],
    [/android\.package is missing/, d => edit(d, 'app.json', a => { delete a.expo.android.package })],
    [/version is "1"/, d => edit(d, 'app.json', a => { a.expo.version = '1' })],
    [/name has 31 characters/, d => edit(d, 'app.json', a => { a.expo.name = 'x'.repeat(31).replace(/x/g, 'a') })],
    [/icon is 512 by 512/, d => writeFileSync(join(d, 'assets/icon.png'), encode(canvas(512, '#112233'), { alpha: false }))],
    [/transparent parts/, d => writeFileSync(join(d, 'assets/icon.png'), encode(canvas(1024)))],
    [/icon file is missing/, d => rmSync(join(d, 'assets/icon.png'))],
    [/splash screen file is missing/, d => rmSync(join(d, 'assets/splash.png'))],
    [/expo-camera may ask for the camera/, d => edit(d, 'package.json', p => { p.dependencies['expo-camera'] = '1' })],
    [/NSCameraUsageDescription does not say why/, d => edit(d, 'app.json', a => { a.expo.ios.infoPlist.NSCameraUsageDescription = 'Camera' })],
    [/No link to a privacy policy/, d => edit(d, 'src/content/content.json', c => { c.links.privacy = null })],
    [/no way to delete the account/, d => writeFileSync(join(d, 'src/app/login.tsx'), 'export const x = <TextInput secureTextEntry />')],
    [/Unfinished text in 1 place/, d => edit(d, 'src/content/content.json', c => { c.site.description = 'Lorem ipsum dolor' })],
    [/without encryption/, d => edit(d, 'src/content/content.json', c => { c.products[0].url = 'http://www.bakehouse.com/p/1' })],
    [/your own computer/, d => edit(d, 'src/content/content.json', c => { c.site.url = 'http://localhost:3000/' })],
    [/Example addresses/, d => edit(d, 'src/content/content.json', c => { c.contact.emails = ['me@example.com'] })],
  ]
  for (const [re, plant] of faults) {
    const copy = join(temp(), 'app'); cpSync(dir, copy, { recursive: true }); plant(copy)
    assert.match(ready(copy).fix.map(f => f.what).join('\n'), re)
    assert.equal(ready(copy).fix.length, 1, `${re}: ${ready(copy).fix.map(f => f.what)}`)
    rmSync(copy, { recursive: true })
  }
})
test('ready: things to look at', async () => {
  const dir = await clean_()
  rmSync(join(dir, 'store'), { recursive: true }); rmSync(join(dir, 'eas.json'))
  edit(dir, 'package.json', p => { Object.assign(p.dependencies, { 'react-native-webview': '1', 'posthog-react-native': '1' }) }); edit(dir, 'app.json', a => { a.expo.android.permissions = ['CAMERA']; a.expo.ios.supportsTablet = true })
  const all = ready(dir).look.map(f => f.what).join('\n')
  for (const re of [/build number/, /webview/, /posthog/, /CAMERA/, /No iPhone screenshots/, /Google Play/, /iPad/]) assert.match(all, re)
})

const what = l => l.map(f => f.what).join('\n')
test('ready: a website in a frame and an empty app are refused', async () => {
  const dir = await clean_(), screens = join(dir, 'src/app')
  const empty = join(temp(), 'app'); cpSync(dir, empty, { recursive: true }); edit(empty, 'src/content/content.json', c => { c.products = []; c.articles = []; c.pages = [] })
  assert.match(what(ready(empty).fix), /no content/)
  rmSync(screens, { recursive: true }); mkdirSync(screens); rmSync(join(dir, 'src/content'), { recursive: true })
  edit(dir, 'package.json', p => { p.dependencies['react-native-webview'] = '1' }); edit(dir, 'app.json', a => { a.expo.extra = { privacyPolicyUrl: 'https://www.bakehouse.com/privacy' } })
  writeFileSync(join(screens, 'index.tsx'), "import { WebView } from 'react-native-webview';\nexport default () => <WebView source={{ uri: 'https://www.bakehouse.com' }} />;\n")
  assert.deepEqual(ready(dir).fix.map(f => f.what), ['The app is a website in a frame: 1 of 1 screens show a WebView'])
  // The same through a component, as wrappers often do.
  mkdirSync(join(dir, 'src/components'), { recursive: true }); writeFileSync(join(dir, 'src/components/site.tsx'), readFileSync(join(screens, 'index.tsx'))); writeFileSync(join(screens, 'index.tsx'), "import Site from '@/components/site';\nexport default () => <Site />;\n")
  assert.match(what(ready(dir).fix), /website in a frame/)
  for (const n of ['a', 'b', 'c', 'd']) writeFileSync(join(screens, `${n}.tsx`), 'export default () => null;\n')
  assert.deepEqual(ready(dir).fix, []); assert.match(what(ready(dir).look), /webview is used/)
})
test('ready: the policy of another company is not a policy', async () => {
  const dir = await clean_()
  edit(dir, 'src/content/content.json', c => { c.links.privacy = null; c.pages[0].body.push({ type: 'p', text: 'See https://policies.google.com/privacy for maps.' }) })
  assert.match(what(ready(dir).fix), /No link to a privacy policy/)
  edit(dir, 'src/content/content.json', c => { c.links.privacy = 'https://policies.google.com/privacy' }); assert.match(what(ready(dir).fix), /No link to a privacy policy/)
})
test('ready: ordinary words and links in the content are no faults', async () => {
  const dir = await clean_()
  edit(dir, 'src/content/content.json', c => { c.products[0].title = 'XXX'; c.pages[0].body.push({ type: 'p', text: 'Write to http://old.bakehouse.com or read example.com. Coming soon: TODO bread.' }); c.contact.social = [{ name: 'Facebook', url: 'http://www.facebook.com/bakehouse' }] })
  assert.deepEqual(ready(dir).fix, [])
  edit(dir, 'src/content/content.json', c => { c.products[0].images = ['http://www.bakehouse.com/1.jpg'] }); assert.match(what(ready(dir).fix), /without encryption/)
})
test('ready: a Java word in the Android package', async () => {
  const dir = await clean_(); edit(dir, 'app.json', a => { a.expo.android.package = 'do.com.tienda' }); assert.match(what(ready(dir).fix), /Java language/)
})
