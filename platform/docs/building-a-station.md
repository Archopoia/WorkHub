# Building a station

A station is a piece of the desert where something is broken, people who suffer from it, and work for a traveller's hands. While they work, a few things are counted that say something about a skill. This page tells how one is made. The finished example is the Cistern: `src/stations/cistern/`, `docs/places/cistern.md`, `tests/cistern.test.ts`. When this page and the example disagree, this page is newer.

## 1. The two rules above all others

The founder of WorkHub wrote them, and nothing here outranks them.

> These challenges are really integrated in a scenery. They don't look like puzzles. […] It's much more through the gameplay features that the character can do, you enact it. There should be no UI in general, no text in general. […] The mystery box should be spread around the environment, creating the environment itself as much as possible, while it always remains very clear to the player.

> Don't use symbols, don't use text. Use actual elements, use actual objects, use actual creatures. […] Everything abstract, everything conceptual is turned into something meaningful, integrated in the universe.

So: no console, no board with pieces, no card, no sign, no arrow, no number, no glowing outline, no emblem. What somebody has to know is a thing one can walk round, an animal, or a person doing something. What somebody decides, they carry, haul, tie, lead or leave somewhere. If a detail only works with a word or a mark, the detail is wrong.

And the third one, from the science: **only the human being behind the screen is looked at, and only what they decide.** Aim, speed, jumping, reaction, thinking time and skill with a controller are never scored. Nobody is told during a visit whether something was right. The water comes back whatever they did.

## 2. What decides what

| Question | Decided by |
| --- | --- |
| What happens in the place, what lies where, what one does with one's hands, how a form is dealt | the sheet, `docs/places/<id>.md` |
| Ids, names, loads, kinds, guesses, starting difficulties, small events, what is only logged | `docs/science/synthesis.md`, part (d) for your place and table z.2 for the wording |
| How it is written, tested and shown | this page and `docs/architecture.md` |

If a sheet still speaks of *tallies*, it is older than the synthesis: tallies do not exist any more, each small event is an observable of its place (section 5). If you find that something in the sheet cannot work, or that something better is obvious once it is code, change it, and change the sheet in the same step. A sheet always describes what is there.

## 3. The folder

```
src/stations/<id>/
  rules.ts         form, state, actions; deal, begin, act, over, progress, read. Pure.
  observables.ts   what is counted, with loads and starting numbers. Pure.
  policy.ts        plays the rules as a person of known skill would. Pure.
  scene.ts         what the landscape and the paper page both show: who, which variant, the demonstration. Pure.
  story.ts         every sentence of the place, in two languages. Pure.
  telling.ts       what a record leaves to tell: counted sentences and small scenes. Pure.
  echo.ts          the one small choice the scribe may mention later. Pure.
  Plain.tsx        the paper page.
  layout.ts        where things stand, in metres. Pure.
  stage.ts …       the landscape (as many files as it takes).
  pilot.ts         does recorded actions by hand, for rehearsals.
  index.ts         exports the station under its id.
tests/<id>.test.ts
```

Pure files import `core`, `i18n`, `science` and each other, nothing else: no three.js, no DOM, no clock, no `Math.random`. Leave files out that you do not need. No other folder is yours. If something shared is missing, say so in your report instead of building a second one.

A place is built in two rounds. First everything pure and the paper page, so that it can be dealt, played on paper, simulated and measured; until the landscape is there, `stage` and `pilot` are `notBuilt` from `../common`. Then the landscape. Files that both rounds need (`scene.ts`, `story.ts`) belong to the first. `src/stations/index.ts` lists finished places only and is written by `tools/register.mjs`; all tools and test pages also take a place that is not on it yet.

## 4. The rules

`Rules<Form, State, Action>` in `src/stations/contract.ts`.

- **`deal`** draws a parallel form from `{ seed, band, family, free, about }` with `createRng(seed).fork('<id>')`. Same deal, same form, for ever. Draw, check that the form can tell good play from thoughtless play, draw again if not (put an end to the search). Two sets of rules (`families`) that differ in what one has to understand, not in looks. At least sixty really different forms a set.
- **Kinds kept for applications.** Each place has a kind of task free play never shows; its evidence carries `kept: true`, and a deal with `free: true` never holds it.
- **`about`** holds the skills the quest asks of this place. Only parts that exist for one skill alone look at it: `asksFor(deal, 'challenge')` for a harder last piece, `asksFor(deal, 'pressure')` for a clock. Everything else is the same for everybody.
- **`act`** is a pure function. An impossible action returns the *same object*, and then nothing is recorded. An action is what hands do, not what an interface does: `loaf(line, stone, on)`, `go(flock)`, `stroke(gates)`. Everything a hand can undo can be undone in the rules, until the moment the sheet calls final.
- **The practice is not in the record.** The stage and the paper page play it by themselves, with the same functions. The record begins with the first counted action.
- **Time.** `act` is given seconds. Use them only where the sheet needs an order of events or a wait that is part of the task; never for speed.
- **`over`** becomes true with the last counted action, **`progress`** rises from 0 to 1 and never falls.
- **`read`** replays the record and turns it into evidence, facts, flags, commitments and measures. It must cope with an empty record and with one that stops anywhere: what was not reached is left out, never counted as a miss.

## 5. What is counted

**Evidence** is successes out of chances: `{ observable, episode, level, hits, of }`. More hits always mean more of the skill; turn losses and false alarms round inside the formula. `hits` may be a fraction, `of` is the number of chances the sheet gives. `episode` numbers the rounds of a visit, `level` picks the difficulty (1 is the first in the list). One observable, one round, one level: one entry.

**Observables** carry what the synthesis says: `id` (`<station>.<word>`), `name` and `counts` in the words of table z.2, `loads`, `kind`, `use`, `guess`, `start`, `sources` (ids from `docs/science/references.json`), and where it says so `share` and `moments`. `use: 'logged'` means: kept for research, never a skill, never told to anybody.

- `share`: weight of one chance where the same acts already speak through another observable.
- `moments`: some rounds say more. If your place claims `learning`, evidence of every *ability* in the first counted round carries `moments: ['first']`, and the observable says what that adds: `moments: { first: { learning: FIRST } }` (`FIRST` from `../common`). `['after']` marks what follows a change, `['clock']` rounds that run on, where the synthesis asks for it. The model only believes in `first` if the person had never met these rules.

**Small events** (synthesis d.0) are things that happen beside the main task and have a reason of their own in the story, like the beam that bars a gate while people are in the trench below it: a step agreed on at the start and kept (`agreed`), something put right that nobody mentioned (`need`, `unasked`), the next try changed by a fall (`fix`), a word kept (`word`), a harder last piece (`harder`). At most two kinds a place, plus the harder piece. They are shown in the practice, stand in the notice ("Also noted: …"), are never mentioned again, never praised, never paid. They count only if they were in view.

- *Put right unasked* always comes in twins: one thing really out of order, one that only looks odd. A hit is leaving alone what is only odd as well as putting right what is wrong.
- *An agreed step* has a good reason that is told once, in the practice; the practice does not end before it has been done. Whoever has been here before hears it once at the start. It can be put right until the moment it is needed.
- *Harder piece*: both offers take the same time and get the same thanks; the choice comes after the last counted moment; only where `asksFor(deal, 'challenge')`. If your place cannot offer it with what stands there anyway, leave it out and say so.

**Facts** are what a House or the player reads: one per scored observable, `id` = id of the observable, `facet` = the skill it is built for.

- `text`: one counted sentence in the past tense, without a subject: "Cleared up 3 of 4 misunderstandings." No adjective, no verdict, no comparison with anybody.
- `count`: the same numbers as whole `{ hits, of }`. Only things that can be counted one by one.
- `moment`: a small scene in the present tense that a recruiter can start a conversation with, without a number and without a judgement: "Two lookouts say opposite things about the same bed. You tug at the rope, and one of them takes a long look through the telescope." Take it from the record, a real one. It speaks to the player ("You …") and must be understood by somebody who has never seen the game. Leave it out if there is none. A reading of a whole visit has at least two, and where possible one about something that worked and one about something that did not; both are told in the same tone. `cistern/telling.ts` shows how scenes are chosen.
- `tone`: `toneOf(share)`, only used to pick an even mix of moments.

**Flags** (`src/science/evidence.ts` lists the ids) are remarks about the record, never about the person: `left-early` (use `leftEarly`), `too-fast`, `known-answer`, `unusual-pattern`. **Commitments** are chances somebody has put on something by spreading the flock; `committed(animals, right)`. **Measures** are numbers for research.

**Not measured is not low.** No chance, no evidence. A part that broke off, a missed practice or an adjustment that changes the task leaves nothing.

## 6. The synthetic player, and whether the numbers hold

`policy(form, who, rng)` returns a whole record as somebody of known skill would leave it: they overlook, forget, muddle up, correct themselves, dawdle. Each decision looks at `who.on(facet)` or, for a decision that is one chance, at `who.behind(observable)`, the standing the model itself assumes. Never let somebody "roll for success" at the main task: let them see less, plan shorter or forget more, and let the rules decide what comes of it. Small events are one decision each; there `does(who, observable, rng)` from `../common` draws as the model would bet. In the first counted round add `headStart(who, round)` to the abilities if your place claims `learning`.

What has to be true, and gets a test in `tests/<id>.test.ts`:

1. **Best play**, computed from the form alone (export it from the rules or write it in the test), earns every chance on 500 forms a band and set of rules.
2. **Thoughtless routines** do not pay. Write down the ways to play without the skill (always the nearest, always the first, everything everywhere, repeat what worked, do nothing) and show what each earns. None may come near careful play; pure chance earns the `guess`, give or take .05.
3. **Skill shows**: people one deviation below, at and above the average differ clearly, and two forms of the same band hardly do.
4. **Forms** differ, can always be solved, and are sound by the sheet's own rules; use brute force where it is small enough.
5. **A slip costs little.** One wrong press must never empty a round.
6. **Facts** say what the record says, on an example worked out by hand.

Give every important number of the sheet a test, so that nobody has to take it on trust. Tests of a place take less than twenty seconds together.

`npx tsx tools/calibrate.ts <id> 400 --dry` fits slopes and difficulties to synthetic people. A fitted slope below .5 or a median outside .2 to .9 means the task or the policy is wrong; do not bend numbers.

## 7. Words

Every sentence exists in English and French, `{ en, fr }`, side by side, each written as if it were the original.

- Plain, short, concrete. No em dashes, no exclamation marks, no "not X but Y" flourishes, no rhetorical questions in rows of three. One joke a scene and none where something counts. The people are dry, warm, a little absurd, and take their work seriously.
- French says *vous*, uses typographic apostrophes (’) and guillemets « », and a space before `: ; ! ?`. Avoid forms that need the reader's gender; no « ·e ».
- People carry the name of a small useful thing (Match, Domino, Doorknob; Allumette, Domino, Poignée). Never twice the same person in the world: the names are in the sheets.
- What is counted is never commented. While something counts, people say the same whatever comes out.
- Forbidden everywhere: words that turn an observation into a verdict or promise what nobody can know. `tests/stations.test.ts` holds the list.

What a station has to say of itself: `name`, `pitch` (what one does, one sentence), `notice` ("Here I note … Also noted: … Not how long you take.", spoken by Plume, the scribe; every observable that is scored is covered, simulated people are called simulated), `shows` and `silent` for a House, `families`, `rule` (the task in writing, one text for each set of rules, everything the practice shows and not a hint more), `echo`.

`echo` is the only thing the world remembers: one small choice nobody could get right or wrong (which rope first, whose cup), out of two to five written values. All variants and `plain` are equally long, within a tenth. `seen` describes the picture of the place the morning after, the same for everybody.

## 8. The paper page

`Plain.tsx` gives the same form, rules and record to somebody who cannot or does not want to play: tables, buttons, sentences. It is not a poorer copy. Nobody should be better or worse off for using it.

- Build it from `@/ui/plain/parts` (`Grid`, `Act`, `Pills`, `Ticks`, `Says`, `Live`, `SpreadAsk`). Native controls, visible labels, everything reachable by keyboard, changes told in a `Live` region, focus moves to the new heading when a round begins. No picture is needed to understand anything; no colour carries a meaning alone; nothing runs out.
- It shows what the world shows, and nothing the world hides. What one has to walk to see in the world costs a press here.
- The practice comes first, exactly as in the world: shown once, then three goes. `proven(true)` when the person has shown that they know what is asked; after the third go somebody helps out and `proven(false)`. Call it once, before the first counted action. With `known` there is no practice.
- It has to be a pleasure to read: short paragraphs, the people of the place speak, tables with few columns that work at 390 px.

Look at it: `node tools/plain.mjs <id>` goes through a visit in the browser and takes pictures.

Pieces that several landscapes use are in `src/stations/shared/scenery.ts` (props, groups, cords, ropes to pull) and `feet.ts` (walking people about). `tales`, `mast` and `cistern` are the finished examples.

## 9. Before you say it is done

```
npx tsc --noEmit                                       no error in your files
PLACE=<id> npx vitest run tests/stations.test.ts       what every place has to live up to
npx vitest run tests/<id>.test.ts                      what yours has to live up to
npx oxlint src/stations/<id> tests/<id>.test.ts
npx tsx tools/calibrate.ts <id> 400 --dry
```

Code: TypeScript strict, no `any`, no non-null `!`, small functions, JSDoc on what is exported and on what is not obvious, saying why. No comment that repeats the code, no left-overs, no switch for a case that cannot happen. Names from the words table in `docs/architecture.md`.
