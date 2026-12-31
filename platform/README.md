# WorkHub, the platform

A person applies for a job by crossing a desert and bringing water back to it. A company, here a House, says in three sentences what the work is like, and gets a quest that looks at two or three skills. The Observatory shows everybody how well this works.

There is no account, no API key and no language model. A signed table of words reads the three sentences (`src/data`), everything a person does stays on their device, and an application travels sealed. A small server that cannot read what it carries is optional (`server/README.md`).

## Run it

```
npm install
npm run dev        # work on it
npm test           # every test
npm run build      # writes ../play, which is what the site serves
node tools/check-build.mjs
```

## Keep the numbers honest

| Command | What it does | When |
| --- | --- | --- |
| `npm run calibrate` | invented people play every place, and `src/data/calibration.json` learns how hard each thing is | after any change to the rules or the scoring of a place |
| `npm run recover` | asks whether the skill an invented person was given can be read back from what they did, and writes `src/data/recovered.json` | after `calibrate` |
| `npm run lab` | tries to break one place: wrong assumptions, few people, practice | before a place climbs a rung |

Invented people can show that a place does not work. They can never show that it says anything about work: only people can.

## What is finished

| Place | Rules, counting and paper page | Landscape in the world |
| --- | --- | --- |
| Cistern | yes | yes |
| baseline, watch, aqueduct, storm, heliograph, mast, canyon, oasis, herald, spans, tales | yes | no, the paper page opens over the world |
| caravan | rules only, no invented player and no page | no |
| treaty | no paper page | no |
| crossing | described in `docs/places/crossing.md` | no |

The last three are not in the catalogue, so no quest can lead there. Once a place is ready, `node tools/register.mjs <id>` puts it in; then calibrate and recover.

## Where to read on

- `docs/architecture.md`: the contract between the parts
- `docs/building-a-station.md`: how a place is made
- `docs/places/`: one page for every place
- `docs/science/synthesis.md`: what is known, with its sources
