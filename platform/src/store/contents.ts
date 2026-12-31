import { bothWays, day, number } from '@/i18n/format'
import { plural, type Lang, type Text } from '@/i18n/text'
import type { Journey } from '@/journey/model'
import type { Household } from './houseShape'

/** One word for one and one for many, in both languages. */
type Words = Record<Lang, readonly [one: string, many: string]>

const VISITS: Words = { en: ['visit', 'visits'], fr: ['visite', 'visites'] }
const APPLICATIONS: Words = { en: ['application', 'applications'], fr: ['candidature', 'candidatures'] }
const JOBS: Words = { en: ['job', 'jobs'], fr: ['poste', 'postes'] }

/** What a journey holds, as part of a sentence: "a journey begun on 3 December 2026, with 12 visits and 1 application". */
export function journeyWords({ madeOn, visits, candidacies }: Journey): Text {
  return bothWays((l) => {
    const holds = counted([[visits.length, VISITS], [candidacies.length, APPLICATIONS]], l)
    return l === 'fr' ? `un voyage commencé le ${day(madeOn, {}, l)}, ${holds ? `avec ${holds}` : 'encore sans visite'}` : `a journey begun on ${day(madeOn, {}, l)}, ${holds ? `with ${holds}` : 'still without a visit'}`
  })
}

/** What a House holds, as part of a sentence: "the House Zum Beispiel, with 2 jobs and 31 applications". */
export function houseWords({ house, desks }: Household): Text {
  return bothWays((l) => {
    const holds = counted([[desks.length, JOBS], [desks.reduce((sum, d) => sum + d.applications.length, 0), APPLICATIONS]], l)
    return l === 'fr' ? `la Maison ${house?.name ?? 'sans nom'}, ${holds ? `avec ${holds}` : 'encore sans poste'}` : `the House ${house?.name ?? 'without a name'}, ${holds ? `with ${holds}` : 'still without a job'}`
  })
}

/** "12 visits and 1 application". What there is none of is left out. */
function counted(parts: ReadonlyArray<readonly [n: number, words: Words]>, l: Lang): string {
  return parts.flatMap(([n, words]) => (n > 0 ? [`${number(n, 0, l)} ${plural(n, words[l][0], words[l][1], l)}`] : [])).join(l === 'fr' ? ' et ' : ' and ')
}
