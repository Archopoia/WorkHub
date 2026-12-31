import { useState } from 'react'
import { newId, said } from '@/core/schema'
import { FRONT_IDS, House as HouseShape, HOUSE_COLORS, type House } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { houseStore } from '@/store/house'
import { COLORS, FRONTS } from '@/ui/job/labels'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Button } from '@/ui/kit/Button'
import { LongField, SelectField, TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { useWords } from '@/ui/kit/words'

const T = {
  name: { en: 'Name of your House', fr: 'Nom de votre Maison' },
  nameHelp: { en: 'The company, the shop, the association. We call all of them Houses.', fr: 'L’entreprise, le commerce, l’association. Nous les appelons toutes des Maisons.' },
  place: { en: 'Town', fr: 'Ville' },
  front: { en: 'What it does', fr: 'Ce qu’elle fait' },
  color: { en: 'Colour of its awnings in the desert', fr: 'Couleur de ses toiles dans le désert' },
  about: { en: 'Two sentences about it', fr: 'Deux phrases à son sujet' },
  contact: { en: 'Who answers applicants', fr: 'Qui répond aux personnes qui postulent' },
  email: { en: 'Their e-mail address', fr: 'Son adresse électronique' },
  privacy: { en: 'Who answers for personal data', fr: 'Qui répond des données personnelles' },
  privacyHelp: { en: 'It can be the same person. The law asks for a name, and applicants read it before they begin.', fr: 'Cela peut être la même personne. La loi demande un nom, et on le lit avant de commencer.' },
  privacyEmail: { en: 'E-mail address for questions about data', fr: 'Adresse électronique pour les questions sur les données' },
  address: { en: 'Postal address', fr: 'Adresse postale' },
  you: { en: 'Your own name', fr: 'Votre propre nom' },
  youHelp: { en: 'It stands beside everything you decide, in the record of the job.', fr: 'Il figure à côté de tout ce que vous décidez, dans le registre du poste.' },
  role: { en: 'What you do in the House', fr: 'Votre fonction dans la Maison' },
  save: { en: 'Keep this', fr: 'Garder' },
  saved: { en: 'Kept on this device.', fr: 'Gardé sur cet appareil.' },
  wrong: { en: 'Something is missing: every line needs an answer, and the addresses have to be complete.', fr: 'Il manque quelque chose : chaque ligne attend une réponse, et les adresses doivent être complètes.' },
} satisfies Record<string, Text>

/** Everything a House says about itself. The first person who fills it in becomes its first member. */
export function HouseForm({ onSaved }: { onSaved?: () => void }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const { house, members } = houseStore.getState()
  const [form, setForm] = useState(() => ({
    name: house?.name ?? '',
    place: house?.place ?? '',
    front: house?.front ?? ('hall' as House['front']),
    color: house?.color ?? ('azure' as House['color']),
    about: house ? said(house.about) : '',
    contact: house?.contact.name ?? '',
    email: house?.contact.email ?? '',
    guardian: house?.privacy?.name ?? '',
    post: house?.privacy?.email ?? '',
    address: house?.privacy?.address ?? '',
    you: '',
    role: '',
  }))
  const [told, setTold] = useState<'wrong' | 'saved' | null>(null)
  const put = (part: Partial<typeof form>): void => {
    setTold(null)
    setForm((f) => ({ ...f, ...part }))
  }
  const first = members.length === 0
  const save = (): void => {
    const made = HouseShape.safeParse({ id: house?.id ?? newId('house'), name: form.name, front: form.front, color: form.color, place: form.place, about: form.about, contact: { name: form.contact, email: form.email }, privacy: { name: form.guardian, email: form.post, address: form.address }, key: house?.key ?? null, example: false })
    if (!made.success || !form.about.trim() || (first && (form.you.trim().length < 2 || !form.role.trim()))) return setTold('wrong')
    run(async () => {
      await houseStore.change((h) => ({ ...h, house: made.data, members: h.members.length > 0 ? h.members : [{ name: form.you.trim(), role: form.role.trim(), trainedOn: null }] }))
      setTold('saved')
      onSaved?.()
    })
  }
  return (
    <form
      className="j-form"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TextField label={T.name} help={T.nameHelp} value={form.name} onChange={(name) => put({ name })} complete="organization" />
      <div className="j-pair">
        <TextField label={T.place} value={form.place} onChange={(place) => put({ place })} />
        <SelectField label={T.front} value={form.front} onChange={(front) => put({ front })} choices={FRONT_IDS.map((value) => ({ value, name: FRONTS[value] }))} />
        <SelectField label={T.color} value={form.color} onChange={(color) => put({ color })} choices={HOUSE_COLORS.map((value) => ({ value, name: COLORS[value] }))} />
      </div>
      <LongField label={T.about} value={form.about} onChange={(about) => put({ about })} />
      {first && (
        <div className="j-pair">
          <TextField label={T.you} help={T.youHelp} value={form.you} onChange={(you) => put({ you })} complete="name" />
          <TextField label={T.role} value={form.role} onChange={(role) => put({ role })} />
        </div>
      )}
      <div className="j-pair">
        <TextField label={T.contact} value={form.contact} onChange={(contact) => put({ contact })} />
        <TextField label={T.email} kind="email" value={form.email} onChange={(email) => put({ email })} />
      </div>
      <TextField label={T.privacy} help={T.privacyHelp} value={form.guardian} onChange={(guardian) => put({ guardian })} />
      <div className="j-pair">
        <TextField label={T.privacyEmail} kind="email" value={form.post} onChange={(post) => put({ post })} />
        <TextField label={T.address} value={form.address} onChange={(address) => put({ address })} complete="street-address" />
      </div>
      {told && (
        <Notice kind={told === 'saved' ? 'done' : 'problem'}>
          <p>{words(T[told])}</p>
        </Notice>
      )}
      <Trouble says={trouble} />
      <Button submit label={T.save} disabled={busy} />
    </form>
  )
}
