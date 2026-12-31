import type { Echo } from '../contract'
import { PRINTS, type Action } from './run'

/** What somebody pressed into the clay of the last hall. */
export const echo: Echo<Action> = {
  line: { en: 'On the canyon wall there is {x} now. The rock has not said anything yet.', fr: 'Sur la paroi du canyon, il y a maintenant {x}. Le rocher n’a encore rien dit.' },
  values: [{ en: 'a seed', fr: 'une graine' }, { en: 'a shell', fr: 'une coquille' }],
  plain: { en: 'On the canyon wall there is some room left. The rock has not said anything yet.', fr: 'Sur la paroi du canyon, il reste encore de la place. Le rocher n’a encore rien dit.' },
  seen: { en: 'A rose rock full of blue slits, two shirts on poles above it, and a kite at its stake.', fr: 'Une roche rose pleine de fentes bleues, deux chemises sur des mâts, et un cerf-volant à son piquet.' },
  of: (actions) => {
    const last = actions.findLast((a) => a.do === 'sign')
    return last?.do === 'sign' ? PRINTS.indexOf(last.print) : null
  },
}
