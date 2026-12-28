#!/usr/bin/env node
const TOOLS = {
  inspect: ['inspect.mjs', 'read a website you own and write blueprint.json'],
  create: ['create.mjs', 'write an Expo app from blueprint.json'],
  ready: ['ready.mjs', 'check an app before it goes to the stores'],
}
const [name, ...rest] = process.argv.slice(2)
if (!Object.hasOwn(TOOLS, name ?? '')) {
  console.log(`Usage: pocketable <tool> [options]\n\n${Object.entries(TOOLS).map(([k, [, t]]) => `  ${k.padEnd(9)} ${t}`).join('\n')}\n\npocketable <tool> --help shows the options.`)
  process.exitCode = name && name !== '--help' ? 2 : 0
} else {
  try { process.exitCode = await (await import(`../skills/pocketable/scripts/${TOOLS[name][0]}`)).main(rest) }
  catch (e) { console.error(`Could not run: ${e.cause?.message || e.message}`); process.exitCode = 2 }
}
