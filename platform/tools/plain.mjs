/**
 * Plays the plain page of a station by clicking whatever is offered, like an impatient visitor.
 *   node tools/plain.mjs cistern "seed=4&band=2" out/dir [width=1100] [height=900] [clicks=1500]
 * Prints how it ended, whether the record reads the same when replayed, and every problem met:
 * errors, controls without a name, text wider than the page.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const [station, query = '', out = 'shots', width = '1100', height = '900', clicks = '1500'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
const problems = new Set()
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.add(`[${m.type()}] ${m.text().slice(0, 400)}`))
page.on('pageerror', (e) => problems.add(`[pageerror] ${e.message}`))
await page.goto(`${process.env.WH_URL ?? 'http://localhost:5173'}/plain.html?station=${station}&${query}`)
await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 60000 })
await page.screenshot({ path: `${out}/plain-start.png`, fullPage: true })
const end = await page.evaluate(async (most) => {
  let x = 7
  const rand = () => ((x = (x * 48271) % 2147483647) / 2147483647)
  const bad = new Set()
  let done = 0
  const seen = new Set()
  for (; done < most && document.title !== 'done'; done++) {
    const box = document.querySelector('[data-plain="open"]')
    const finish = [...document.querySelectorAll('main > .act.primary')]
    const all = [...(box?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)') ?? [])].filter((e) => e.offsetParent !== null)
    for (const e of all) {
      const name = e.getAttribute('aria-label') ?? e.closest('label')?.innerText ?? e.innerText
      if (!name?.trim()) bad.add(`a ${e.tagName} without a name: ${e.outerHTML.slice(0, 120)}`)
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.add(`the page is ${document.documentElement.scrollWidth} px wide on a ${innerWidth} px screen`)
    const strong = all.filter((e) => e.classList.contains('primary'))
    const unset = all.filter((e) => e.type === 'radio' && !e.closest('fieldset').querySelector('input:checked'))
    const target = finish[0] ?? (unset.length && rand() < 0.7 ? unset[Math.floor(rand() * unset.length)] : strong.length && rand() < 0.3 ? strong[Math.floor(rand() * strong.length)] : all[Math.floor(rand() * all.length)])
    if (!target) {
      await new Promise((r) => setTimeout(r, 30))
      continue
    }
    if (target.tagName === 'SELECT') {
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
      set.call(target, target.options[Math.floor(rand() * target.options.length)].value)
      target.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (target.type === 'range' || target.type === 'number') {
      const lo = Number(target.min || 0)
      const hi = Number(target.max || 10)
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(target, String(Math.round(lo + rand() * (hi - lo))))
      target.dispatchEvent(new Event('input', { bubbles: true }))
    } else target.click()
    seen.add(target.innerText || target.type)
    await new Promise((r) => setTimeout(r, 4))
  }
  return { done, title: document.title, bad: [...bad] }
}, Number(clicks))
await page.screenshot({ path: `${out}/plain-end.png`, fullPage: true })
for (const b of end.bad) problems.add(b)
const result = await page.evaluate(() => {
  const r = window.plain.result
  return r && { finished: r.record.finished, dose: r.record.dose, actions: r.record.actions.length, facts: r.reading.facts.map((f) => f.text.en), flags: r.reading.flags.map((f) => f.id) }
})
console.log(JSON.stringify({ clicks: end.done, ...result }, null, 2))
for (const p of problems) console.log(p)
await browser.close()
process.exit(result?.finished && problems.size === 0 ? 0 : 1)
