// Puts a finished place on the list of places: node tools/register.mjs <station> [<station> ...]
// The list is written anew from the ids it already holds and the new ones, always in the order of STATION_IDS.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const file = new URL('src/stations/index.ts', root)
const ids = [...readFileSync(new URL('src/science/evidence.ts', root), 'utf8').matchAll(/STATION_IDS = \[([^\]]+)\]/g)][0][1].match(/[a-z]+/g)
const now = readFileSync(file, 'utf8')
const wanted = new Set([...[...now.matchAll(/from '\.\/([a-z]+)'/g)].map((m) => m[1]).filter((id) => ids.includes(id)), ...process.argv.slice(2)])
for (const id of wanted) {
  if (!ids.includes(id)) throw new Error(`${id} is not in STATION_IDS`)
  if (!existsSync(new URL(`src/stations/${id}/index.ts`, root))) throw new Error(`src/stations/${id}/index.ts is missing`)
}
const list = ids.filter((id) => wanted.has(id))
const next = now
  .replace(/(import \{ [a-z]+ \} from '\.\/[a-z]+'\n)+/, (block) => block.split('\n').filter((l) => l && !ids.some((id) => l.includes(`'./${id}'`))).concat(list.map((id) => `import { ${id} } from './${id}'`)).join('\n') + '\n')
  .replace(/STATIONS = \{[^}]*\}/, `STATIONS = { ${list.join(', ')} }`)
writeFileSync(file, next)
console.log(`places: ${list.join(' ')}`)
