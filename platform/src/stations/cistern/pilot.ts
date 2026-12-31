import type { Pilot } from '@/game/pilot'
import type { NotebookProps } from './Notebook'
import { NOTCHES, truePlan, type Action, type Form } from './rules'

/** Works the levers and the notebook by hand. */
export const pilot: Pilot<Form, Action> = {
  before: async (hands, form) => {
    await hands.use('cistern.keeper')
    await hands.use('cistern.bay0')
    const truth = truePlan(form.lesson)
    for (const o of [0, 1]) {
      const j = (truth.pipe[o] as number[]).findIndex((v) => v !== 0)
      for (const k of [0, 1]) await hands.turn(`lever${k}`, k === j ? NOTCHES : 0)
      await hands.press('ring')
      await hands.until('the change to be seen', () => (hands.peek<NotebookProps>()?.rounds.length ?? 0) === o + 1)
      ;(await hands.page<NotebookProps>('cistern-notebook')).edit?.pipe(o, j, truth.pipe[o]?.[j] as -1 | 1)
    }
    for (const k of [0, 1]) await hands.turn(`lever${k}`, 0)
    await hands.press('ring')
    await hands.until('the leak to be seen', () => (hands.peek<NotebookProps>()?.rounds.length ?? 0) === 3)
    ;(await hands.page<NotebookProps>('cistern-notebook')).edit?.own(truth.own.indexOf('leaks'), 'leaks')
    await hands.use('cistern.bay1')
  },
  act: async (a, hands, form) => {
    switch (a.do) {
      case 'ring':
        for (const [j, u] of a.levers.entries()) await hands.turn(`lever${j}`, u)
        await hands.press('ring')
        break
      case 'settle':
        await hands.press('settle')
        break
      case 'pipe':
        ;(await hands.page<NotebookProps>('cistern-notebook')).edit?.pipe(a.basin, a.lever, a.sign)
        break
      case 'own':
        ;(await hands.page<NotebookProps>('cistern-notebook')).edit?.own(a.basin, a.own)
        break
      case 'join':
        ;(await hands.page<NotebookProps>('cistern-notebook')).edit?.join(a.from, a.to, a.on)
        break
      case 'plan':
        await hands.press('plan')
        await hands.seal(a.seals)
        break
      case 'next': {
        const at = hands.count('next')
        if (at < form.engines.length) await hands.use(`cistern.bay${at + 1}`)
        break
      }
    }
  },
  after: (hands) => hands.use('cistern.wheel'),
}
