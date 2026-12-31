# Architecture

WorkHub is one platform with two doors. Through one, a person applies for a job by crossing a desert and bringing water back to it. Through the other, a House (a company) says what a job needs, and reads what people did. A third room, the Observatory, is open to everybody: it shows how well any of this works.

This page is the contract between the parts. If code and page disagree, one of them is wrong: fix it in the same change.

## The words we use

One word per thing, in code, in tests and in conversation.

| Word | Means | Not |
| --- | --- | --- |
| House | a company that hires | company, client, recruiter account |
| Job | one open position and what the House promises about it | offer, posting |
| Need | a skill tied to the task of the job that needs it | requirement |
| facet, domain | a skill, and one of the eight directions of the compass it belongs to | sub-skill, category |
| Station | a kind of place where something is observed (`cistern`, `treaty`...) | mini-game, test, challenge |
| Spot, Arm | a point of the land, and a stretch of the dry river between two of them | node, edge |
| Quest | the playable form of a job: places in a fixed order, and a story. The same for everybody who applies | campaign |
| Stop | one place of a quest | step |
| Road | a quest dealt to one person: every form drawn and sealed before the first step | instance |
| Deal, Form | how a station is dealt (seed, band, family), and what comes out | level |
| Visit | one person at one station, once | session, attempt |
| Evidence, Fact, Moment | successes out of chances; a counted sentence, with its count; a small scene without a number | score |
| Echo | the one thing somebody did at a place that comes back at the camp and in the letter. Never whether it was right | highlight |
| Candidacy | an application on the applicant's side | |
| Application, Desk | an application on the House's side, and the job it lies on | pipeline, ATS |
| Card, Dossier | what was seen of one skill; everything that travels to the House, sealed | report, profile |
| Journey | all a person owns: visits, candidacies, clothes, finds. On their own device | account, save game |
| certainty | how much of the spread between people in a number is real | reliability (that is a skill) |
| flock, herd | the six thirsty animals that travel with the player | pets, units |

In French the pages say *vous*. A House is *une Maison*, a quest *une quête*, a card *une carte*, a place *un lieu*.

## What must never break

These are promises to people, so they are tests, not intentions.

1. **The character never helps the player.** Clothes, mounts, colours and finds cannot reach movement, deals or scores (`tests/invariance.test.ts`).
2. **The world remembers how, never how well.** Forms are drawn before the first step. Whatever happened, the water comes back. No remark, sound or light in a place says whether something was right before its last counted moment.
3. **Nothing covert.** A place that counts is announced, in the notice before and by the scribe who sits down and writes while it lasts. What is not announced is not recorded.
4. **A House never sees**: a total, a rank, a match, a graph of skills, playing time, device, frame rate, route (world or plain page), adjustments, looks, wandering, practice, skills it did not ask for, other applications. There is no sorting and no filtering by a result, no bulk refusal, no automatic refusal. Everybody who applied is shown, in a random order per reader.
5. **Empty is not low.** Not measured is told as not measured, with the reason.
6. **A person decides**, in their own words, one application at a time, and everybody gets an answer. A job closes only when all have one.
7. **Records, not scores, are the truth.** Every reading can be made again from the actions, the deal and the edition of the rules. Editions are raised when an old record would read differently.
8. **No raw input is kept**: no mouse paths, no key timing, no voice, no face, no place. No variable for emotion, stress, personality, honesty, health or "potential" exists anywhere (word list in the research on law, section 16).
9. **Nothing predicts job performance until it has been shown to.** Every card says how much is known (`Rung`, E0 to E6). The words "scientifically validated", "unbiased", "cannot be faked" and "predicts" do not appear.
10. **Free for players**, no streaks, no countdowns, no random rewards, no prize for a result.

## The world has no interface

While somebody plays, there is no panel, no form and no page. What has to be understood is a thing, a plant, an animal or a person: turtles on a step want the water up to them, a nest on the next step must stay dry, people with empty jars wait where water is missing. People in the place do every gesture once before it is asked for. See `building-a-station.md`.

Nothing is written on the picture: no list of keys, no task, no distance, no names. What is drawn over the world is this, and nothing else:

- **the key E**, beside whatever is within reach, while it is within reach (`Hint` in `ui/play/PlayHud.tsx`);
- **a mark** over the next thing to do, without words (`Game.goal`, `ctx.lead`);
- **what people say**, among it the offer, the consent, the questions of the House at supper and the sending (`game/Talk.ts`, `realm/company/hiring.ts`). Where there is a choice, the two answers the player could give stand beside E and Q. Anything typed is typed as an answer to somebody;
- **the map**, on M, without names;
- **the person's own skills** (`SelfSheet.tsx`): the compass and what the newest visit showed. They appear once an application is sent, in the pool in the middle of the square (E), and from the pause page.

What the key does and what comes next exist in words for screen readers only. Walking, looking, Shift, Space, M and Esc are listed on the pause page. A telephone has round buttons, since it has no keys.

All of it is drawn as washes of pale watercolour without an outline (`ui/play/Wash.tsx`, `hud.css`). They bleed in and dry out.

A job is found, taken up and applied for inside the world. The same jobs can also be read on plain pages, and desks and the Observatory are pages only. Every place also exists as a plain page with the same form, the same rules and the same weight, for everybody who prefers it.

Only places whose landscape is built can be put into a quest (`catalogue()` in `quests/catalogue.ts`); `everyPlace()` lists the others too.

## Layers

An arrow means "may import". Nothing imports upwards, and nothing on the left knows about pictures.

```
core, i18n ─► science ─► stations (rules) ─► quests ─► hiring, journey ─► store, net ─► ui (pages) ─► app
                             │                                                              ▲
                             └────────► engine ─► game ─► stations (stage) ─► realm ────────┘
```

| Folder | Holds | May import |
| --- | --- | --- |
| `core/` | seeded randomness, ids, days, phrases, schema basics | |
| `i18n/` | `Text` with both languages, `tr`, plural forms, French spacing | `core` |
| `data/` | skills, roles, the land, stories, interview kit, calibration: JSON written by tools or by hand | |
| `science/` | taxonomy, evidence, the measurement model, practice, checks, the lab, the study format | `core`, `i18n`, `data` |
| `stations/<id>/` | `rules.ts`, `policy.ts`, `observables.ts`, `index.ts` pure; `stage.ts` and `pilot.ts` in the world; `Plain.tsx` on paper | pure files: `core`, `i18n`, `science`; stage: `engine`, `game` |
| `world/` | heights, the land and its river, air, life field | `core`, `data` |
| `quests/` | assembling a quest from needs, the atlas of all open quests on the river, stories, dealing a road | `science`, `stations` (descriptions only), `world/land` |
| `hiring/` | the House's side: reading a brief, guide, cards, dossiers, desk, guards | `science`, `quests` |
| `journey/` | the applicant's side: ledger, candidacies, sheets, purse, wardrobe, the drawn letter | `science`, `quests`, `hiring/model` |
| `store/` | keeping journeys and desks on the device, files to take away, the example Houses | all of the above |
| `net/` | sealing dossiers, links that carry a job, the optional mailbox | `core`, models |
| `engine/`, `game/` | drawing, body, camera, sound; hands, flock, people, staging | `core`, `world` |
| `realm/` | the whole desert as one place: hub, sites, springs, the river, a quest from first step to flight home | everything in the world |
| `ui/` | pages: `kit/` (building blocks), `house/`, `player/`, `observatory/`, `plain/`, `play/` | everything pure |
| `app/` | routes and start-up | everything |
| `server/` (beside `src/`) | the optional mailbox: Node only, no dependencies | `net` formats |

`science/`, `quests/`, `hiring/` and `journey/` are pure TypeScript: no DOM, no storage, no clock and no `Math.random`. Time and chance come in as arguments. They run in Node, in a worker and in a test alike.

## From a sentence to a decision

```
House                                    Applicant
─────                                    ─────────
three sentences about a day
  │ hiring/brief: words → skills, each confirmed by a person, each with its task
  ▼
quests/assemble: needs → stops           opens the notice: what is looked at, why, who reads it, who decides
  │                                        │ quests/road: draws and seals every form for this application
  ▼                                        ▼
Job ──► link or mailbox ───────────────► Candidacy ──► visits (world or plain page) ──► Reading
  │ quests/atlas: the river wakes          │ hiring/cards: asked skills only → Card, counted sentences
  ▼                                        ▼
Desk ◄── sealed Dossier ◄──────────────── sees the same cards first, adds a word, sends
  │ hiring/desk: follow who is playing and their cards, read answers blind, invite, interview with one guide, rate
  ▼
Decision, in the decider's words ──────► Reply
```

Data that crosses a border is checked with the zod schema of its model: `quests/model.ts`, `hiring/model.ts`, `journey/model.ts`, `science/study.ts`. Those four files are the contract. Change them only together with every user.

## The compass, the land and the quests

The eight domains are the eight directions. A place lies in the direction of the skills it speaks about, a job's spring in the direction of what the job needs (`taxonomy.direction`). The order round the compass is a map convention and claims nothing about how skills are related.

**A quest asks for two skills, three at most, at no more than three places, in 45 minutes at most, or 35 for a single skill** (`SKILLS_AT_MOST` and `PLACES_AT_MOST` in `quests/model.ts`, `TIME` in `quests/assemble.ts`). The skill that matters most is looked at in two places. Every further place has to earn its minutes, and a House can ask for a shorter quest, never for a longer one. Each stop says what it is asked `about`; a House hears about that and nothing else. With three places night falls after the second, and the quest can be put down there until another day.

The land is drawn once (`data/land.json`, by `tools/plan-land.ts`): 22 places for 14 stations, 32 springs, and one dry river joining everything. **The river is the node graph of all quests.** Publishing a job picks a free spring and a course through its stops along the river (`world/land.course`). Quests of different Houses share stretches and places wherever they can:

- the course that adds least new river is preferred, so neighbours grow together instead of beside one another;
- a place somebody has already played for one job, with the same edition and band, less than twelve months ago, can answer for the next job too, if the person opens the second gate themselves;
- a stretch gets greener with every open job that uses it, and the desert returns when nobody does. That number is a published count of open jobs. It cannot be bought.

## Where things live

Local first. A journey lives in IndexedDB on the applicant's device; a desk lives on the House's. A job travels as a link, a dossier as a sealed file or through the mailbox. The mailbox (`server/`) stores only what it cannot read: jobs are public anyway, dossiers are sealed to the House's key. It also hands out seeds and stamps the time, which is the only thing that makes a result more than a self-report.

Without a server the whole platform still works on one device, or by exchanging links and files. What it cannot do then is prove that a record was made honestly, and the pages say so.

## Languages, code, tests

- Every sentence a person reads exists in English and French, side by side: `{ en, fr }`. Plain, short, concrete. No "not X but Y" flourishes, no exclamation marks, no em dashes. French uses *vous*, typographic apostrophes, and no-break spaces before `: ; ! ?` and inside `« »`.
- TypeScript strict. No `any`. No `!` where a check can be written. JSDoc on everything exported, saying why rather than what. No version numbers in names, no compatibility layers: old shapes are changed, not supported.
- Small files with one subject. If two files do the same thing, one of them goes.
- Pure code is tested with Vitest, always against a brute-force or known answer where one exists. Every number shown to a person has a test with an example worked out by hand.
- `npm run typecheck`, `npm test`, and for places `node tools/rehearse.mjs`, before anything is called done.
