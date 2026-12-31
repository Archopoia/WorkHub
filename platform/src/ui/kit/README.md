# The kit

The pieces every page is made of. A page takes its colours, sizes and borders from here and from `src/ui/base.css`, and invents none of its own. Import each piece from its own file, there is no common entry: a page must not load the styles of pieces it does not use.

All sentences are `Words`: a `Text` with both languages, or a string that already is in the reader's language (a name, the result of `tr`).

## A page in one minute

```tsx
import { href } from '@/ui/kit/address'
import { Actions, Button } from '@/ui/kit/Button'
import { Page } from '@/ui/kit/Page'
import { Panel, Strip } from '@/ui/kit/Panel'

/** '/house/job/:id': what is filled into the address arrives as a property. */
export default function HouseJob({ id }: { id: string }): React.ReactElement {
  return (
    <Page title={{ en: 'Night porter', fr: 'Portier de nuit' }} lead={{ en: 'Four people have applied.', fr: 'Quatre personnes ont postulé.' }}>
      <Strip split="2 1">
        <Panel>…</Panel>
        <Panel tone="sky">…</Panel>
      </Strip>
      <Actions main={<Button main label={{ en: 'Read the first one', fr: 'Lire la première' }} to={href('/house/job/:id/:application', { id, application })} />} />
    </Page>
  )
}
```

Header, foot, page title in the browser tab, focus and scrolling are taken care of. Which file stands at which address is written in `src/app/pages.ts`.

## Rules of the album

- **One main button per page**, always inside `Actions`, at the lower right. Everything else is a plain `Button` or a link.
- **Panels have ink borders, square corners and a gutter between them.** No panel inside a panel, no soft shadow, no gradient, no rounded box.
- **Handwriting is for voices**: `Caption`, and nothing else.
- **No icons, no symbols, no emoji.** Show the thing itself, or say it.
- **Colour never carries a meaning alone.** Red belongs to WorkHub and to the main button; it never means "bad".
- **Reading text is at least 16 px, controls at least 44 px high.** Use the `--type-…` and `--space-…` names.
- House and Observatory pages must not import anything that leads to three.js, `src/engine/render` and `src/world/atmosphere` included. `node tools/check-build.mjs` finds out.

## Names in `base.css`

| For | Names |
| --- | --- |
| Ink and paper | `--ink` `--ink-soft` (help, notes) `--ink-far` (hairlines) `--paper` `--paper-deep` `--caption` |
| WorkHub | `--black` `--red` `--red-deep` (links, problems) `--gold` `--gold-deep` `--teal` (bands in graphs) |
| Paints of the world | `--paint-cream`, `--paint-terracotta`, `--paint-jade`… every name of `src/engine/kit/paint.ts` |
| Lines | `--line-hair` 1 px, `--line-fine` 1.5 px, `--line` 2 px for frames, `--line-bold` 3.5 px |
| Letters | `--title` Playfair Display, `--body` Montserrat, `--hand` Patrick Hand |
| Sizes | `--type-title` `--type-heading` `--type-small-heading` `--type-lead` `--type-text` `--type-note` `--type-hand` |
| Room | `--space-1` (4 px) to `--space-8` (72 px), `--gutter` between panels, `--margin` at the sides, `--width-page`, `--width-text` |
| Shade | `--hatch`, a background image of pen strokes: `background-image: var(--hatch)` |
| Frame | class `k-frame`, the hand-drawn border |

`h1`, `h2`, `h3`, `p`, `a` and lists look right without a class.

## Getting around

**`href`** and **`go`** (`address.ts`) write an address and go there; a mistyped address does not compile.

```tsx
href('/me')                                    // "#/me"
href('/job/:id', { id: job.id })               // "#/job/j-night-porter"
go(href('/apply/:application', { application }))  // after something was saved
```

**`Link`** (`Link.tsx`) is a link inside the platform.

```tsx
<Link to={href('/jobs')}>{t(ALL_JOBS)}</Link>
```

**`useHere`** (`address.ts`) tells where one is: `{ address, params, path }`.

## Page and panels

**`Page`** (`Page.tsx`) is the frame of every page: picture of the room, title, one leading sentence, content. `picture={null}` leaves the picture out on pages for long work; any other picture replaces it.

```tsx
<Page title={…} lead={…} picture={<Landscape seed={job.id} hour="noon" lush={0.8} />}>…</Page>
```

**`Panel`** (`Panel.tsx`) is one panel of the album, with or without a picture on top. Tones: paper, bone, sand, rose, sky, leaf, lemon, lavender.

```tsx
<Panel tone="sand" picture={<PlacePicture station="cistern" />} caption={{ en: 'Two levers, two basins.', fr: 'Deux leviers, deux bassins.' }}>…</Panel>
```

**`Strip`** (`Panel.tsx`) puts panels side by side, and below one another on phones; `split` gives their widths.

```tsx
<Strip split="2 1"><Panel>…</Panel><Panel>…</Panel></Strip>
```

**`Caption`** (`Caption.tsx`) is something a voice says; `who` names the speaker.

```tsx
<Caption who={{ en: 'The scribe:', fr: 'Le scribe :' }}>{{ en: 'When I get up, I stop writing.', fr: 'Quand je me lève, j’arrête d’écrire.' }}</Caption>
```

**`Empty`** (`Empty.tsx`) stands where a list has nothing in it yet and says how something gets there.

```tsx
<Empty title={…} says={…} action={<Button label={…} to={href('/house')} />} />
```

## Pictures

**`Landscape`** (`landscape/Landscape.tsx`) draws a desert from a seed; `hour` is dawn, noon, dusk or night, `lush` runs from 0 (dry) to 1 (everything grows). It fills its parent, so the parent needs a height. `cut="high"` shows a high sky and the ground at our feet, for whole pages. `landmark` is what the travellers walk to: `house` or `observatory`.

```tsx
<div style={{ height: '12rem' }}><Landscape seed={job.id} hour="noon" lush={openShare} /></div>
```

The same seed always gives the same land. Every picture is about 500 shapes: two or three on a page are fine, one in every row of a list is too many.

Rooms keep their hour and what one walks to (`rooms.ts`): noon and the open desert for people who look for work, dawn and a House for those who hire, night and the observatory for science. `Page` takes care of it.

**`Drawing`** (`landscape/Drawing.tsx`) shows shapes that were drawn with the same ink elsewhere, as the front door does with a desert of its own.

```tsx
<Drawing shapes={drawDesert()} top={-1300} bottom={150} />
```

**`PlacePicture`** (`PlacePicture.tsx`) shows a place of the desert, 3 by 2. It takes `src/assets/places/<station>.webp` when that file exists and a drawn landscape when it does not.

```tsx
<PlacePicture station="treaty" />
```

## Doing something

**`Button`** (`Button.tsx`) does something with `onClick`, sends a form with `submit`, or leads somewhere with `to`. `main` makes it the main one.

```tsx
<Button label={{ en: 'Look again', fr: 'Regarder encore' }} onClick={reload} />
```

**`Actions`** (`Button.tsx`) is the bar at the lower edge with the main button at its right; last child of a `Page`. `note` says what happens next or what is missing.

```tsx
<Actions main={<Button main label={…} onClick={send} disabled={!ready} />} note={ready ? undefined : { en: 'One answer is still empty.', fr: 'Il manque encore une réponse.' }}>
  <Button label={{ en: 'Back', fr: 'Retour' }} to={href('/house')} />
</Actions>
```

**`Dialog`** (`Dialog.tsx`) asks before something that cannot be undone. Render it while the question is open; `onClose` runs for the way back and for Escape.

```tsx
{asking && <Dialog title={…} onClose={() => setAsking(false)} main={<Button main label={…} onClick={withdraw} />}><p>…</p></Dialog>}
```

**`CopyButton`** and **`SaveButton`** (`take.tsx`) copy a text and hand out a file, and say whether it worked. `saveFile` does the second without a button.

```tsx
<CopyButton label={{ en: 'Copy the link', fr: 'Copier le lien' }} text={jobLink(house, job, base)} />
<SaveButton file={() => ({ name: 'night-porter.json', type: 'application/json', content: JSON.stringify(desk) })} />
```

## Asking

**`TextField`**, **`LongField`** and **`SelectField`** (`Field.tsx`) carry a label, one sentence of help and, when something is wrong, one sentence that says how to put it right.

```tsx
<TextField label={{ en: 'Your name', fr: 'Votre nom' }} help={…} problem={problem} value={name} onChange={setName} complete="name" />
<LongField label={…} value={day} onChange={setDay} rows={5} most={600} />
<SelectField label={…} value={currency} onChange={setCurrency} choices={[{ value: 'CHF', name: 'CHF' }]} />
```

**`Field`** (`Field.tsx`) puts the same label, help and problem around a control of your own.

```tsx
<Field label={…}>{(wires) => <input type="file" {...wires} onChange={read} />}</Field>
```

**`TickCards`** (`TickCards.tsx`) shows answers as cards to tick. `one` allows exactly one, `most` limits the number.

```tsx
<TickCards legend={…} most={4} value={skills} onChange={setSkills} cards={[{ value: 'precision', name: …, says: … }]} />
<TickCards one legend={…} value={way} onChange={setWay} cards={[{ value: 'plain', name: …, picture: <PlacePicture station="cistern" /> }]} />
```

## Finding one's way

**`Steps`** (`Steps.tsx`) shows where one is on a way of several pages. `at` counts from 0; steps that are done may lead back.

```tsx
<Steps at={1} steps={[{ name: …, to: href('/house/:part', { part: 'day' }) }, { name: … }, { name: … }]} />
```

**`Parts`** (`Tabs.tsx`) are the parts of a section, each with its own address.

```tsx
<Parts label={{ en: 'What is yours', fr: 'Ce qui est à vous' }} parts={[{ name: …, to: href('/me') }, { name: …, to: href('/me/:part', { part: 'clothes' }) }]} />
```

**`Tabs`** (`Tabs.tsx`) are two or three ways of looking at the same thing on one page.

```tsx
<Tabs label={…} open={view} onOpen={setView} tabs={[{ value: 'compass', name: … }, { value: 'rivers', name: … }]}>{view === 'compass' ? <Compass … /> : <SkillTree … />}</Tabs>
```

## Telling

**`Notice`** (`Notice.tsx`) is a message on the page: `know`, `done`, `care` or `problem`. It opens with words that say which.

```tsx
<Notice kind="done"><p>{t(SENT)}</p></Notice>
```

**`Facts`** (`Facts.tsx`) lists names and what stands behind them.

```tsx
<Facts facts={[{ name: { en: 'Pay', fr: 'Salaire' }, is: money(job.pay) }]} />
```

**`Table`** (`Table.tsx`) shows rows and columns; the first cell names the row.

```tsx
<Table caption={…} columns={[…, …]} rows={jobs.map((job) => ({ key: job.id, cells: [job.title, job.place] }))} empty={…} />
```

**`CountedLine`** (`CountedLine.tsx`) shows a counted sentence of a card, a plain bar with one cell per chance, and how far luck alone could have moved it. It takes a `CardLine` as it is. One **`LuckNote`** stands under every group of them.

```tsx
{card.seen.flatMap((s) => s.lines).map((line, i) => <CountedLine key={i} line={line} />)}
<LuckNote />
```

## What a person has shown, for that person only

**`Compass`** (`compass/Compass.tsx`) is the spider graph: eight directions, skills on the rim, bands instead of points, hatching where nobody has been. A skill that is left out counts as not visited. `band` takes what `facetStanding` returns.

```tsx
<Compass skills={[{ facet: 'precision', state: 'range', places: 3, band: { mean: 0.4, low: -0.2, high: 1 } }]} />
```

**`SkillTree`** (`compass/SkillTree.tsx`) shows the same skills as rivers that branch into the places that have looked at them.

```tsx
<SkillTree skills={[{ facet: 'precision', state: 'too-early', places: 1, band: null, seen: [{ place: card.name, lines: [counted.text] }] }]} />
```

Neither of them may ever appear on a page for Houses.

## Before a page is handed over

`node tools/check-build.mjs` builds everything into a temporary folder, opens every address and every page they link to, and names each mistake: errors, files or addresses that do not exist, requests to other hosts, three.js outside the world, and pages of more than 700 kB.
