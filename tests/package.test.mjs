import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { cpSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blueprint, json, open, root, site, temp } from './helpers.mjs'

test('command line: help, exit codes and data', () => {
  const cli = (...a) => spawnSync(process.execPath, [join(root, 'cli/pocketable.mjs'), ...a], { encoding: 'utf8' })
  for (const t of ['inspect', 'create', 'ready']) { const r = cli(t, '--help'); assert.equal(r.status, 0); assert.match(r.stdout, /Exit code/); assert.equal(cli(t).status, 2) }
  assert.equal(cli().status, 0); assert.equal(cli('constructor').status, 2); assert.equal(cli('inspect', 'https://example.com').status, 2); assert.equal(cli('ready', temp()).status, 2); assert.equal(cli('create', join(root, 'package.json'), join(temp(), 'a')).status, 2)
  const dir = temp(), file = join(dir, 'b.json'); writeFileSync(file, JSON.stringify(blueprint()))
  assert.equal(JSON.parse(cli('create', file, join(dir, 'app'), '--no-pictures', '--json').stdout).counts.products, 3)
  const r = cli('ready', join(dir, 'app'), '--json'); assert.equal(r.status, 1); assert.ok(JSON.parse(r.stdout).fix.length)
})
test('package: the skill works when its folder is copied alone, and nothing has a dependency', () => {
  const dir = temp(); cpSync(join(root, 'skills/pocketable'), join(dir, 'node_modules/pocketable'), { recursive: true })
  const file = join(dir, 'b.json'); writeFileSync(file, JSON.stringify(blueprint()))
  assert.match(execFileSync(process.execPath, [join(dir, 'node_modules/pocketable/scripts/create.mjs'), file, join(dir, 'app'), '--no-pictures'], { encoding: 'utf8' }), /an app with 5 tabs|an app with 4 tabs/)
  assert.equal(json(root, 'package.json').dependencies, undefined)
  const skill = readFileSync(join(root, 'skills/pocketable/SKILL.md'), 'utf8'), description = /^description: (.*)$/m.exec(skill)[1]
  assert.ok(description.length < 900 && !description.includes(': ')); assert.equal(json(root, '.claude-plugin/plugin.json').version, json(root, 'package.json').version)
  assert.ok(statSync(join(root, 'preview.png')).size < 1e6)
})
test('command line: a blueprint that exists is not replaced without --force', () => open(site({ '/': '<title>Bare</title>' }), async url => {
  const file = join(temp(), 'b.json'); writeFileSync(file, 'mine')
  const run = (...a) => new Promise(r => execFile(process.execPath, [join(root, 'cli/pocketable.mjs'), 'inspect', url, '--out', file, ...a], (e, out, err) => r({ code: e?.code ?? 0, err })))
  const r = await run(); assert.equal(r.code, 2); assert.match(r.err, /exists/); assert.equal(readFileSync(file, 'utf8'), 'mine')
  await run('--force'); assert.equal(JSON.parse(readFileSync(file, 'utf8')).pocketable, 1)
}))
