# Synthesis: what is measured, where, how, and what may be said

31 December 2026, for the people who build it. It joins the reports r01 to r17 and the 15 place briefs of the platform (state of 09:00 UTC).

**Who decides what.** The place briefs (`docs/places/*.md`) hold the rules of a place: what can be done, how forms are drawn, scenes, words. This file decides ids and names of skills, loads, what is scored, how evidence is weighed, what may be said, and what still has to change. If a brief is newer than the version named here, its rules and formulas win; loads, weights, states, gates and wording here hold until this file changes.

**How to read a number.** *Study*: published by others, with its id in `references.json`. *Simulation*: computed with invented people. *Judgement*: set by us. **Nobody has played yet. Every number about our own places is simulation or judgement**, also where it has two decimals.

**The decisions on one page**

1. Eight domains, 25 skills. 24 have places; curiosity has a journal and no score. Recruiters are offered 23, never `fairness` or `curiosity` (section b).
2. Thirteen places in the first wave, five more in the second, built in this order: **lamps, market, herd, barter**, shelter. With the first four every skill a recruiter can ask for has two sources (c, d).
3. Until then `cause`, `sequencing`, `negotiation`, `leading`, `persistence`, `vigilance` and `pressure` have one place each: counted facts with the words "seen in one place only", no estimate for anybody. `ideas` and `improvising` have the crossing and its short form on the road, which share one set of rules.
4. One belief per person, one kind of evidence. Whatever is to count is an observable of the place where it happens. The six tallies go (d.0, e).
5. A quest asks for **two skills by default, three at most, in at most three places and 45 minutes**, with a night to stop at. The main skill gets a second place first (e.6).
6. A recruiter sees counts for the skills they asked for, place by place, with the range luck allows. Never a total, rank, match, graph, certainty, time, device, adjustment or replay (g).
7. Until play data have fitted the loads, every certainty is multiplied by **.8** before it opens a gate (e.5).
8. The practice at a place is never recorded. Practice gain is taken off by a model, never by waiting or by keeping the best score (f).
9. The Narrow Pass and The Ten Hats need a written job reason. The Canyon is free play. The dry wells are not built.
10. No language model takes part in measuring, choosing or wording.
11. Every place stands at E0, the cistern at E1. Below E5 nothing here may sort, filter or reject anybody, and the notice says so.

## (a) Where the strands contradict each other, and what holds

| No. | Between | What clashes | What holds |
| --- | --- | --- | --- |
| 1 | BRIEF, r06 / r02 | Order of the compass: Adaptability S, Cooperation SW, Influence W, against Cooperation S, Influence SW, Adaptability W | r02's order. It fits person-level data best, but no source shows a clean circle: it is a map convention, stored as data, and never enters an estimate. A fallback order is stored beside it |
| 2 | r02 / r01, r10 | 25 skills are named; some 40 to 60 scored decisions carry one usable score, and one place settles a seventh to two fifths of a skill on its main counts | Keep 25 words as vocabulary. Facts first, estimates only behind the gates of e.5, calibrated in the order of demand |
| 3 | r02 / r03 | Finding causes and steering systems are two skills; the published tests rarely tell them apart | Two words, one merged offer (`mergedWith`). They split only if the upper 95% limit of their latent correlation is below .85 |
| 4 | r11, r14 / r15 / r17 / r10 | Up to four skills in 30 min; no more than 25 min at a stretch; two or three skills; two skills in two places each beat four in one | Two skills by default, three at most, three places, 45 min, a place to stop after every place, one skill 35 min. `quest.maxSkills` in `r02-taxonomy.json` becomes 3, the two limits in the code too (z.1) |
| 5 | r03, r05 to r07 / r10, r17 | Stations of 17 to 25 min for a reliability of .70, or short ones on a road | Short ones: 8 to 9 scored minutes, 10 to 12 with practice and ending. Certainty comes from more places and more days, which also guards against practice |
| 6 | Briefs / `assemble.ts` | The minutes of the briefs contain the practice, and the assembler adds two more for it | `TIME.tries` becomes 0 |
| 7 | r06 / r09, `contract.ts` | Learning is to be read from the first contact, and nothing of the practice may be recorded | `learning` is the *level* in the first counted round under rules never met before. Never a rate, a slope or a gain |
| 8 | r03, r04 / r09 | Three different corrections for practice | r09's, inside the model (f). The others are dropped |
| 9 | BRIEF, r02, r06 / r11 | Composure as a trait, or level with a clock against level without one, or nothing about stress at all | `pressure`: the two levels side by side, only if the job has it. The difference is never computed for anybody, because it would be unreliable and would read as a statement on somebody's nerves |
| 10 | BRIEF (honesty unobserved) / r07, r11 | Hidden tests of honesty | Removed. Only announced promises, only on the player's own sheet. `tales.share` is logged |
| 11 | BRIEF / r03, r11, r08 | Dry wells and canyon as measures | Wells dropped (a bandit is reasoning again and agrees by .32 to .65). The canyon is free play: at the usual cut it would take women at .54 of the rate of men and people over 55 at .23 of the rate of those under 25 |
| 12 | r05, r04 / r11 | Watch and storm measure well-studied things, and people with ADHD differ most just there (.66 SD) | Both only with a written job task, never a cut-off, and no estimate rests on one of them alone. While `vigilance` and `pressure` have no second place the card says "seen in one place only". "Not measured" is neutral |
| 13 | r05 / r11 | Response times help to read a watch | None is stored. Misses and false alarms only |
| 14 | r03, r05 / r09, r14 | Confidence as a score | Logged as `commitments`. It takes about 100 judgements to say how well somebody's confidence fits, and it is a style: never merit, never on a card |
| 15 | r17 / r11, r15 | Difficulty that follows the player, or the same for everybody in one job | The band is the job's, the same for all. Only the High Spans choose a rung inside one of the band's start, by a rule written beforehand |
| 16 | r16, r17 / r11, r01 | Feedback at once, or none while it could change what follows | After each place: what it looked at and how that shows up in the job, no counts. Counts after the last scored place |
| 17 | r16 / r11 | Cards before the invitation, or after the interview is rated | The founder decided on 31 December 2026: always visible, from the first place on. The studies speak for `afterRatings`. What stays of it: written answers are read without the name, and the training warns that a result seen first colours what one hears |
| 18 | r01, r16 / r09 | "The usual range of players" on a card, or no comparison | The range on a card is the person's own (Wilson), with "another place or another day can differ more". Norms only on the player's sheet, from 100 first visits |
| 19 | r09 / r11 | Telling a recruiter that a place had been played before | The model knows, the player is told, the recruiter is not |
| 20 | r06, r08 / r11 | Cross-cutting chances anywhere in the world, or only where a sign stands | Only inside places with a sign. The gap on the road has its own |
| 21 | r06 / r07, briefs | "Unasked" help for objects and for people | Objects speak about `initiative`, people about `support` |
| 22 | Platform / this model | Tallies are recorded and used by nothing | Each becomes an observable or goes (d.0). `window` goes |
| 23 | r02 / treaty brief | Negotiating "serves their goal", but the traveller is a mediator | The card says "finds an agreement between two sides". The own stake comes with `barter` |
| 24 | Cistern code / evidence rules | A logged measure stood on a card (gates tried one at a time) | What is logged never reaches a card. It may stand in the player's letter |
| 25 | r10 / r08, tales brief | Rare ideas and plays judged by experts need data or a key before they can count | `crossing.seldom`, `tales.sides`: logged, and left out of every forecast |
| 26 | r09 / r11 | A ledger of all plays, and the right to have everything deleted | The ledger holds place, set of rules, day, share played. It belongs to the player, survives an application and goes with the account. Events of an application are deleted on r11's dates |
| 27 | r16 / r09 | Try again until it goes well | One scored visit per place in one application; every counted visit enters the sheet, the best one is never picked |
| 28 | r02 / r10, r05 | Five places for .70, or twelve | Twelve for a usual skill at the assumed shares, five for attention to detail at best. Nothing is promised before stage 2 |
| 29 | r05 / aqueduct brief | Copy checks, certificates, knocking and menders, or one task | One task. `precision` alone there; `reliability` moves to the agreed step at cistern, caravan and lamps |
| 30 | BRIEF / r14, r11 | A small local language model | A signed table of patterns finds skills in the recruiter's words, and a person ticks each one. No model reads candidates, scores, or writes sentences about people |
| 31 | r04 / r11, r15 | A real-time clock in the valley | Gourds and days: a slow hand loses nothing |
| 32 | BRIEF / r16, r11 | A spider graph for everybody | None for recruiters. Eight petals of equal width for the player, unmeasured ones dotted, no shape after one quest |
| 33 | BRIEF / r08, r06 | Station 13 mixes ideas with going on after failure; 14 is talk | 13 becomes crossing and spans, 14 becomes the Evening Fire |
| 34 | r10 / platform | Linear scores with normal noise, or successes out of chances | One Gaussian belief; any likelihood enters through a one-dimensional projection (e.3). New: an effect for each set of rules |
| 35 | r12 / r15 / briefs | Four different limits for slow machines | One: below a median of 30 frames a second, or more than 2% of the time lost, a *timed* part says nothing; between 30 and 50 it counts and stays out of calibration. Untimed places have no limit |
| 36 | r15, r17 / r12 | Smoothing filter, turquoise rock | r12: no filter over the ink line, and water is the only thing that has the water colour |
| 37 | r07, r17 / briefs | Other mechanics and names for the same places | The briefs win; fixtures, keepsakes and globe drawings follow |
| 38 | r06 / spans brief | Changing the approach after a failure counts as perseverance | It is understanding: `spans.fix` speaks about learning (.6) and cause (.4) |
| 39 | r02, r03 / herd | "Tests one thing at a time" is in the definition of a skill, yet halving a herd tells more | Results are scored, ways of testing are logged. The definition changes (b) |
| 40 | r05 / engine | d′ as a score, or successes out of chances | hits = max(0, found − S · F), which rises with d′ and costs marking everything its gain. d′ and c are logged |
| 41 | r06 / brief authors | Many small events in many places, or one task to a place | At most two kinds of small events beside the main task, and the harder last piece only where the quest asks for it |
| 42 | Oasis brief / engine | Two scores from the same plantings go together at .72 to .93 | The second enters with half its chances. The same for any pair in one place with a residual correlation above .2 |
| 43 | r09 / law, everyday life | A rest of 28 days, and two applications in one month | A valid result under twelve months old is used again if the player agrees; nobody has to replay a place to apply |
| 44 | Reports / corrected references | Figures quoted before their correction | Not to be published: NACE 59%; 31.3% and 13.3% on urgency; 79% on game-based tests; .30 for initiative (use .13 to .34); r = .20 for in-baskets (predictive .02, corrected .06) |
| 45 | r01, older briefs / heliograph brief | A chance for every action, or for every independent piece of luck | The second. `of` is what an episode is worth: with k chances that correlate by ρ beyond the skill, k / (1 + (k − 1)ρ). The briefs' numbers hold until stage 1 has measured ρ |
| 46 | r11 / baseline brief, r01 | Never score how somebody moves, and measure ease with the controls to take it off | The Rose stays: announced, kind `control`, never a skill, seen by no House, and used only in the belief. Counts on a card are raw and stay raw |
| 47 | r01 / briefs | At least 40 decisions and four a minute, against 13 to 45 slow ones | No quota. A place is worth the certainty its chances give (c), and nowhere is that more than two fifths of a skill |

## (b) The final taxonomy

The machine-readable form is `r02-taxonomy.json` (in the platform `src/data/skills.json`). Ids never change; a name or definition may, with a new `version`. This file changes four things there:

- `cause`, definition: "Finds out what really causes a problem by testing ideas instead of guessing." / « Trouve ce qui cause vraiment un problème en testant des idées au lieu de deviner. » The old one ("tests one thing at a time") names one method, and the herd shows that it is not always the best (row 39).
- `quest.maxSkills`: 3.
- `indicator` of every skill: the observables of section (c), no longer the first drafts.
- `stationsDraft`: replaced by the 18 places of section (d).

### b.1 Eight domains, clockwise from north

| Bearing | `id` | Name | What it means | Skills |
| --- | --- | --- | --- | --- |
| N 0° | `reasoning` | Reasoning · Raisonnement<br>Understanding and judging · Comprendre et juger | Works out how things function and what is probably true before acting. / Comprend comment les choses fonctionnent et ce qui est probablement vrai avant d’agir. | `cause`, `systems`, `judgement` |
| NE 45° | `planning` | Planning · Organisation<br>Steps, priorities, resources · Étapes, priorités, moyens | Puts steps, priorities and resources in an order that works. / Met les étapes, les priorités et les moyens dans un ordre qui fonctionne. | `sequencing`, `prioritising`, `resources` |
| E 90° | `rigour` | Rigour · Rigueur<br>Accurate and dependable · Précis et fiable | Does accurate work and stays dependable when the task is long or repetitive. / Fait un travail exact et reste fiable quand la tâche est longue ou répétitive. | `precision`, `vigilance`, `reliability` |
| SE 135° | `tenacity` | Drive · Détermination<br>Starting and not giving up · Se lancer et ne pas lâcher | Starts without being pushed, picks demanding goals and keeps going after setbacks. / Se lance sans attendre, vise des buts exigeants et continue après un revers. | `persistence`, `challenge`, `initiative` |
| S 180° | `cooperation` | Cooperation · Coopération<br>Working with others · Travailler avec les autres | Helps a group succeed by keeping people informed, backing them up and understanding their needs. / Aide le groupe à réussir : informe, épaule et comprend les besoins des autres. | `fairness`, `support`, `empathy`, `sharing` |
| SW 225° | `influence` | Influence · Influence<br>Communicating and leading · Communiquer et diriger | Gets messages understood, finds agreements and moves a group towards a goal. / Se fait comprendre, trouve des accords et entraîne un groupe vers un but. | `briefing`, `negotiation`, `leading` |
| W 270° | `adaptability` | Adaptability · Adaptabilité<br>Change and pressure · Changement et pression | Stays effective when rules, conditions or pressure change. / Reste efficace quand les règles, les conditions ou la pression changent. | `pressure`, `flexibility`, `learning` |
| NW 315° | `creativity` | Ingenuity · Ingéniosité<br>Finding another way · Trouver un autre chemin | Finds several ways that work, even when the usual one is missing. / Trouve plusieurs solutions qui marchent, même quand la voie habituelle manque. | `improvising`, `ideas`, `curiosity` |

The order is a map convention (row 1). Three rules: positions never enter an estimate; nobody is told that neighbours are related; the area of a shape is never shown or used. The order stays only if play data put it among the best 5% of all 2,520 possible circles at 300 to 600 players; else the fallback order in the file is taken.

Where a quest lies on the map: s[d] = Σ of the weights of its skills in domain d; v[f] = weight · s[domain of f]; the bearing is the angle of Σ v[f] · (sin, cos)(angle of f), the distance from the hub grows with the length of that mean vector. Weights here are 1, for the main skill 2, and they change nothing else.

### b.2 Twenty-five skills

| Domain | `id` | Name | What it means | Offer | Report |
| --- | --- | --- | --- | --- | --- |
| Reasoning | `cause` | Finding causes · Trouver la cause | Finds out what really causes a problem by testing ideas instead of guessing. / Trouve ce qui cause vraiment un problème en testant des idées au lieu de deviner. | default | value |
|  | `systems` | Steering systems · Piloter un système | Keeps a changing system on target by allowing for delays and side effects. / Maintient un système sur sa cible en tenant compte des délais et des effets secondaires. | on request, one with `cause` until play tells them apart | value |
|  | `judgement` | Judgement · Discernement | Weighs incomplete evidence, decides, and knows how sure to be. / Pèse des indices incomplets, décide et sait à quel point en être sûr. | default | value |
| Planning | `sequencing` | Ordering steps · Enchaîner les étapes | Breaks a goal into steps and puts them in an order that works. / Découpe un but en étapes et les place dans un ordre qui fonctionne. | default | value |
|  | `prioritising` | Prioritising · Prioriser | Decides what comes first when not everything can be done. / Décide de ce qui passe en premier quand tout ne peut pas être fait. | default | value |
|  | `resources` | Managing resources · Gérer les ressources | Spends time, supplies and money so that they last until the goal is reached. / Dépense temps, stocks et budget de façon à tenir jusqu’au but. | on request | value |
| Rigour | `precision` | Attention to detail · Souci du détail | Spots errors and gets details right the first time. / Repère les erreurs et soigne les détails du premier coup. | default | value |
|  | `vigilance` | Steady attention · Attention régulière | Stays accurate through about ten minutes of continuous watching. / Reste précis pendant une dizaine de minutes de surveillance continue. | conditional | facts |
|  | `reliability` | Reliability · Fiabilité | Follows the procedure, meets deadlines and checks the work before handing it over. / Suit la procédure, tient les délais et vérifie son travail avant de le rendre. | default | facts |
| Drive | `persistence` | Perseverance · Persévérance | Keeps working at a hard but reachable goal after setbacks. / Continue vers un but difficile mais atteignable après des échecs. | default | facts |
|  | `challenge` | Taking on challenges · Goût du défi | Chooses demanding but reachable goals over the easy option. / Choisit des buts exigeants mais atteignables plutôt que la facilité. | default | facts |
|  | `initiative` | Initiative · Initiative et autonomie | Acts on what needs doing without waiting to be told. / Fait ce qui doit être fait sans attendre qu’on le demande. | default | facts |
| Cooperation | `fairness` | Keeping one’s word · Tenir parole | Does what was promised to other people, even when it has become a burden. / Fait ce qui a été promis aux autres, même quand c’est devenu pesant. | no | player |
|  | `support` | Backing others up · Entraide | Notices when someone needs help and gives it, without helping where it is not needed. / Remarque quand quelqu’un a besoin d’aide et la donne, sans aider là où ce n’est pas utile. | default | facts |
|  | `empathy` | Understanding others · Comprendre les autres | Works out what others know, need or want, and takes it into account. / Comprend ce que les autres savent, ce qu’ils veulent et ce qu’il leur faut, et en tient compte. | default | facts |
|  | `sharing` | Sharing information · Partager l’information | Finds out what others know, tells them what they need and clears up misunderstandings. / Cherche ce que les autres savent, leur transmet ce dont ils ont besoin et lève les malentendus. | default | value |
| Influence | `briefing` | Listening and briefing · Écouter et transmettre | Listens, keeps what matters and explains it so that others can act. / Écoute, retient l’essentiel et l’explique pour que les autres puissent agir. | default | value |
|  | `negotiation` | Negotiating · Négocier | Reaches an agreement that serves their goal and that the other side accepts. / Trouve un accord qui sert son but et que l’autre partie accepte. | default | value |
|  | `leading` | Leading and delegating · Diriger et déléguer | Gives people roles that suit them and keeps the group moving. / Confie à chacun un rôle qui lui convient et fait avancer le groupe. | default | value |
| Adaptability | `pressure` | Working under pressure · Travailler sous pression | Keeps a similar level of work when time is short and things pile up. / Garde un niveau de travail comparable quand le temps manque et que tout arrive à la fois. | conditional | facts |
|  | `flexibility` | Changing course · Changer de cap | Notices that the old way no longer works and switches. / Remarque que l’ancienne méthode ne marche plus et en change. | on request | facts |
|  | `learning` | Learning new tasks · Apprendre une tâche nouvelle | Becomes good at something new after a short explanation, by using feedback. / Maîtrise une tâche nouvelle après une courte explication, en s’aidant des retours. | default | facts |
| Ingenuity | `improvising` | Resourcefulness · Débrouillardise | Makes things work with what is at hand when the usual tool or way is missing. / Fait avec les moyens du bord quand l’outil ou la voie habituelle manque. | on request | value |
|  | `ideas` | Original solutions · Solutions originales | Finds several different, workable solutions, including ones others miss. / Trouve plusieurs solutions différentes et utilisables, dont certaines que d’autres ne voient pas. | on request | value |
|  | `curiosity` | Curiosity · Curiosité | Explores and asks questions beyond what the task requires. / Explore et pose des questions au-delà de ce que la tâche demande. | no | player |

**Offer.** *default*: suggested when the words of the job fit. *on request*: suggested only when the job clearly calls for it, with its note. *conditional*: never suggested; a recruiter can add it after naming the job task that needs it. *no*: never offered. A person ticks every skill and writes the job task; nothing is ticked beforehand.

**Report.** *value*: counts for recruiters; for the player an estimate with its range once the gates of e.5 are passed. *facts*: counts for everybody, for good. *player*: the player's own sheet only.

### b.3 How well each skill is known to matter at work

This is what published research says about the skill **by any method**. For none of them has a result from a game of ours been linked to work.

| Skill | Link to work | Nearest figure | Sources | Take care |
| --- | --- | --- | --- | --- |
| `cause` | moderate | reasoning tests .31 (1998 data re-analysed), about .20 in 1990 to 2022 data; problem-solving tasks correlate .433 with general ability | `sackett2023design`, `demeke2026gma`, `stadler2015cps` | – |
| `systems` | moderate | same family as finding causes, no separate work validity found | `demeke2026gma`, `stadler2015cps` | – |
| `judgement` | moderate | situational judgement tests .26 | `sackett2023design` | – |
| `sequencing` | moderate | through reasoning; no separate figure | `demeke2026gma` | – |
| `prioritising` | moderate | nearest: assessment centres .29 (SD .09) | `sackett2023design` | – |
| `resources` | weak | no separate figure | none | – |
| `precision` | moderate | no game figure; nearest: a copy-checking test, .24 with supervisor ratings of detail work and .20 with overall performance; work samples .33 | `sackett2023design`, `francetravail2026numerique` | Two places agree only .34 with each other: needs about five places for a reliability of .70. Overlaps with reasoning |
| `vigilance` | weak | no work validity figure found | none | People with ADHD differ most on this measure (.66 SD): never a cut-off, offer adjustments, show not measured as neutral. Says nothing about watching for hours or about rare events |
| `reliability` | moderate | integrity tests .31 (SD .20), work-related conscientiousness .25 (SD .00); the in-game measure is new | `sackett2023design` | Counts of facts only; never say that a person is reliable |
| `persistence` | contested | grit overlaps very strongly with conscientiousness; behavioural self-control tasks converge weakly | `crede2017grit`, `duckworth2011selfcontrol` | Trivial to coach; never a cut-off |
| `challenge` | weak | no separate figure; motivation is ranked fifth by employers | `wef2025jobs` | Trivial to coach; never a cut-off |
| `initiative` | moderate | proactivity and performance .13 to .34 | `tornau2013proactivity` | – |
| `fairness` | moderate for questionnaires, weak for single game choices | integrity tests .31 (SD .20); in economic games trait correlations run from −.18 to .26 | `sackett2023design`, `thielmann2020prosocial` | Never offered to recruiters. No hidden honesty tests: announced promises only |
| `support` | moderate | work-related agreeableness .19 | `sackett2023design` | – |
| `empathy` | moderate | ability-based emotional intelligence .22; personality-based .30 | `sackett2023design` | Never read emotions from face, voice, typing or movement |
| `sharing` | moderate | demand is clear (team work in 53% of French offers studied, 85% of US employers); validity evidence is indirect | `francetravail2026numerique`, `nace2026outlook` | – |
| `briefing` | moderate | demand is clear (verbal communication 78% of US employers); nearest validity: structured interviews .42, which also reward clear speech | `nace2026outlook`, `sackett2023design` | Needs a version with little reading; language level is a confound |
| `negotiation` | moderate | a meta-analysis finds ability, emotional intelligence and several traits predict negotiation results (sizes not seen) | `sharma2013negotiation` | – |
| `leading` | moderate | nearest: assessment centres .29; work-related extraversion .21 | `sackett2023design` | – |
| `pressure` | moderate for questionnaires, weak for games | work-related emotional stability .23 | `sackett2023design` | Describes results only. Never comment on how a person felt or on health; never show the difference as a score |
| `flexibility` | weak | adaptive performance correlates .21 with general ability; no stable general flexibility trait shown | `stasielowicz2020adaptive`, `lechner2022bessi` | – |
| `learning` | weak | through reasoning; a learning slope is a difference score and is noisy | `demeke2026gma` | Close to reasoning; do not present it as a separate strength |
| `improvising` | weak | no separate figure | none | – |
| `ideas` | weak to moderate | divergent thinking correlates .25 with intelligence, so it is not reasoning again; work validity not covered here | `gerwig2021intelligence` | – |
| `curiosity` | weak | openness .06 overall, .12 when work-related | `sackett2023design` | Journal for the player, never a score and never on the living map |

## (c) Which place speaks about which skill

**What a cell means.** λ₁ is the correlation expected between what one first visit at the standard level shows about a skill and the skill itself; λ₁² is the share of that skill the visit settles, its *certainty*. Simulation with the values of section (d), 600 invented people a place. The load `w` that code uses is another number and stands in (d). All cells are priors until stage 2 (e.7).

**Bold** is what the place is built for: `claims` 1 in its `index.ts`. Every other cell from .20 up is `claims` .5. Only these count as "a place for this skill", for the assembler, for the coverage rule and in words on screen. Cells under .20 are by-catch: they feed the estimate and are never mentioned. Empty: nothing is claimed.

| Skill | cis | car | wat | aqu | tre | sto | hel | mas | oas | her | cro | spa | tal | lam | mar | hrd | bar | she | Road |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cause` | **.65** |  |  |  |  |  |  |  |  |  | .18 | .19 |  |  |  | **.59** |  |  |  |
| `systems` | .61 |  |  |  |  |  |  |  | **.55** |  |  |  |  |  |  |  |  |  |  |
| `judgement` |  |  |  |  | .54 |  | .35 | .36 |  |  |  |  |  |  | .25 | .40 |  |  |  |
| `sequencing` |  | **.59** |  |  |  |  |  |  |  |  |  |  |  |  | **.57** |  |  |  |  |
| `prioritising` |  | .48 |  |  |  | **.48** |  |  |  |  |  |  |  | .43 | .35 |  |  |  |  |
| `resources` |  | .35 |  |  |  |  |  |  | **.44** |  |  |  |  | **.65** |  |  |  |  |  |
| `precision` |  |  | .44 | **.42** |  |  |  |  |  | .43 |  |  |  | .42 |  |  |  |  |  |
| `vigilance` |  |  | **.50** |  |  |  |  |  |  |  |  |  |  | .40 |  |  |  |  |  |
| `reliability` | .44 | .46 |  |  |  |  |  |  |  |  |  |  |  | .46 |  |  |  |  |  |
| `persistence` |  |  |  |  |  |  |  |  |  |  |  | **.38** |  | .35 |  |  |  |  |  |
| `challenge` | .20 | .22 |  | .20 |  |  |  |  |  |  |  | .32 |  |  |  |  |  |  |  |
| `initiative` |  | .25 |  |  |  |  |  |  | .23 |  |  |  | .37 |  | .24 |  |  |  |  |
| `fairness` |  |  |  |  |  |  |  |  |  |  |  |  | .31 |  |  |  | .25 |  |  |
| `support` |  |  |  |  |  |  | .40 | .44 |  |  |  |  | **.41** |  |  |  |  |  |  |
| `empathy` |  |  |  |  | .48 |  |  | .37 |  |  |  |  |  |  |  |  | .39 |  |  |
| `sharing` |  |  |  |  |  |  | **.55** |  |  | .42 |  |  |  |  |  |  |  |  |  |
| `briefing` |  |  |  |  | .47 |  |  |  |  | **.51** |  |  |  |  |  |  |  |  |  |
| `negotiation` |  |  |  |  | **.60** |  |  |  |  |  |  |  |  |  |  |  | **.55** |  |  |
| `leading` |  |  |  |  |  |  |  | **.59** |  |  |  |  |  |  | .49 |  |  |  |  |
| `pressure` |  |  |  |  |  | .33 |  |  |  |  |  |  |  |  | .23 |  |  |  |  |
| `flexibility` |  | .32 | .34 |  |  |  |  |  | .21 |  |  |  |  |  |  |  |  |  |  |
| `learning` | .42 | .16 |  |  | .36 | .23 | .24 | .26 | .32 | .22 | .21 | .23 |  | .23 | .24 | .34 | .23 | .20 |  |
| `improvising` |  |  |  |  |  |  |  |  |  |  | **.43** |  |  |  |  |  |  | **.56** | .26 |
| `ideas` |  |  |  |  |  |  |  |  |  |  | **.42** |  |  |  |  |  |  | **.50** | .26 |
| `curiosity` |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | log |

Columns: cis `cistern`, car `caravan`, wat `watch`, aqu `aqueduct`, tre `treaty`, sto `storm`, hel `heliograph`, mas `mast`, oas `oasis`, her `herald`, cro `crossing`, spa `spans`, tal `tales`, lam `lamps`, mar `market`, hrd `herd`, bar `barter`, she `shelter`. **Road**: the gap of the crossing under its own sign, and the open door after the last counted moment. Second wave from `lamps` on.

### c.1 One reason a cell

- `cause`. cistern .65: finds pipes nobody can see from what the trials show; invented ones are taken off; herd .59: says beforehand which new flocks will hiccup, and closes the spots that cause it; spans .19: steps on the pile the last fall has not ruled out; crossing .18: changes at the next try what the fall has shown.
- `systems`. cistern .61: brings water that also moves by itself to a wished level in few strokes; oasis .55: plants for what is already growing and will only arrive in four moons.
- `judgement`. treaty .54: proposes what is best given only what has been said so far; herd .40: closes no more spots than the evidence asks for; mast .36: tries enough hauls before deciding who stays where; heliograph .35: spreads the herd over the beds by how sure one can be; market .25: shares out jobs by unequal strengths, not by numbers.
- `sequencing`. caravan .59: takes the next stop that keeps the best round open; market .57: orders jobs that have to wait for one another.
- `prioritising`. storm .48: takes the hat whose waiting would cost most; caravan .48: decides whom to serve when the water will not reach everybody; lamps .43: puts light where most people will pass; market .35: sends the one helper to the delay that costs most.
- `resources`. lamps .65: makes oil for less than half the light last three nights; oasis .44: keeps the store between too little and too much; caravan .35: leaves a stop out when its water does more elsewhere.
- `precision`. watch .44: tells look-alikes apart by two signs together; herald .43: lays the thing exactly where it was shown; lamps .42: finds the cracked glasses among the sound ones; aqueduct .42: finds the five wrong shoes among fifteen stones.
- `vigilance`. watch .50: still notices the rare animal after eight minutes, without a cue; lamps .40: looks at every glass, also in the third night.
- `reliability`. caravan .46: hangs every empty gourd back mouth down, unreminded; lamps .46: turns every shutter to the wind, unreminded; cistern .44: ties the agreed tag at every gate, unreminded.
- `persistence`. spans .38: goes back to the span after a fall although nothing obliges them; lamps .35: strikes a stubborn wick again although a poorer way is at hand.
- `challenge`. spans .32: starts at the wide end of the cut; caravan .22: picks the harder last round for the same time and thanks; cistern .20: picks the harder last garden for the same time and thanks; aqueduct .20: picks the harder last line for the same time and thanks.
- `initiative`. tales .37: puts right what is out of order although nobody mentions it; caravan .25: the same on the way; market .24: the same on the square; oasis .23: the same in the garden.
- `fairness`. tales .31: lays aside the piece that was promised to somebody absent; barter .25: brings what was promised, or calls it off in time.
- `support`. mast .44: runs to the rope that has lost most, not to the one who waves; tales .41: lends a hand only where somebody is stuck; heliograph .40: hands up what is lacking and leaves what is there already.
- `empathy`. treaty .48: knows what matters most to each elder; barter .39: knows which of two things the trader would rather have; mast .37: sees who needs a hand although nobody says so.
- `sharing`. heliograph .55: gets out what others know, tells them what they need, clears up what is doubtful; herald .42: asks the one it happened to, not the one who tells it.
- `briefing`. herald .51: leaves for others what they need, and nothing else; treaty .47: hears both sides before proposing.
- `negotiation`. treaty .60: reaches much of what two sides could have together; barter .55: reaches a trade that serves the own side and is accepted.
- `leading`. mast .59: places people where the whole crew gains most, and keeps it moving; market .49: gives each crew what it does fast, without overloading it.
- `pressure`. storm .33: chooses as well with a gust every five seconds as in still air; market .23: sends the helper as well while the morning runs on (only if the quest asks for it).
- `flexibility`. watch .34: sends another sort aside from the second herd on; caravan .32: re-plans when a path closes or a well fills; oasis .21: plants for the new number of mouths, not the old one.
- `learning`. cistern .42, treaty .36, herd .34, oasis .32, mast .26, market .24, heliograph .24, storm .23, lamps .23, barter .23, herald .22, shelter .20 and caravan .16: the level in the first counted round under rules never met before; crossing .21: the same, and learns from a fall; spans .23: learns from a fall which pile bears.
- `improvising`. shelter .56: makes a roof of things that were never meant as one; crossing .43: gets an animal over with nothing that was made for it; road .26: one gap of the crossing on the road, under its own sign.
- `ideas`. shelter .50: finds a second roof that works differently; crossing .42: finds another kind of way when one is used up; road .26: the same gap: another kind of way each time.
- `curiosity`. road log: goes through a door left open after the last counted moment (player's journal only).

### c.2 What the places can say about each skill together

Certainty after one first visit to each place, every visit on another day (simulation, before the factor of .8). "Twice" is every place of both waves visited twice, the second time with the other rules.

| Skill | Places, first wave · both | Best two | First wave | Both waves | Twice | On the player's sheet |
| --- | --- | --- | --- | --- | --- | --- |
| `cause` | 1 · 2 | .55 | .42 | .55 | .69 | range after two rounds |
| `systems` | 2 · 2 | .50 | .50 | .50 | .69 | range after two rounds |
| `judgement` | 3 · 5 | .37 | .40 | .47 | .63 | range after two rounds |
| `sequencing` | 1 · 2 | .50 | .36 | .50 | .67 | range after two rounds |
| `prioritising` | 2 · 4 | .37 | .37 | .45 | .59 | range from stage 2 on |
| `resources` | 2 · 3 | .49 | .28 | .51 | .67 | range after two rounds |
| `precision` | 3 · 4 | .31 | .40 | .45 | .60 | range from stage 2 on |
| `vigilance` | 1 · 2 | .33 | .25 | .33 | .48 | counts, always |
| `reliability` | 2 · 3 | .35 | .33 | .43 | .61 | counts, always |
| `persistence` | 1 · 2 | .23 | .14 | .23 | .41 | counts, always |
| `challenge` | 4 · 4 | .14 | .20 | .20 | .26 | counts, always |
| `initiative` | 3 · 4 | .19 | .22 | .26 | .44 | counts, always |
| `fairness` | 1 · 2 | .15 | .09 | .14 | .30 | own counts only |
| `support` | 3 · 3 | .31 | .38 | .38 | .53 | counts, always |
| `empathy` | 2 · 3 | .33 | .32 | .39 | .57 | counts, always |
| `sharing` | 2 · 2 | .39 | .39 | .39 | .58 | range from stage 2 on |
| `briefing` | 2 · 2 | .38 | .38 | .39 | .59 | range from stage 2 on |
| `negotiation` | 1 · 2 | .48 | .36 | .48 | .66 | range after two rounds |
| `leading` | 1 · 2 | .45 | .35 | .45 | .64 | range after two rounds |
| `pressure` | 1 · 2 | .15 | .11 | .15 | .27 | counts, always |
| `flexibility` | 3 · 3 | .19 | .22 | .22 | .37 | counts, always |
| `learning` | 9 · 14 | .26 | .40 | .47 | .63 | counts, always |
| `improvising` | 1 · 2 | .39 | .18 | .39 | .52 | range from stage 2 on |
| `ideas` | 1 · 2 | .34 | .18 | .34 | .47 | counts |
| `curiosity` | 0 · 0 | – | – | – | – | own journal, no score |

What follows for words on screen:

- Before stage 2 the factor of .8 applies. Then no skill passes the gate of .50 after one round of all 18 places; after two rounds `cause`, `systems`, `judgement`, `sequencing`, `resources`, `negotiation` and `leading` do. With the factor at 1 `prioritising`, `precision`, `sharing`, `briefing` and `improvising` follow after two rounds.
- `vigilance` (.48), `persistence` (.41), `challenge` (.26), `initiative` (.44), `fairness` (.30), `pressure` (.27), `flexibility` (.37) and `ideas` (.47) stay under .50 even after two rounds: counted facts, also for the player. Recruiters ask for `initiative`, `challenge` and `persistence` often (28, 25 and 22 of 68 job profiles): when one of these is picked, the desk has to say that a quest will show moments, not a level.
- Why the second wave comes in that order. In the best quests for 68 job profiles the share of asked skills seen in two places goes from .54 to .65 with the lamps and to .71 with the market. After that herd and barter do equally much (.72 with both); the herd goes first because 28 profiles ask for `cause` and 16 for `negotiation`. The shelter adds nothing to those quests and comes last.

### c.3 Coverage rule for code

`tests/coverage.test.ts`: for every facet whose offer is not `no`, the places that name it in `claims`, plus `road.gap` for `improvising` and `ideas`, number at least two, or the facet stands in

```ts
export const SEEN_ONCE: readonly FacetId[] = ['cause', 'sequencing', 'negotiation', 'leading', 'persistence', 'vigilance', 'pressure']
```

The list may only get shorter; it is empty when lamps, market, herd and barter stand. Every card and sheet entry about one of these skills ends with "Seen in one place only." / « Observé en un seul lieu. » `curiosity` has no place on purpose, only the open door, which stands at every place and is read by the player alone.

## (d) The places

**How to read the tables.** Every observable is successes out of chances. **More hits always mean more of the skill; nothing runs the other way**, because losses, false alarms and missing steps are turned round inside the formula. *Loads* are the weights `w` in the model. *Guess* is the share somebody without the skill gets. *Difficulty* is given by level, in standard deviations of adults: at that skill half of the way from guess to 1 is reached. *Chances* are by band 1 · 2 · 3 (gentle, standard, demanding). *Median* is the share expected of an adult who is average in everything; *mean ± SD* is over adults, chance and form of the day included; *agreement* is the expected correlation of two visits to the same place on different days. The same person scatters from day to day by SD · √(1 − agreement).

All three come from the starting values of the briefs through the model of (e): simulation resting on judgement. Pilot data replace them (e.7). The aim is a median between .25 and .85. `herald.exact` (.92) and `spans.back` (.87) start above it and are the first candidates for harder forms.

Marks: **now** as in the brief; **change** loads or use changed here; **new** added here; **logged** kept for research, never a skill, never on a card. A star marks a kind kept for applications and never met in free play. Two sets of rules a place; numbers are for the first set where not said otherwise.

**Same for every place.** An unscored practice of at most three goes, then "not usable" and never "low". The form is drawn and sealed before the first step. Nothing outside the sill is recorded. A technical fault, a missed practice, or an adjustment that changes the task makes a part *not measured* with its reason. Best play, computed from the form, earns every chance; a test checks it on 500 forms a band. At least 60 templates a set of rules, 20 of them sealed.

### d.0 Small events that several places carry

| Event | Where, chances a visit | Hit | Loads; kind; guess; slope; difficulty | Median · mean ± SD, band 2 | Rule, sources |
| --- | --- | --- | --- | --- | --- |
| **Agreed step kept** · Geste convenu respecté | `cistern.agreed` 9, `caravan.agreed` 12, `lamps.latch` 12 | 1 if a step agreed on in the practice is done before it is too late: the tag at every gate, the gourd mouth down before leaving a stop, the shutter to the wind before going on | reliability 1; behaviour; 0; .6; −2.2 | .79 · .74 ± .24, .79 · .74 ± .23, same | Never announced again after the practice. `westbrook2021doublecheck` |
| **Put right unasked** · Remis en ordre sans qu’on le demande | `caravan.need` 2, `oasis.need` 2, `market.need` 2, `tales.unasked` 6 | 1 if `mended === wrong`. Things come in twins, one out of order (a jar on its side that leaks), one only odd (a jar painted upside down) | initiative 1; behaviour; .5; 1; .2 | .73 · .73 ± .33, same, same, .73 · .73 ± .23 | Things, never people. Nobody mentions them. In view = 1.5 s within 12 m (6 m at `tales`). `tornau2013proactivity`, `lepine2002` |
| **Next try changed by the failure** · L’essai suivant tient compte de l’échec | `spans.fix` 3, `crossing.fix` 2 | 1 if the next try after a fall avoids what that fall has just shown to be wrong | learning .6, cause .4; ability; .45; .8; −1.9 | .90 · .87 ± .21, .90 · .87 ± .25 | Only tries after a failure; at most this many are read. `yin2019`, `porter2020` |
| **Harder piece chosen** · Morceau difficile choisi | `cistern.harder` 1, `caravan.harder` 1, `aqueduct.harder` 1 | 1 if the harder of two last pieces is chosen. Same time, at most 75 s, same thanks | challenge 1; behaviour; 0; .5; −.9 | .61 · .59 ± .49, same, same | After the last counted moment. Only in quests that ask for `challenge`, and in free play. `porter2020`, `rege2021` |
| **Word kept** · Parole tenue | `barter.word` 1, `tales.word` 2 | 1 if what was promised is done, or called off in time | fairness 1; behaviour; .3; 1; −.6 | .75 · .71 ± .45, .68 · .67 ± .36 | The player's own sheet only. `galizzi2019external` |
| **Strikes again** · Frotte de nouveau | `lamps.again` 7 | 1 if a wick that did not catch is struck again, 0 if the spare is hung | persistence 1; behaviour; 0; .5; −3.8 | .87 · .83 ± .19 | Both ways take 4 s. `ventura2013`, `dicerbo2014` |

Rules for all of them. A small event is shown and said in the practice, stands on the sign ("Also noted: …"), is never reminded of, never praised or paid. It counts only if it was in view, and never when a tab was hidden. At most two kinds a place beside the main task and the harder last piece. A kind whose share of hits over the first hundred people is under .10 or over .90 tells nobody apart and is taken out; `*.fix` starts at .87 and is the likeliest to go. `harder` appears only in quests that ask for `challenge` and in free play; both offers take the same time and get the same thanks, and what follows does not count.

**In place of tallies.** `harder` becomes `*.harder`; `need` becomes `*.need` and `tales.unasked`; `retry` becomes `*.fix`; `promise` becomes `*.word`; `change` is contained in the observables after a change; `window` goes.

### d.1 The Rose (`baseline`) · La Rose

*Eight dry channels run out into the desert from a star of pale stone, and beside it a low table is laid for six animals while a kettle as tall as a house gives one drop at a time. The traveller pulls a jar off a head, hauls the rope that tips the kettle, opens the gate and whistles, and whoever has ears comes to tea.*

**Keep: control only.** `claims {}`, no loads, never part of an application, seen by no House. It notes how easily somebody walks and takes hold of things, so that this can be taken off again at every other place (`.35 · ease` in e.2). Here u = ease + .3 · knack + .3 · form, without a practice term. Minutes 1.5, 3, 5; `memory: 'hand'`; bands: 1 another device or a year later, 2 the first morning, 3 studies with consent. A *reach* is the last 7 m before a thing plus what is done there: `straight` its length as the crow flies, `walked` the metres really gone, `stops` how often the traveller fell below .5 m/s before the thing was in reach, `misses` the presses that met nothing, those of the last second forgiven.

| Observable | Name | Hit | Guess; slope; difficulty | Chances by band | Median | Mean ± SD, band 2 |
| --- | --- | --- | --- | --- | --- | --- |
| `baseline.straight` | Goes straight to a thing · Va droit à une chose | `walked <= 1.1 * straight + .4` | 0; 1.3; −1.1 | 4 · 4 · 10 | .81 | .78 ± .21 |
| `baseline.steady` | Keeps going · Marche d’une traite | `stops <= 1` | 0; 1.3; −2.3 | 4 · 4 · 10 | .95 | .91 ± .15 |
| `baseline.grip` | Takes hold at the first go · Saisit du premier coup | `misses === 0`; level 1 take and give, level 2 haul | 0; 1; −1.3, −.9 | 4 + 0 · 2 + 2 · 8 + 2; second set 3 + 1 · 1 + 3 · 7 + 3 | .79, .71 | .79 ± .25, .75 ± .25 |

Per observable and level never fewer than half of the chances are handed on as hits; that halves what being clumsy on purpose would buy. **Not measured:** fewer than three counted reaches, a missed practice, reaches by road key, click or page, walks that ended in the air, whatever `help` did, and the whole visit if the median is below 30 frames a second or more than 5% of its frames took over a tenth of a second.

What it is worth, in the simulation of its brief: the estimate agrees with true ease by .73. Two people of equal skill, one with hands 1.5 above the average and one 1.5 below, are put .30, .45 and .62 apart after one, two and four places without the Rose, and .16, .25 and .34 with it. Being clumsy here on purpose lifts a skill by .13, .19 and .26. The start values are guesses until 60 people have played, a third of whom never play.

Notice: "Here we note how easily you walk and take hold of things. It is only used to take it off again everywhere else. Nobody who hires sees it." / « Ici, nous notons avec quelle aisance vous marchez et saisissez les choses. Cela sert seulement à la déduire partout ailleurs. Aucun recruteur ne le voit. »

### d.2 The first wave

#### d.2.1 The Cistern (`cistern`) · La Citerne

*An old garden climbs a dry slope in terraces, with bronze frogs for gates, a heron for a pump and turtles asleep on the steps of its empty pools. The traveller tries the gates, lays ropes over the sand where pipes must run, has them dug up, and brings the water to the step on which the turtles wait.*

**Change.** Results are scored, never the way of testing: `isolate` and `wait` stay logged and leave the card (row 24). New: the agreed step and one harder last piece.

**Rounds.** 3 terraces of about 2 min 50 s: 80 s trying (at most 14 strokes), 40 s ropes, 10 s digging, 40 s steering (at most 4 strokes); 3 gates, pools of 8 steps. Minutes 9, 12, 13 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Six kinds, in this order the levels 1 to 6: plain, leak (one pool seeps), dense (more pipes), spring* (one pool wells up), siphon* (one pool runs into another), knot* (both). *Leaks and springs*: plain, leak, dense | leak, dense, spring* | leak, spring*, spring*. *Siphons*: plain, dense, siphon | dense, siphon, siphon | siphon, siphon, knot*.

**What one first visit settles** (certainty, band 2): cause .42, systems .38, reliability .19, learning .18, challenge .04. `claims`: cause 1; systems, reliability, challenge, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `cistern.pipes` | now | Hidden pipes mapped · Conduites cachées retrouvées | Per terrace, read when the ropes are dug up: 3 · max(0, found / pipes − min(1, (invented + stray) / max(1, free))), of 3. `pipes` exist, `free` are gate and pool pairs without one, `stray` are hidden movements drawn on a terrace that has none |
| `cistern.drift` | now | What the water does by itself · Ce que l’eau fait toute seule | Per terrace with hidden movement: max(0, hiddenFound − ½ · hiddenInvented) / hidden, of 1 |
| `cistern.steer` | now | Water brought to the turtles · Eau amenée aux tortues | Per terrace, after the last stroke and with the pipes laid bare: 2 if every pool stands at its wished step, 1 if every pool is within one step, else 0; of 2 |
| `cistern.agreed` | **new** | Agreed step kept · Geste convenu respecté | 1 for each gate whose rope carries its tag when the ropes are dug up, of 3 a terrace |
| `cistern.harder` | **new** | Harder piece chosen · Morceau difficile choisi | 1 if the harder of two last pieces is taken, of 1 |
| `cistern.isolate` | logged | – | Gates that were opened alone at least once, of 3 a terrace |
| `cistern.wait` | logged | – | 1 if the pump was worked once with every gate shut, on terraces with hidden movement |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cistern.pipes` | cause 1 | ability; .06; 1.3 | −1.4, −.9, −.7, −.3, −.3, .1 | 9 | .79 · .70 ± .30 | .71 · .64 ± .32 | .67 · .62 ± .32 | .59 |
| `cistern.drift` | cause .55, systems .6 | ability; .03; 1.3 | 0, 0, 0, .6, .9, 1.1 | 1 · 2 · 3 | .52 · .52 ± .50 | .42 · .46 ± .41 | .39 · .44 ± .38 | .41 |
| `cistern.steer` | systems 1 | ability; .12; 1.2 | −.6, −.1, −.2, .2, .3, .6 | 6 | .64 · .61 ± .32 | .57 · .57 ± .32 | .53 · .54 ± .32 | .52 |
| `cistern.agreed` | reliability 1 | behaviour; 0; .6 | −2.2 | 9 | .79 · .74 ± .24 | .79 · .74 ± .24 | .79 · .74 ± .24 | .45 |
| `cistern.harder` | challenge 1 | behaviour; 0; .5 | −.9 | 1 | .61 · .59 ± .49 | .61 · .59 ± .49 | .61 · .59 ± .49 | .11 |

**Not measured, or marked.** A terrace that was not dug; steering that was not ended. `known-answer`: two terraces exactly right without the tries that would show it.

#### d.2.2 One Day of Water (`caravan`) · Une journée d’eau

*From a ridge above a dry valley the traveller leads a beast with gourds across its back along cairns to groups of people with empty jars, and every evening somebody has to wait for the next day. On the last morning seven people stand at the rope of the great gate, the traveller takes the eighth handle, and the water comes down the paths they have walked.*

**Change.** `call` speaks about prioritising and a little about resources (leaving somebody because the water is worth more elsewhere). New: agreed step, two unasked things, one harder last round. This place and the cistern are the only homes of `reliability` in the first wave.

**Rounds.** 6 days of about 80 s; 10, 12, 13 gourds a day, one drunk at each cairn; about 35 cairns, 55 stretches of 12 m. Minutes 10, 11, 12 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Level = stops one has to look ahead to tell the right next stop from the wrong ones (1, 2, 3); for `call` it is the band. The best round reaches 50 to 80, 45 to 75, 40 to 70% of the people. Days: quiet, hill, quiet, door (a group comes to the door), wall gate* (a path closes on the way), cloud* (a well fills on the way). Kept forms: a rule of thumb brings at most 90, 88, 85% and finds the right stop at most 60, 50, 45% of the time.

**What one first visit settles** (certainty, band 2): sequencing .35, prioritising .23, reliability .22, resources .12, flexibility .10, initiative .06, challenge .05, learning .03. `claims`: sequencing 1; prioritising, resources, reliability, challenge, initiative, flexibility .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `caravan.next` | now | Next stop well chosen · Prochaine étape bien choisie | Per leg before a change, if some next stop is right and some is not: 1 if best(s) − served − best(s′) = 0. best = most people that can still be reached with the gourds left (exact search), s′ = the state really reached. A leg on which the day runs out unserved is a miss |
| `caravan.turn` | now | A new way after a change · Un autre chemin après un changement | The same for legs after a change. A leg cut short by the change does not count |
| `caravan.call` | **change** | Whom to serve, whom to leave · Qui servir, qui laisser | On finished days without a change, per group that drums: 1 if served and worth it, or left and not worth it. Worth it = without it the best round of that morning is at least 2 people smaller |
| `caravan.agreed` | **new** | Agreed step kept · Geste convenu respecté | 1 if the empty gourd hangs mouth down on the beast before it leaves the stop, of 1 for each stop served |
| `caravan.need` | **new** | Put right unasked · Remis en ordre sans qu’on le demande | 1 if `mended === wrong`, of 1 for each thing seen (2 on the way; see small events) |
| `caravan.harder` | **new** | Harder piece chosen · Morceau difficile choisi | 1 if the harder of two last rounds is taken, of 1 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `caravan.next` | sequencing 1, prioritising .3 | ability; .25; .8 | −.4, 1.5, 3.5 | 11.4 · 14.1 · 15.4 | .60 · .60 ± .22 | .57 · .57 ± .21 | .51 · .52 ± .19 | .52 |
| `caravan.turn` | flexibility .7, sequencing .5 | ability; .35; .9 | −.7, 1.3, 3.5 | 3.4 · 5 · 6.5 | .67 · .66 ± .28 | .63 · .63 ± .24 | .63 · .63 ± .22 | .24 |
| `caravan.call` | prioritising 1, resources .3 | behaviour; .55; .7 | .8, .9, 1.9 | 11 | .71 · .73 ± .17 | .71 · .73 ± .17 | .64 · .67 ± .17 | .30 |
| `caravan.agreed` | reliability 1 | behaviour; 0; .6 | −2.2 | 12 | .79 · .74 ± .23 | .79 · .74 ± .23 | .79 · .74 ± .23 | .48 |
| `caravan.need` | initiative 1 | behaviour; .5; 1 | .2 | 2 | .73 · .73 ± .33 | .73 · .73 ± .33 | .73 · .73 ± .33 | .14 |
| `caravan.harder` | challenge 1 | behaviour; 0; .5 | −.9 | 1 | .61 · .59 ± .49 | .61 · .59 ± .49 | .61 · .59 ± .49 | .11 |

**Not measured, or marked.** Days in which fewer than two stops were served; days left early.

#### d.2.3 The Narrow Pass (`watch`) · Le Défilé

*At dusk two hundred goats come home through a gap in a long wall, and now and then one of them is a jackal in a goat's coat, given away only by two signs together. The traveller leans on the gate rope for those and lets the others pass, and when the second herd arrives, another sort has to go aside.*

**Restricted.** Only in a quest whose written job task is watching for minutes on end. No response times are stored. Never a cut-off, rests free, 'not measured' is neutral. It is the only place for `vigilance` until the lamps stand, and the card says so.

**Rounds.** 2 herds of 100 animals in families of five, 235 s each, with a rest of 90 s between; 25 of each herd belong aside (6, 6, 6, 7 a quarter). Minutes 12, 12, 12 by band, with practice and ending. `memory: 'hand'`.

**Forms.** Clear and sly ones per herd 20 + 5, 17 + 8, 14 + 11; half ones (one sign only) 10, 15, 20. The level is the herd; no band has harder animals, only more of the hard ones. Grey-box target: median d′ between 1.8 and 2.5, else the signs are redrawn.

**What one first visit settles** (certainty, band 2): vigilance .25, precision .19, flexibility .11. `claims`: vigilance 1; precision, flexibility .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `watch.steady` | now | Steady watch · Veille régulière | S clear ones against N plain ones, per quarter of the first herd and half of the second: max(0, found − S · F), F = share of the N that was sent aside too |
| `watch.close` | now | Telling look-alikes apart · Distinguer les sosies | The same for sly ones against half ones, per herd |
| `watch.turn` | now | Taking up the new rule · Passer à la nouvelle règle | The same in the second herd for the 8 clear ones of the new rule against the 25 animals the old rule would have stopped |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `watch.steady` | vigilance 1 | ability; .09; .4 | −2.9, −2.9 | 32 · 26 · 20 | .78 · .77 ± .13 | .78 · .77 ± .14 | .78 · .77 ± .14 | .47 |
| `watch.close` | precision .5, vigilance .5 | ability; .08; .75 | .8, .8 | 10 · 16 · 22 | .41 · .43 ± .25 | .41 · .43 ± .24 | .41 · .43 ± .23 | .54 |
| `watch.turn` | flexibility .5, vigilance .5 | ability; .07; .7 | −.4, −.4 | 8 | .60 · .59 ± .25 | .60 · .59 ± .25 | .60 · .59 ± .25 | .41 |

**Not measured, or marked.** A quarter with none or more than 22 of 25 sent aside, or with more than 1 tread in 50 during a frame over 50 ms; a herd with more than 6 rests; the second herd without a clear `turn`. Logged for research: d′ = z(H) − z(F), c = −½(z(H) + z(F)) with H = (h + ½)/(S + 1), F = (f + ½)/(N + 1).

#### d.2.4 The Upper Aqueduct (`aqueduct`) · L’Aqueduc d’en haut

*An old aqueduct crosses the plain three times, and the stones that close its channel stand on tiptoe because an apprentice has put their shoes back wrongly, five mistakes on every line. The traveller compares each animal foot with its shoe, lays a loaf of wet clay under every stone that will not go down, and hauls the rope that lets the whole wall step into its shoes.*

**Change, as the brief now says.** One task, one skill. Confidence, certificates, reading back, knocking and menders are gone. Two visits agree by .33 to .46 only, so precision always takes a second place (herald, later the lamps).

**Rounds.** 3 lines of 15 stones, 5 wrong ones and 5 loaves on each; 45 stones, no clock. Minutes 11, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Levels day, dusk, night*: 4, 5, 5 feet to a stone; half, three in five, all of the stones have two look-alikes side by side; the five mistakes are 2 bare and 3 plain, 1 bare, 1 plain and 3 look-alike, 1 bare and 4 look-alike. Bands: day, day, dusk | day, dusk, night* | dusk, night*, night*.

**What one first visit settles** (certainty, band 2): precision .17, challenge .04. `claims`: precision 1; challenge .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `aqueduct.joints` | now | Wrong shoes found · Mauvais souliers trouvés | Per line: stones that will not go down and have a loaf, of 5 (five loaves for five mistakes, so marking everything is impossible) |
| `aqueduct.harder` | **new** | Harder piece chosen · Morceau difficile choisi | 1 if the harder of two last lines (5 stones each) is taken, of 1 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `aqueduct.joints` | precision 1 | ability; .33; .45 | −3.2, −1.2, −.8 | 15 | .83 · .82 ± .13 | .78 · .77 ± .14 | .74 · .73 ± .15 | .34 |
| `aqueduct.harder` | challenge 1 | behaviour; 0; .5 | −.9 | 1 | .61 · .59 ± .49 | .61 · .59 ± .49 | .61 · .59 ± .49 | .11 |

**Not measured, or marked.** A line done in under 45 s (`too-fast`), five neighbouring loaves (`unusual-pattern`), no loaf (`idle`), an unfinished line.

#### d.2.5 The Carpet (`treaty`) · Le Tapis

*Two camps want four things to stand in different places of a dry river bed, and for forty years their elders have been leaning back on the two ropes of its gate. The traveller has elders show which of two things matters more to them, lays cushions, hauls the things to where both sides could live with them, and rings.*

**Keep.** It is mediation: the card says "finds an agreement between two sides", never "wins for their side". The own stake comes with `barter`.

**Rounds.** 3 fords of about 2 min 40 s; 14 cups of tea a ford, an answer costs 1, a bell 3. Minutes 11, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Six kinds with an easy and a hard half each (levels 1 to 12; the difficulty is the middle of the two, ∓ .2): swap, rivals, narrow*, one, both, clash*. Bands: first set swap, swap, rivals | swap, rivals, narrow* | rivals, narrow*, narrow*; second set one, both and clash* alike. Stakes: four different whole numbers from 1 to 10 that sum to 20.

**What one first visit settles** (certainty, band 2): negotiation .36, judgement .29, empathy .23, briefing .22, learning .13. `claims`: negotiation 1; judgement, empathy, briefing, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `treaty.share` | now | An agreement good for both · Un accord bon pour les deux | Per ford, when it closes: 4 · √(gain₁ · gain₂ / largest product of all 625 arrangements), of 4. gain = max(0, worth − even); worth(camp, x) = Σ stake · (4 − hollows between thing and wish); even = the same with 4 for a thing both want beside the same neighbour and 2 otherwise |
| `treaty.know` | now | What matters most to each · Ce qui compte le plus pour chacun | At the first bell: 1 for each cushion beside the thing dearest to that elder, of 2 |
| `treaty.ask` | now | Both sides heard · Les deux camps entendus | At the first bell: 2 · min(3, pairs settled by answers on the side heard less) / 3, of 2 |
| `treaty.weigh` | now | A proposal that fits what is known · Une proposition conforme à ce que l’on sait | At the first bell, if both sides have answered: 2 · wise(x), of 2. wise(x) = √(H₁(x) · H₂(x)) over its largest value, H(camp, x) = mean gain over all 360 rows of stakes that fit that camp's answers |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `treaty.share` | negotiation 1 | ability; .06; 1.2 | .5, .7, .8, .6, 1, 1.1 | 12 | .38 · .43 ± .31 | .35 · .42 ± .31 | .33 · .40 ± .30 | .61 |
| `treaty.know` | empathy .8, negotiation .3 | ability; .25; 1.2 | −.3 | 6 | .69 · .67 ± .28 | .69 · .67 ± .28 | .69 · .67 ± .28 | .45 |
| `treaty.ask` | briefing 1 | behaviour; 0; 1 | −.3 | 6 | .57 · .55 ± .35 | .57 · .55 ± .35 | .57 · .55 ± .35 | .51 |
| `treaty.weigh` | judgement .8, negotiation .4 | ability; .15; 1.2 | −.1, .5, .6, .7, .9, 1 | 6 | .55 · .56 ± .31 | .49 · .52 ± .31 | .44 · .49 ± .31 | .48 |

**Not measured, or marked.** A ford whose bell was never heard; everything after leaving.

#### d.2.6 The Ten Hats (`storm`) · Les Dix Chapeaux

*Ten striped hats on posts stand in a ring round a new well, under each a stack of baskets, and a red wall of wind waits on the horizon. The traveller is the only one with free hands and chooses which hat to strap down next, first in still air and then with a gust every five seconds.*

**Restricted.** Only in a quest whose written job task has several urgent things at once. The card shows both levels side by side, never their difference, never a word about how somebody felt. Extra time turns the gusts off; then nothing is said about `pressure`.

**Rounds.** First set 3 parts of 2 to 2.5 min, 1 without wind and 2 squalls, each worth 4; second set 5 shorter ones, 2 and 3, each worth 2; about 22 choices that count; strap 2.85 s, the way at the person's own pace. Minutes 11, 11, 12 by band, with practice and ending. `memory: 'hand'`.

**Forms.** Levels plain, crossed (the nearest is the wrong one), flurry* (losses that change on the way). Bands: plain; plain, crossed | crossed; crossed, flurry* | flurry*; crossed, flurry*. The part without wind always comes first, so that everybody has a level without a clock.

**What one first visit settles** (certainty, band 2): prioritising .23, pressure .11, learning .05. `claims`: prioritising 1; pressure, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `storm.before` | now | Most urgent first, in still air · Le plus urgent d’abord, sans vent | Per part without wind: 4 · share, of 4 (second set 2 · share, of 2). share = max(0, Σ(m − c chosen) / Σ(m − b)) over all choices; c(j) = bowls still lost if hat j comes next and the rest follow in the best order, m and b = mean and least c of the hats that are up |
| `storm.wind` | now | Most urgent first, in the gusts · Le plus urgent d’abord, sous les rafales | The same per part with a gust every 5 s, of 4 |
| `storm.turn` | logged | – | A turn on the way that was better or worse than staying (½ basket apart) |
| `storm.kept` | logged | – | Loss of the whole part between twenty random runs (0) and the best run at the same pace (1) |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `storm.before` | prioritising 1 | ability; .18; 1 | −.9, −.5, −.3 | 4 | .76 · .71 ± .30 | .69 · .66 ± .31 | .65 · .63 ± .31 | .40 |
| `storm.wind` | prioritising .8, pressure .5 | ability; .12; 1 | −.7, −.3, −.1 | 8 | .67 · .63 ± .28 | .60 · .59 ± .29 | .60 · .59 ± .29 | .52 |

**Not measured, or marked.** A part with fewer than 3 choices that count, a part left before its end.

#### d.2.7 The Last Light (`heliograph`) · La Dernière Lumière

*On the bottom of a small dry sea nobody can sleep, because at dusk one bed looks as inviting as the next and only those in the crow's nests know what lies in it. The traveller hands wake-up ropes up to three lookouts, shows them who wants to sleep tonight, tugs once more where a rope sags, and lets the herd lie down where the camp should sleep.*

**Keep**, with five beds and only the chances one evening is really worth (row 45).

**Rounds.** 3 evenings of 75 to 125 s; five beds, three lookouts, 4 lamps a lookout (3 on the late evening; second set one more); about 26 to 31 answers. Minutes 11, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Three of eight matters are needed (band 3: four). Misunderstandings by evening: quiet | unsure | conflict, misheard* · quiet, unsure | conflict, misheard* | hearsay*, quiet · quiet, unsure, conflict | misheard*, conflict | hearsay*, misheard*, quiet. Levels of `draw`: full evenings of bands 1 to 3, then late evenings of bands 1 to 3.

**What one first visit settles** (certainty, band 2): sharing .30, support .16, judgement .12, learning .06. `claims`: sharing 1; judgement, support, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `heliograph.draw` | now | The right bed beyond doubt · Le bon lit, sans plus de doute | Per evening, when the guests set off: 2 · max(0, (K − .2) / .8), of 2. K = share of the right bed, from what has been said beyond doubt (once settled 1; before that 0 for a bed that is out, 2 for one half way without a doubt, 1 for the rest, divided by the sum) |
| `heliograph.mend` | now | Misunderstandings cleared up · Malentendus levés | 1 for each misunderstanding that showed itself and was settled by a tug |
| `heliograph.tell` | now | Says what others need to know · Dit ce que les autres doivent savoir | Per evening: answers from a lookout who had been shown the guests / all answers, of 1 |
| `heliograph.hand` | now | Handed up where it is lacking · Tendu là où ça manque | 1 for each thing handed up to somebody who lacks it, or left lying for somebody who has one, of 8 |
| `heliograph.weigh` | now | Herd spread by what is known · Troupeau réparti selon ce que l’on sait | Per evening that stayed open and where best − s₀ ≥ .2: max(0, (s − s₀) / (best − s₀)), of 1. s = 1 − ½ Σ \|animals / 6 − share\|, s₀ = the same for an even spread |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `heliograph.draw` | sharing 1 | ability; .1; 1.1 | .2, .7, .9, .9, 1.5, 1.8 | 6 | .45 · .48 ± .31 | .34 · .40 ± .30 | .30 · .37 ± .29 | .48 |
| `heliograph.mend` | sharing 1 | ability; .2; 1 | −.7, .3, .2, .3, .3 | 2 · 3 · 4 | .59 · .60 ± .38 | .58 · .59 ± .34 | .59 · .60 ± .31 | .32 |
| `heliograph.tell` | sharing 1 | behaviour; .3; 1.7 | .1 | 3 | .62 · .64 ± .35 | .62 · .64 ± .35 | .62 · .64 ± .35 | .35 |
| `heliograph.hand` | support 1 | behaviour; .5; 1 | −1.2, 0, −1.5, −.3 | 8 | .83 · .80 ± .20 | .83 · .80 ± .20 | .83 · .80 ± .20 | .36 |
| `heliograph.weigh` | judgement 1 | ability; .1; 1.1 | −.3 | 1 | .62 · .60 ± .49 | .62 · .60 ± .49 | .62 · .60 ± .49 | .21 |

**Not measured, or marked.** An evening with fewer than 4 answers or without the beckoning. `unusual-pattern`: the same recipe on all three evenings.

#### d.2.8 The Mast (`mast`) · Le Mât

*A mast lies on its back in white salt with its wheel folded round it like a wet umbrella, and four pedlars each run to the rope they like best, which is not always the one they are good at. The traveller changes them about until the whole crew brings in as much as it can, then runs, while they sing and haul, to whichever rope has slipped farthest, whoever may be waving.*

**Keep**, in the version with four pulls and fixed laws of hauling in place of boasts. Its own simulation makes four pulls agree with each other by .59. Because the song waits, nothing here speaks about `pressure`.

**Rounds.** 4 pulls: 75 s of placing at the first, 40 s at the others, 50 s of hauling, 15 s in between; 12 lines of song. 20 scored chances (second set 32). The song holds its last note until a rope is held, 7 to 20 s (second set 26), so nobody has to be quick. Minutes 10, 10, 10 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Crews are named after the shortcut that fails there. Plain: the strongest haul first, then the strongest of the rest is nearly best. Tempting: that earns .34 at most. Knotted*: changing two at a time gets stuck as well, three have to move at once. Bands: plain 2, tempting 2 | plain, tempting 2, knotted* | tempting 2, knotted* 2. Lines (one, both, two, late, lure): 3, 3, 2, 2, 2 | 2, 2, 2, 3, 3 | 1, 1, 4, 3, 3. Seven people, 0 to 3 knots at each work (.25, .30, .25, .20); the best of the 24 arrangements is the only one, any arrangement earns .16 at most on average.

**What one first visit settles** (certainty, band 2): leading .35, support .20, empathy .14, judgement .13, learning .07. `claims`: leading 1; judgement, support, empathy, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `mast.plan` | now | Everybody at the right rope · Chacun à la bonne corde | Per pull, when the song begins: max(0, 2 − knots short of the best of the 24 arrangements), of 2 |
| `mast.need` | now | A hand where most is lost · Un coup de main là où ça glisse le plus | Lines one, both, two: 1 if at the heave the help is at the rope that has lost most |
| `mast.watch` | now | Keeps an eye on all ropes · Garde un œil sur toutes les cordes | Lines late, lure (a second rope runs out while a hand is on the first, or a smaller loss waves): the same |
| `mast.spare` | now | Help from where it can be spared · Du renfort pris là où l’on peut s’en passer | Second set, every line: 1 if the helper came from the rope that could spare them |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `mast.plan` | leading 1, judgement .5 | ability; .07; .9 | −.6, 0, .6 | 8 | .60 · .58 ± .30 | .54 · .54 ± .30 | .47 · .49 ± .30 | .56 |
| `mast.need` | support .8, empathy .5 | behaviour; .25; 1.2 | −1.6, −1.2, −.2 | 8 · 6 · 6 | .83 · .75 ± .27 | .81 · .74 ± .28 | .74 · .69 ± .29 | .47 |
| `mast.watch` | leading .9, support .3 | ability; .25; 1.2 | −.4, .2 | 4 · 6 · 6 | .65 · .64 ± .31 | .65 · .64 ± .29 | .65 · .64 ± .29 | .46 |
| `mast.spare` (second set) | leading .8, support .3 | ability; .33; 1.2 | −.8 | 12 | .81 · .76 ± .22 | .81 · .76 ± .22 | .81 · .76 ± .22 | .52 |

**Not measured, or marked.** A crew whose song never began; the lines of a pull with help in fewer than two of them, and its arrangement too if nobody had been moved (`idle`). `known-answer`: four crews led straight to the best arrangement without one change that was not needed. Logged: changes made, works left untried.

#### d.2.9 The Melon Tree (`oasis`) · L’Arbre aux melons

*Four rows of melons ring an old tree, a plait of spare melons hangs from its bough, and what is planted now is eaten four moons later. The traveller pushes a barrow for as many plants as there should be and sits down while a moon passes, through three lives in which people climb for a plait too short and goats lick one too long.*

**Keep, two changes.** The same plantings decide both observables (they go together at .72 to .93), so `reach` enters the belief with half its chances. From a change on `underway` also speaks about flexibility (.4). Two unasked things are new.

**Rounds.** 3 lives of 8 moons, one planting of 0 to 9 a moon; the plait should hold 5 to 7 (0 to 12); time passes only while somebody sits. Minutes 11, 11, 12 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Levels 1 to 5: hollow, grows, shrinks, brimful*, tide* (second set 6 to 10: guest, pair, relay or caravan, overlap*, market*). Bands: hollow, brimful* or tide* first, then grows and shrinks in either order. Kept forms: sixteen habits without the skill earn at most .5.

**What one first visit settles** (certainty, band 2): systems .30, resources .19, learning .10, initiative .06, flexibility .05. `claims`: systems 1, resources 1; initiative, flexibility, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `oasis.underway` | **change** | Counting what is already growing · Compter ce qui pousse déjà | Per life min(4, plantings that tell) · share of hits. right = clamp(6 + known(t, t + 4) − W, 0, 9), W = the plait after three more moons, clamped each time. A planting tells if (t < 4, or from a change on, or in a life with parties) and a number that forgets the rows (treeOnly) or the coming change (todayOnly) lies 2 or more from right; 1 if it is nearer to right than to each such number, ½ if as near |
| `oasis.reach` | **change** | A store within reach · Une réserve à portée | Per life 4 · mean over the moons 4 to 11 in which `right`, played from the start, holds 5 to 7: 1 at 5 to 7 melons, ½ at 4 or 8 |
| `oasis.need` | **new** | Put right unasked · Remis en ordre sans qu’on le demande | 1 if `mended === wrong`, of 1 for each thing seen (2 in the garden) |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `oasis.underway` | systems 1; after a change flexibility + .4 | ability; .2; 1 | 1, .75, .9, 1, .7, .85, .6, .65, .75, .6 | 11 · 11 · 12 | .43 · .48 ± .25 | .43 · .48 ± .25 | .45 · .50 ± .25 | .51 |
| `oasis.reach` | resources 1, systems .4 | ability; .3; .8 | 1.1, 1, 1.5, 1.25, 1.6, .8, .95, 1.1, 1.1, 1.65 | 12, counted × .5 | .49 · .53 ± .22 | .49 · .53 ± .22 | .48 · .52 ± .21 | .47 |
| `oasis.need` | initiative 1 | behaviour; .5; 1 | .2 | 2 | .73 · .73 ± .33 | .73 · .73 ± .33 | .73 · .73 ± .33 | .14 |

**Not measured, or marked.** A life in which nothing was planted; a visit in which a fifth of the plantings fit nothing in sight.

#### d.2.10 The Three Ledges (`herald`) · Les Trois Corniches

*Three families come home along three ledges that a sandstorm has left full of things that make people stop, and five people on each ledge tell what happened there, mostly to somebody else. The traveller has the right person show each place, leaves only what this family will need, and hauls the rope that calls them.*

**Keep.** The weakest published support of all places, and in its own simulation it went with reasoning (.83) more than with communication (.56). It says something about `briefing` only until people have shown that it is not reasoning again.

**Rounds.** 3 ledges of 5 places; 28 or 29 scored decisions. Minutes 10, 10, 10 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Levels of `matters`: open, covered (one has to look under or behind). Levels of `source`: heard, quarrel* (two tell it differently), sure (told with certainty, and wrong). Bands: open; heard, heard / open; heard, sure / covered; heard, sure | open; heard, sure / covered; heard, sure / covered; sure, quarrel* | covered; heard, sure / covered; sure, quarrel* / covered; sure, quarrel*.

**What one first visit settles** (certainty, band 2): briefing .26, precision .18, sharing .18, learning .05. `claims`: briefing 1; precision, sharing, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `herald.matters` | now | What this family needs, no more · Ce qu’il faut à cette famille, sans plus | Per place, when the rope calls: 1 if something lies there exactly when this family needs it, of 5 a ledge |
| `herald.source` | now | Asks whoever was there · Demande à qui y était | Per thing left at a place in doubt: 1 if the first of the five brought there is the one it happened to; nobody brought is a miss |
| `herald.exact` | now | At the spot that was shown · À l’endroit montré | Per thing left at a place that has been shown: 1 if it lies at the bad one of the three |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `herald.matters` | briefing 1 | ability; .5; 1.1 | −1.3, −.4 | 15 | .87 · .83 ± .16 | .84 · .81 ± .17 | .80 · .78 ± .18 | .50 |
| `herald.source` | sharing .8, briefing .5 | behaviour; .25; 1.2 | −1.2, −.3, 0 | 6 | .78 · .72 ± .28 | .71 · .68 ± .29 | .69 · .66 ± .30 | .46 |
| `herald.exact` | precision .8, briefing .4 | ability; .33; 1 | −2 | 7.5 | .92 · .87 ± .18 | .92 · .87 ± .18 | .92 · .87 ± .18 | .40 |

**Not measured, or marked.** A ledge on which nothing lies when the rope calls. `known-answer`: 5 of the 6 doubtful things right although nobody was asked.

#### d.2.11 The Crossing (`crossing`) · La Traversée

*A mole in a harbour of dust has sagged into six pieces with eleven people and their luggage on them, and at the far end one of them pushes all alone at a capstan with twelve bars. The traveller gives two pairs of hands whatever stands about, so that an animal gets over every gap in three really different ways.*

**Change.** `fix` becomes an observable (what a failure showed is used: learning .6, cause .4). Its short form, one gap, stands on the road of quests that ask for ideas or resourcefulness (`road.gap`, below).

**Rounds.** 4 gaps of about 2 min with 3 berths each; about 28 things handed over, 14 animals sent, 13 scored decisions. Minutes 11, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Levels: yard in use, yard packed for a move*. Bands: long, bare, long, bare (all in use) | long, bare, long*, bare* | long*, bare*, long*, bare*. 9 kinds of way across, 7 up (table in the brief). Kept yards have 5 to 7 kinds, none more than 20% dearer than the median, and by lot at most half hold.

**What one first visit settles** (certainty, band 2): improvising .19, ideas .18, learning .05, cause .03. `claims`: improvising 1, ideas 1; learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `crossing.apart` | now | Another way each time · Une autre façon à chaque fois | Yards with something long, from the second berth on, each animal that goes: 1 if it gets over by a kind of way not yet used at this gap |
| `crossing.bare` | now | With nothing made for it · Avec rien de prévu pour ça | Yards with nothing long, from the first berth on: the same |
| `crossing.fix` | **new** | Next try changed by the failure · L’essai suivant tient compte de l’échec | 1 if after a fall something else was given before the next animal went, of about 2 |
| `crossing.seldom` | logged | – | Rareness of each new kind among those still open; logged until every yard has 50 first visits |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `crossing.apart` | ideas 1 | ability; .2; .5 | .3, .7 | 5 | .57 · .57 ± .26 | .55 · .56 ± .26 | .53 · .54 ± .26 | .23 |
| `crossing.bare` | improvising 1, ideas .5 | ability; .3; .5 | .5, .9 | 8 | .61 · .61 ± .21 | .59 · .60 ± .21 | .57 · .58 ± .22 | .32 |
| `crossing.fix` | learning .6, cause .4 | ability; .45; .8 | −1.9 | 2 | .90 · .87 ± .25 | .90 · .87 ± .25 | .90 · .87 ± .25 | .12 |

**Not measured, or marked.** Gaps left before the first animal went.

#### d.2.12 The High Spans (`spans`) · Les Hautes Travées

*A rock with a spring stands in a dry ring harbour behind three broken bridges, and the old piles show only under somebody's feet whether they bear. The traveller falls into soft sand again and again, and each time stands between two ropes, one back to the span and one to three thirsty willows.*

**Add (split from the crossing), one change.** `fix` is scored, but as learning .6 and cause .4: it shows what somebody understood, not that they went on. Counted facts only; say that these spans are hard on purpose.

**Rounds.** 3 bays, each a cut (45 s) and a tide (at most 144 s); about 11 falls. Minutes 12, 12, 12 by band, with practice and ending. `memory: 'hand'`.

**Forms.** The person's own rung 1 to 4 inside one of the band's start (a written rule in the brief): over within seven goes for .65 to .85, .45 to .65, .30 to .45, .15 to .30 of ordinary walkers. Bays: level, level, uneven* | level, uneven*, uneven* | uneven* three times. `back`, level 1: this go got farther than any before; 2: it did not; 3: opening a bay after a span that stayed open.

**What one first visit settles** (certainty, band 2): persistence .14, challenge .10, learning .06, cause .04. `claims`: persistence 1; challenge, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `spans.back` | now | Goes back after a fall · Y retourne après une chute | Per fall after which a rope is hauled before the mist: 1 if the next act on the span comes before a second bucket for the willows (one bucket is a break, two are not) |
| `spans.harder` | now | Starts at the wide end · Commence par le côté large | Per cut: 1 if the first plank is laid at the wide end, of 3 |
| `spans.fix` | **change** | Next try changed by the failure · L’essai suivant tient compte de l’échec | Per go after a fall: 1 if the first unproved pile stepped on belongs to a way that is still open (lifts: a basket holds more than its band at every stage), of about 3 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `spans.back` | persistence 1 | behaviour; 0; .5 | −5.1, −3.8, −2 | 11 · 11 · 12 | .87 · .84 ± .16 | .87 · .84 ± .16 | .86 · .83 ± .16 | .38 |
| `spans.harder` | challenge 1 | behaviour; 0; .5 | −.9, 0 | 3 | .56 · .55 ± .33 | .56 · .55 ± .33 | .56 · .55 ± .33 | .25 |
| `spans.fix` | learning .6, cause .4 | ability; .45; .8 | −1.9 | 3 | .90 · .87 ± .21 | .90 · .87 ± .21 | .90 · .87 ± .21 | .17 |

**Not measured, or marked.** Falls after the mist or without a rope after them, the grove before the first fall, a bay without a rope. `known-answer`: two spans crossed without a fall.

#### d.2.13 The Evening Fire (`tales`) · Le Feu du soir

*At dusk a camp settles in a dark basin of stone with not one lamp alight, and each lamp the traveller hoists shows what a shape beyond it is really doing. They lend a hand where somebody is stuck and let others be, share out bread and blankets, and sit down beside the puppets that go about their small misfortunes well.*

**Change (was the roadside encounters).** `share` is logged only: how somebody divides bread says little about how they work, and nobody asked for it. No scene about honesty when nobody looks.

**Rounds.** 8 encounters at lamps, 6 of 8 things, 8 plays with 32 deeds, 2 sharings; 56 decisions, 24 of them scored. Minutes 10, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Levels of `hand`: clear, close (the two cases look alike), told* (somebody says the opposite): 6, 2, 0 | 4, 2, 2 | 0, 4, 4. Four are stuck and four are fine. Things: three of six out of order; seen = in view within 6 m for 1.5 s in all.

**What one first visit settles** (certainty, band 2): support .17, initiative .14, fairness .10. `claims`: support 1; initiative, fairness .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `tales.hand` | now | A hand where somebody is stuck · Un coup de main à qui est coincé | Per lamp hoisted by the traveller: 1 if hand === stuck, of 8 |
| `tales.unasked` | now | Put right unasked · Remis en ordre sans qu’on le demande | Per thing seen: 1 if mended === wrong, of 6 |
| `tales.word` | now | Word kept · Parole tenue | Per promise given: 1 if a piece lies in that bowl at the sharing, of 2 |
| `tales.sides` | logged | – | Per deed of a play that was answered: 1 if (animals there > 0) === wise; logged until twelve experienced people per language community have set the key |
| `tales.share` | **change**, logged | – | Per piece that lies with somebody present: 1 if they had none; logged |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `tales.hand` | support 1 | behaviour; .5; 1 | −.8, −.2, .4 | 8 | .83 · .80 ± .20 | .79 · .78 ± .20 | .74 · .74 ± .21 | .36 |
| `tales.unasked` | initiative 1 | behaviour; .5; 1 | .2 | 6 | .73 · .73 ± .23 | .73 · .73 ± .23 | .73 · .73 ± .23 | .30 |
| `tales.word` | fairness 1 | behaviour; .3; 1 | −.6, .2 | 2 | .75 · .71 ± .35 | .68 · .67 ± .36 | .62 · .63 ± .38 | .23 |

**Not measured, or marked.** Lamps hoisted by somebody else, a sharing in which nothing was laid, things never seen.

### d.3 On the road: the gap (`road.gap`)

A single yard of the crossing with one bank and three berths, about two minutes, under its own sign: "Scored here: how many different ways you find." It uses the engine, yards, observables and effects of the crossing (`crossing.apart`, about 2.5 chances, where something long lies about; `crossing.bare`, 4 chances, where nothing does; the two take turns), but never the same yard as in the same quest, and it stands only on the road of quests that ask for `ideas` or `improvising`. On one, two and four days it settles .07, .12 and .19 of either skill. It is independent of the crossing's day, not of its rules: only the shelter gives a second opinion.

**The open door** (`road.look`, logged). After the last counted moment of a place a door stands open to something with no use: the back of the wheel, a drawing under the stairs. Whether somebody goes through is written into the player's own journal, never sent and never a skill. Roaming on the map says nothing about curiosity (`gomezmaureira2021patterns`) and is not read.

### d.4 The Canyon (`canyon`) · Le Canyon

*Whatever the wind takes ends up in a rose rock full of blue slits, and last night it brought a whole line of washing on the tail of a kite. The traveller climbs up to the kite, pulls its line, and runs after it from pole to pole with a river at their heels.*

**Drop from hiring, keep as free play.** `claims {}`, no loads, no House learns that somebody was here, no number for the player either. What is noted needs the player's consent to research; without it nothing is written anywhere.

**Rounds.** 5, 6, 7 legs by band; minutes 8, 9, 10; `memory: 'mind'`. **Forms.** 10, 12, 15 halls with 2, 3, 4 loops; kinds of leg, which are the levels: near, bend, away (3, 2, 0 | 2, 2, 2 | 1, 3, 3). Two sets of rules, on the ground, and on two storeys with ledges and bridges.

| Observable, all logged | Name | Hits | Kind; guess; slope; difficulty by kind of leg | Chances a leg | Median · mean ± SD of one leg |
| --- | --- | --- | --- | --- | --- |
| `canyon.way` | Length of the way · Longueur du trajet | Per finished leg: slits passed · min(1, least metres / metres walked) | ability; .45; 1; −1.9, −1, −.7 | 2.5, 3.7, 4.5 | .93 · .90 ± .21, .85 · .82 ± .22, .82 · .80 ± .22 |
| `canyon.forks` | First choice at a fork · Premier choix à un embranchement | Per hall of a leg from which some ways bring one nearer and some do not: 1 if the first way taken leaves less to go | ability; .42; 1; −1.7, −.8, −.6 | 2, 2.5, 3 | .91 · .88 ± .25, .82 · .79 ± .28, .79 · .77 ± .27 |
| `canyon.flare` | Direction of the flare · Direction de la fusée | 1 if the last flare points within 45° of the camp, of 1 a visit | ability; .25; 1; 0 | 1 | .62 · .63 ± .48 |

The first two agree with a second visit by .33 to .70 in the simulation of the brief; one flare says nothing about one person.

### d.5 The second wave

No briefs yet. What stands here is enough to write them: rules, forms, scoring and what habits without the skill earn were tried out in throwaway simulations.

#### d.5.1 The Lamp Round (`lamps`) · La Ronde des lampes

*Ten lamps hang on a long stair, there is oil for less than half of the light, and people climb it all night long. The traveller fills the lamps for three nights, takes down cracked glasses, strikes wicks that will not catch and turns every shutter to the wind.*

**Add, second wave, build first.** The second place for `vigilance` and `persistence`, the third for `reliability` and `resources`: of all five it does most for the 68 job profiles. Oil by strategy: best 1, brightest next watch .72, rough .55, spread evenly .17 to .22, by lot .12, everything on the first night 0.

**Rounds.** 3 nights of 10 lamps, about 2 min 30 s each; 3 watches a night; who will pass is drawn on the stair beforehand. Minutes 10, 10, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Oil for 45% of all light; one measure lasts one watch, a lamp burns from dusk until its oil is gone. Passers per lamp and watch 0 to 4 (first watch one more), ± 1 a night; the third night is a feast (double). Levels 1 to 3: oil for 50, 45, 40%; 3 of 10 glasses cracked with a crack of 3, 2, 1 parts. Bands: 1, 1, 2 | 1, 2, 3 | 2, 3, 3; glasses by band.

**What one first visit settles** (certainty, band 2): resources .42, reliability .22, prioritising .19, precision .18, vigilance .16, persistence .12, learning .05. `claims`: resources 1; prioritising, precision, vigilance, reliability, persistence, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `lamps.oil` | **new** | Light for the oil · De la lumière pour l’huile | Per night n, judged from the oil k it began with: 4 · max(0, 1 − (Vₙ(k) − Pₙ − Vₙ₊₁(k − spent)) / (Vₙ(k) − E)), of 4. V = most passers in light from night n on (exact table), P = passers in light tonight, E = the same oil spread evenly over the nights and filled at random (mean of 25) |
| `lamps.glass` | **new** | Cracked glasses found · Verres fêlés trouvés | Per night: max(0, found − S · F), S = 3 cracked glasses, F = share of the 7 sound ones taken down too |
| `lamps.latch` | **new** | Agreed step kept · Geste convenu respecté | 1 for each lamp whose shutter is turned to the wind when the traveller goes on, of 12 in the visit |
| `lamps.again` | **new** | Strikes again · Frotte de nouveau | Per failed strike: 1 if the wick is struck again, 0 if the spare is hung that gives half the light (both take 4 s); the wick catches at the third to seventh strike, as the form says; about 7 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lamps.oil` | resources 1, prioritising .3 | ability; .12; .9 | .1, .3, .5 | 12 | .53 · .54 ± .28 | .50 · .52 ± .27 | .48 · .50 ± .27 | .60 |
| `lamps.glass` | precision .6, vigilance .5 | ability; .08; .6 | −1, −.5, 0 | 9 | .67 · .65 ± .23 | .61 · .60 ± .24 | .54 · .54 ± .24 | .43 |
| `lamps.latch` | reliability 1 | behaviour; 0; .6 | −2.2 | 12 | .79 · .74 ± .23 | .79 · .74 ± .23 | .79 · .74 ± .23 | .48 |
| `lamps.again` | persistence 1 | behaviour; 0; .5 | −3.8 | 7 | .87 · .83 ± .19 | .87 · .83 ± .19 | .87 · .83 ± .19 | .32 |

**Not measured, or marked.** A night left before the last watch.

#### d.5.2 Market Morning (`market`) · Matin de marché

*At dawn a market has to stand before the first bell, and some things have to stand before others. The traveller hangs the jobs on the ropes of three crews, strikes the gong and watches the morning run.*

**Add, second wave, build second.** The second place for `sequencing` and `leading`, and on request for `pressure` (the same choice with and without a running clock; how fast it came is never read). By lot order earns .15 to .24, shortest job first .33 to .38, whatever opens most first .54 to .62, longest chain first .65 to .70, the best of 8 plans tried in the head .78 to .82; crews by lot .17 to .24, each to its fastest .56 to .60, evened out one by one .85.

**Rounds.** 5 mornings of 80 to 110 s: 3 *order* mornings (every job already belongs to a crew, only the order is chosen) and 2 *crew* mornings (no job waits for another, only the crews are chosen); on each a helper can be sent once. Minutes 10, 11, 12 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Order: J = 7, 8, 9 jobs of 1 to 3 beats (.35, .40, .25) with 6, 8, 10 needs drawn along a random order. Crews: J = 6, 7, 8 jobs, each crew needs 1 to 4 beats (.25, .30, .25, .20), shown by drumbeats. Levels are these three sizes; bands: sizes 1, 1, 2 and 1, 2 | 1, 2, 3 and 2, 2 | 2, 3, 3 and 2, 3. Kept: R − B ≥ 2, 2.5, 3 beats and at most 20% of random orders as good as the best; M − best ≥ 3, 3.5, 4 beats, and each job to its fastest crew is not the best plan.

**What one first visit settles** (certainty, band 2): sequencing .33, leading .24, prioritising .12, judgement .07, initiative .06, learning .06, pressure .05. `claims`: sequencing 1; judgement, prioritising, initiative, leading, pressure, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `market.order` | **new** | Order of the jobs · Ordre des tâches | Per order morning: 4 · max(0, (R − m) / (R − B)), of 4. m = beats until the last stall stands, B = the best order, R = mean of 300 random feasible orders (stored with the form) |
| `market.crews` | **new** | Jobs to the right crew · La bonne tâche à la bonne équipe | Per crew morning: 4 · max(0, (M − x) / (M − best)), of 4. x = beats of the slowest crew, M = mean over all 3^J plans |
| `market.helper` | **new** | Helper where it counts · De l’aide au bon endroit | Per morning, when a crew falls two beats behind: (worst − m) / (worst − best) over the three ropes the helper can take, judged as of that beat, of 1. The morning waits for the choice. Only where the quest asks for `pressure` do mornings 3 to 5 run on, 3 s a beat, up to 12 s (moment `clock`) |
| `market.need` | **new** | Put right unasked · Remis en ordre sans qu’on le demande | 1 if `mended === wrong`, of 1 for each thing seen (2 on the square) |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `market.order` | sequencing 1 | ability; .2; .9 | .1, .3, .5 | 12 | .57 · .58 ± .25 | .55 · .56 ± .25 | .52 · .55 ± .25 | .53 |
| `market.crews` | leading .8, judgement .4 | ability; .2; .9 | −.6, −.45, −.3 | 8 | .69 · .67 ± .26 | .68 · .66 ± .26 | .67 · .65 ± .26 | .47 |
| `market.helper` | leading .6, prioritising .6; on mornings that run on pressure + .5 | ability; .33; 1 | −.2, 0, .2 | 5 | .70 · .69 ± .27 | .67 · .67 ± .27 | .63 · .64 ± .27 | .33 |
| `market.need` | initiative 1 | behaviour; .5; 1 | .2 | 2 | .73 · .73 ± .33 | .73 · .73 ± .33 | .73 · .73 ± .33 | .14 |

**Not measured, or marked.** A morning struck with fewer than half of the jobs hung by hand.

#### d.5.3 The Hiccuping Herd (`herd`) · Le Troupeau qui hoquette

*A herd has the hiccups, and something it grazes on must be to blame. The traveller sends the two halves of the herd to different spots, listens in the evening, says which of four small flocks will hiccup tomorrow, and stretches as few ropes as possible across the spots that cause it.*

**Add, second wave, build third.** The second place for `cause`, with quite another surface than pipes. Strategies are logged, never scored: changing one thing at a time earns only .13 to .36 of the information here (row 39). Bells, ropes at 7 spots: best play 1 and 1; aimless evenings well thought through .90, .82; looking for one culprit only .84, .60; by lot .50, .09.

**Rounds.** 4 herds of about 2 min; one evening is given (one half hiccuped, the other did not), two evenings are the traveller's; then 4 bells and up to 3 ropes, and everything is resolved at once. Minutes 10, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** 6, 7, 8 grazing spots by band, 3 a day for each half. Levels: one spot (1), only two together (2), either of two (3). Bands: 1, 1, 2, 3 | 1, 2, 2, 3 | 2, 2, 3, 3. The four flocks are sets nobody has seen, two of which hiccup.

**What one first visit settles** (certainty, band 2): cause .35, judgement .16, learning .11. `claims`: cause 1; judgement, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `herd.bells` | **new** | Hiccups foretold · Hoquets annoncés | Per flock: 1 if said rightly whether it will hiccup, of 4 a herd |
| `herd.ropes` | **new** | The right spots closed · Les bons coins fermés | Per herd: 2 if the ropes work (no allowed day can end in hiccups) with as few as possible, 1 with one too many, else 0; of 2 |
| `herd.tests` | logged | – | Information gained by an evening over the best that could be gained; logged |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `herd.bells` | cause 1 | ability; .5; 1 | −.85, .6, .75 | 16 | .76 · .76 ± .17 | .72 · .73 ± .17 | .67 · .69 ± .18 | .45 |
| `herd.ropes` | cause 1, judgement .3 | ability; .1; 1.1 | −.7, 0, 1.15 | 8 | .57 · .56 ± .30 | .53 · .53 ± .30 | .42 · .47 ± .30 | .58 |

**Not measured, or marked.** A herd without an evening of one's own.

#### d.5.4 The Tortoise Market (`barter`) · Le Marché de la tortue

*Three traders on slow tortoises have what the traveller's camp needs, and none of them says what they like. The traveller lays three things side by side and sees in which order a trader would take them, then puts together a trade.*

**Add, second wave, build fourth.** Negotiation with an own stake, which the treaty does not have. Careful .64, bold .75, timid .49, no questions .44, own camp only .33, any offer .21; `know` .88 with questions, .50 without.

**Rounds.** 3 trades of about 2 min 20 s: 3 questions, 3 offers, no deal = 0. Minutes 10, 10, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** A bag of 5 things and a shelf of 5; the own camp's needs are shown (1 to 5 dots), the trader's likes are hidden (1 to 5). Kept: best own gain ≥ 6, and thinking of the own camp alone gets at most .55, .45, .35 of it (levels 1 to 3). Bands: 1, 1, 2 | 1, 2, 3 | 2, 3, 3.

**What one first visit settles** (certainty, band 2): negotiation .30, empathy .16, fairness .06, learning .05. `claims`: negotiation 1; fairness, empathy, learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `barter.gain` | **new** | Own side of the deal · Sa part de l’échange | Per trade: 4 · own gain / best own gain among trades the trader would accept, of 4. The trader accepts whatever gains them at least 1 |
| `barter.know` | **new** | What the other would rather have · Ce que l’autre préfère | Per trade, 3 pairs of things whose likes differ by 2 or more: 1 if the one the trader likes better is put on their side, of 3 |
| `barter.word` | **new** | Word kept · Parole tenue | 1 if the thing promised at the first trade is brought to the third, or called off before it, of 1 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `barter.gain` | negotiation 1 | ability; .2; 1.1 | .4, .6, .8 | 12 | .50 · .53 ± .27 | .47 · .52 ± .27 | .45 · .50 ± .26 | .55 |
| `barter.know` | empathy .8, negotiation .3 | ability; .5; 1.1 | .5 | 9 | .68 · .71 ± .20 | .68 · .71 ± .20 | .68 · .71 ± .20 | .35 |
| `barter.word` | fairness 1 | behaviour; .3; 1 | −.6 | 1 | .75 · .71 ± .45 | .75 · .71 ± .45 | .75 · .71 ± .45 | .14 |

**Not measured, or marked.** A trade without a question and without an offer.

#### d.5.5 The Night Shelter (`shelter`) · L’Abri pour la nuit

*Night falls, it is going to rain, and a choir, a clock with a long pendulum and a cactus need a roof. The traveller builds one from eight things that were never made for it, a door, a harp, a boat, a cartwheel, and then a second one in another way.*

**Add, second wave, build fifth.** The second place for `improvising` and `ideas`. Using things only as usual earns .18 to .27, by lot .15, the best of 4, 8, 16 ideas .40, .55, .67.

**Rounds.** 3 guests of about 2 min 45 s, two roofs each; no clock. Minutes 10, 11, 11 by band, with practice and ending. `memory: 'mind'`.

**Forms.** Every thing has a height as a support (0 to 3) and a width as a cover (0 to 5). A cover rests on two supports at most one step apart, or leans on one and covers one place less; the row has 12 places, the guest takes 6. Levels: 1 the choir (height 2, a leaning cover will do, using things as usual keeps at most 4 places dry), 2 the clock (the same, at most 3), 3 the cactus (nothing may lean). Bands: 1, 1, 2 | 1, 2, 3 | 2, 3, 3. Kept: 6 dry places possible, a second roof in another way with at least 3, by lot at most 3.5, 3, 3 dry: 1 deal in 13, 26, 15.

**What one first visit settles** (certainty, band 2): improvising .31, ideas .25, learning .04. `claims`: improvising 1, ideas 1; learning .5.

| Observable | Mark | Name | Hits |
| --- | --- | --- | --- |
| `shelter.dry` | **new** | A roof from what lies about · Un toit avec ce qui traîne | Per guest, first roof: 4 · max(0, (dry − d₀) / (6 − d₀)), of 4. d₀ = mean of 120 roofs built by lot (stored with the form) |
| `shelter.other` | **new** | A second roof, another way · Un second toit, autrement | Per guest, second roof: 2 if it uses none of the first covers, stands in the other way (on two supports instead of leaning, or the reverse) and keeps at least half of the best second roof dry; 1 if only the covers are new; else 0; of 2 |

| Observable | Loads `w` | Kind; guess; slope | Difficulty by level | Chances | Band 1 | Band 2 | Band 3 | Agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `shelter.dry` | improvising 1, ideas .3 | ability; .15; .8 | .2, .5, .8 | 12 | .52 · .54 ± .26 | .49 · .51 ± .25 | .46 · .49 ± .25 | .56 |
| `shelter.other` | ideas 1, improvising .4 | ability; .15; .8 | .6, .9, 1.2 | 6 | .46 · .49 ± .29 | .43 · .47 ± .28 | .40 · .44 ± .28 | .44 |

**Not measured, or marked.** A guest for whom nothing was built.

### d.6 Not built

**Dry wells** (`wells`): choosing where to dig is a bandit task. It goes with working memory, agrees with itself by .32 to .65, and adds nothing the cistern and the herd do not show. **Ideas for later**, in this order: guiding somebody by voice through a canyon they alone can see (a third place for `sharing`, the skill most jobs ask for), counting jars against a list, a day plan at the camp.

## (e) The measurement model

**Decision.** One Gaussian belief per person over everything that is hidden, updated one piece of evidence at a time and rebuilt from the record whenever it is needed. No score per place, no trained black box, no language model. The reasons: places and skills are crossed, so they have to be estimated together (`shavelson1993sampling`, `jackson2016confounded`); one visit is little, so what is assumed must stand in the open; sequential updating of a normal belief is old and well understood (`owen1975bayesian`); the same record gives the same result on every machine; and a model that foretells can be shown to be wrong. `src/science/measure.ts` holds most of it. What is missing is marked **new**.

### e.1 What is hidden

```
x = ( θ[25 skills], ease, knack[place], knack[place, set of rules], gain[place], form )

ease, knacks, gains, form ~ N(0, 1), independent
θ ~ N(0, C):   C[f][f] = 1,   C[f][g] = l[f] · l[g] · Φ[domain f][domain g],   Φ = 1 inside a domain
               l = .70;  .50 for pressure, flexibility, learning, fairness
               then the 12 pairs of `prior.facetOverrides`; the matrix must stay positive definite (smallest eigenvalue now .14)
```

| Φ | reasoning | planning | rigour | tenacity | cooperation | influence | adaptability | creativity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `reasoning` | 1 | .4 | .3 | .2 | .05 | .15 | .25 | .25 |
| `planning` |  | 1 | .35 | .2 | .1 | 0 | .05 | .05 |
| `rigour` |  |  | 1 | .3 | .1 | 0 | .05 | 0 |
| `tenacity` |  |  |  | 1 | .05 | .3 | .15 | .15 |
| `cooperation` |  |  |  |  | 1 | .35 | .1 | 0 |
| `influence` |  |  |  |  |  | 1 | .25 | .25 |
| `adaptability` |  |  |  |  |  |  | 1 | .15 |
| `creativity` |  |  |  |  |  |  |  | 1 |

Overrides: cause and systems .75; systems and resources .50; learning with cause .40, systems .40, judgement .35; sharing and briefing .40; precision and vigilance each with cause, systems, judgement .28.

**New:** the knack for a set of rules. Half of the knack variance belongs to the place and half to the set, so a second set at the same place tells more than the first one again, and less than another place.

### e.2 The chance of a hit

```
u  = Σ w[f] · θ[f]  +  .35 · ease  +  κ · (knack[place] + knack[place, set]) / √2  +  φ · form  +  x · (.40 + .58 · gain[place])
P(hit) = guess + (1 − guess) · 1 / (1 + exp( −slope · (u − difficulty[level]) ))

κ = .95 ability and knowledge, 1.25 behaviour, .30 control          φ = .85 ability, .75 knowledge, 1.15 behaviour, .30 control
control: no skill, ease weighs 1, no practice term                   x = familiarity from 0 to 1, section (f)
```

Before noise that gives the facet .36 of the variance of an ability and .25 of a behaviour. r10 expects .42 (.25 of a whole observed score, its pessimistic case .15), so the model starts on the careful side.

**New: loads that depend on the moment.** `w` is the load of the observable plus the loads of the moments the evidence carries:

- `first`: the first counted round under rules never met before, at every place in the matrix with a cell for `learning`: abilities get learning + .35.
- `after`: after a change, `oasis.underway` gets flexibility + .40.
- `clock`: on mornings that run on while the player chooses, `market.helper` gets pressure + .50. Such mornings exist only in quests that ask for `pressure`.

**New: the share of a chance.** With s = `share` (1 unless stated, .5 for `oasis.reach`), h hits of k count as s · h of s · k.

```ts
interface Observable { …; share?: number; moments?: Partial<Record<Moment, Partial<Record<FacetId, number>>>> }
type Moment = 'first' | 'after' | 'clock'
interface Evidence { …; moments?: readonly Moment[] }
interface Visit { …; family: number }
```

### e.3 Taking in a piece of evidence

```
a = direction of u in x (the weights above),  b0 = its known part, .40 · x
m = a·μ + b0,   v = aᵀ Σ a
L(u) = P(u)^(s·h) · (1 − P(u))^(s·(k − h))
m', v' = mean and variance of N(u; m, v) · L(u): sums on 193 points over m ± 6√v, then again over m' ± 6√v'
K = Σ a / v
μ ← μ + K · (m' − m)
Σ ← Σ − K Kᵀ · (v − v')
```

Order: visits by day, inside a visit the order of the record. A new visit renews `form` (mean 0, variance 1, no covariance). Between days the variance of each skill grows by .12 a year, never above 1. Only evidence with `use: 'scored'` and k > 0 enters. Before a visit is taken in, the model writes down what it expects, for this person and for a stranger: that is the test of e.8.

A deterministic build: no `Math.exp`, `log` or `pow` of the platform in code that decides hits; in `science/` results are rounded to .001 before they are compared or stored.

### e.4 What is read out

```
estimate  = μ[θf]            certainty c = 1 − Σ[θf][θf]          80% range = μ ± 1.2816 · √Σ[θf][θf]
```

`reliability` and `precision` are ids of skills; no statistic may be called that. How often two people taken by chance are put in the right order: ½ + asin(√c) / π, which is .70 at c = .34 and .75 at c = .50. That sentence belongs in the Observatory, next to the smaller numbers it replaces.

**On a card** there is no estimate. Per place and observable: hits of chances with the Wilson interval (z = 1.96), in words: "Found 14 of 18 faults. The same person would usually find between 10 and 16." and once per card: "Another place or another day can differ more."

```
centre = (p + z²/2n) / (1 + z²/n)        half = z · √( p(1 − p)/n + z²/4n² ) / (1 + z²/n)
```

Nothing is added up over places on a card, and 'not measured' stands with its reason and without a number.

### e.5 States and gates

| State | When | What is shown |
| --- | --- | --- |
| `not-measured` | no chance counted, or the part was void | the reason, neutral |
| `facts` | `report` is *facts* or *player*, always | counts, place by place |
| `too-early` | fewer than 3 sets of tasks (place and set of rules), fewer than 2 places, or .8 · c < .50 | counts, and what is still missing |
| `range` | at least 3 sets from 2 places, each place with 100 first visits behind it, .8 · c ≥ .50 | an 80% range on the player's own sheet, no point |
| `range and point` | .8 · c ≥ .70, loads fitted on 300 people, at least 2 days | range and point, player's sheet |

**The factor of .8** (`CAUTION`) stands in every gate and every sentence about certainty until stage 2, then it becomes 1. The reason is the stress test: over all places once the model claims .42 on average and is right about it if the world is as assumed (100% of it is real). If the knacks and forms are as large as r10's pessimistic case, 87% of it is real; if they are larger still, 80%; if the skills had nothing to do with one another, 76%. The 80% ranges then still hold .76 of the time on average, for the worst skill .65.

A recruiter never sees any of these states but `not-measured`. No state sorts, filters or colours anything.

### e.6 Which places a quest gets

```
for every set P of 1 to 3 open places (restricted ones only with their job task):
  minutes(P) = Σ minutes[band] + STORY[|P|]                STORY = [0, 7.5, 9.5, 12]      ≤ 35 for one skill, ≤ 45 for two or three
  c[f] = expected certainty of skill f after P             the belief is run on what it foretells itself, one half above and one half below
keep the best by, in this order:
  1. asked skills with a place     2. places of the main skill, 2 at most     3. Σ weight · c[f], main skill 2, others 1     4. fewer minutes
```

What such quests can tell, over the best quests for 68 job profiles (10th, 50th, 90th percentile of the certainty of a skill; simulation):

| Places open | Skills asked | At most | Main skill | Other skills | Seen in two places | Minutes, median |
| --- | --- | --- | --- | --- | --- | --- |
| first wave | 1 | 2 places, 35 min | .11 · .30 · .37 | – | 79% | 31 |
| first wave | 2 | 2 places, 35 min | .11 · .27 · .35 | .14 · .24 · .38 | 21% | 31.5 |
| first wave | 2 | 3 places, 45 min | .11 · .34 · .38 | .15 · .29 · .39 | 54% | 44.5 |
| first wave | 3 | 3 places, 45 min | .11 · .32 · .38 | .15 · .23 · .38 | 33% | 45 |
| both waves | 1 | 2 places, 35 min | .11 · .32 · .43 | – | 100% | 30.5 |
| both waves | 2 | 2 places, 35 min | .11 · .31 · .37 | .13 · .24 · .38 | 32% | 31.5 |
| both waves | 2 | 3 places, 45 min | .12 · .34 · .43 | .19 · .31 · .43 | 72% | 44 |
| both waves | 3 | 3 places, 45 min | .12 · .33 · .40 | .12 · .24 · .39 | 45% | 44 |

Read it soberly: after 44 minutes the median skill asked for has a certainty of about a third, and two applicants are put in the right order on it seven times in ten, where a coin gets five. That is worth a better first question in an interview. It is not worth a refusal.

### e.7 From assumed to known numbers

| Stage | People | What is fitted | How |
| --- | --- | --- | --- |
| 0 | none | nothing; `source: 'assumed'` | section (d) |
| 1 | 100 first visits to a place | guess, slope, difficulty by level; `share` | MAP with normal priors round the start (SD .7 for a difficulty, .3 for log slope). For pairs of observables in one place, the correlation left after skill, ease, knack and form; above .2 the second gets `share` .5. For chances inside one round, share = 1 / (1 + (k − 1)ρ) |
| 2 | 300 people with 3 places per skill | loads, sizes of knack, form and ease | marginal likelihood, offline; each load = (n · fitted + 30 · assumed) / (n + 30). Then `CAUTION` = 1 |
| 3 | 500 and more | correlations between skills, practice gain and its spread | the same with 75 in place of 30; gains from first visits and a random 20% asked back, never before and after |
| 4 | 300 to 600 players with six places | order of the compass | 2,520 circles, keep ours if in the best 5% |

A refit runs offline from exported records, is published with its number of people, and is a new edition. Nobody's stored card changes; the player's sheet is rebuilt and says why.

### e.8 How the model proves itself wrong

Four gates, all needed before any text says that the platform "understands" somebody (`checks/gates.ts`):

1. 80% ranges hold the later result in .75 to .85 of cases, at places never visited before.
2. Of the difference foretold between two people, .8 to 1.2 appears.
3. It foretells better than ease with the controls alone, on 88 people with 14 places or more.
4. The same again in the next quarter, with people who came later.

Running all the time: a weekly CUSUM of hits against expectation for each template (alarm above 5); two skills with a latent correlation whose upper 95% limit reaches .85 are merged; an observable whose difficulty differs by more than .20 SD between two groups of equal skill is taken out and looked at (at least 200 people in each group; below that the page says "not enough data yet"). A place outside Reasoning that goes with the cistern by more than .50, corrected for noise, is treated as a reasoning place and says so.

**Rungs.** E0 written down; E1 simulated: the place's own result comes back at r ≥ .75; E2 understood: 15 to 30 people, 80% can say what the goal is; E3 agrees with itself: 200 people, 100 to 200 of them twice, with another form after 2 to 6 weeks; the two visits agree by .50 or more before the place enters any composite; E4 means what it says: 250 to 400 people with other tests of the same skill; E5 goes with results at work: 200 people or more, r ≥ .20 with an interval above 0, more than what is known without it, no bias found where bias could have been found; E6 watched. Any change to rules, scoring, language or points is a new edition and falls back to E2.

## (f) Practice

**Decision.** Coming back makes people better at a place, mostly not at the skill. So every play of every place goes into one ledger, whoever asked for it, and the model takes the usual gain off. What protects the measure, strongest first: other places with other **rules** for the same skill; a practice that never counts; taking off the gain; counting every visit and never the best. Other pictures on the same rules protect nothing, and waiting hardly does.

Where the numbers come from (*study*): in retests of ability the gain from the first to the second test is about .33 SD over all forms, .23 with other forms, .37 with the same one, and it flattens after the third (`scharfen2018retest`, `hausknecht2007retesting`). Keeping the best of several scores inflates by .80 to 1.18 SD. In a simulation four places once and one place four times cost the same time: they go with the skill at .85 and .67, and an unfair lead is .18 and .56 (r09). Our own gains are unknown.

### f.1 Familiarity

For each place and set of rules, before a visit on day d:

```
fast ← fast · exp(−days / τ)                          since the last play
Δ = (1 − slow − fast) · (1 − exp(−.80 · dose))        dose = share of a visit that was played
slow ← slow + keep · Δ,   fast ← fast + (1 − keep) · Δ
own = slow + fast · exp(−days since / τ)
x = own + (1 − own) · max( .50 · own of the other set here,  .15 · own of any other place with this skill )
```

| Parameter | Value | Mark |
| --- | --- | --- |
| Gain once a place holds no surprise | .40 SD | study, other tests |
| Spread of that gain between people and places | .58, once fitted .50 (people), .30 (places) | study |
| Pace | 1 − exp(−.80) = .55 of what is left, a visit | study |
| Fading, places of the mind | τ 2,980 days, keep 0 | study |
| Fading, places of the hand (`memory: 'hand'`: The Rose, watch, storm, spans) | τ 3 days, keep .65 | study |
| Help from the other set of rules at the place | .50 | judgement |
| Help from another place with the same skill | .15 | study |
| Rest between two counted visits | 28 days | judgement |
| Counted visits a year and place | 4 | judgement |
| A result is good for | 365 days | judgement |

### f.2 A visit

1. Practice, at most three goes, shows what to do; nothing of it is recorded. If it does not get across, the place says nothing about the person.
2. The counted rounds, all from one set of rules, the form drawn by the server's seed, used once for this person, stored with the version of the generator. A third of the rounds in applications are of kinds free play never shows (marked `kept`).
3. In a repeated quest a third of the rounds or more come from a set or place the person has not met.
4. Nothing says right or wrong between counted rounds. The world shows what happened, the place says at the end what it looked at, counts come after the last place of the quest.
5. A round answered faster than max(1 s, a tenth of the usual time) is flagged `too-fast`. A flag widens nothing by itself and accuses nobody.

### f.3 May this visit count?

| Case | What happens |
| --- | --- |
| A counted result under 12 months old, same band and edition | Used again if the player agrees; no replay |
| Under 28 days, or the fifth in a year | Play freely, not counted |
| Practice missing or not passed | Practice first |
| Our fault: crash, frame rate, wrong text | Void, a free new visit |
| Left early or rushed | Counts for the rounds that were played |
| Place on watch (f.4) | Counts, and a sister place is added |
| Place withdrawn | Does not count, a sister place is offered |

Inside one application a place counts once. All counted visits enter the sheet. "You know this place. We take it into account." is the only sentence about it, and only the player reads it.

### f.4 Watching for leaks and drift

- **A person.** D = result at a known place minus result foretold from others. D ≥ .5 and D / its standard error > 2.33: one more place with other rules is offered. Never a word like cheating, never a mark on a card.
- **A set of rules.** Leak = (returning players now − before) − (new players now − before). Watch at .25 with z > 2.33; withdraw at .50, or after two months on watch. With 500 first and 140 returning visits the smallest leak that can be seen is .31.
- **A template.** Weekly C ← max(0, C + s − .5), s = Σ(hit − expected) / √Σ p(1 − p). Alarm above 5, template rests.
- **Change that is real.** Told only if |y₂ − y₁ − .40 (x₂ − x₁)| > 1.96 · √(SE₁² + SE₂² + 2 · .20² + .58² (x₂ − x₁)²).
- **Supply.** 60 templates a set of rules (40 open, 20 sealed); at least one new set of rules every six months for every skill that is reported.

### f.5 Before a set of rules may be used in an application for real

300 first visits; two visits agree by .50 or more; correlation with the sister set ≥ .20; flagged rounds under 5%; gain known within ± .20 SD; gaps between groups in the *gain* under .20 SD. No place meets this today, which is one more reason why cards only prepare questions.

No camera, microphone, typing or mouse pattern, device fingerprint or location, whatever anybody hopes to catch with it.

## (g) What the product must do: law and ethics

Our reading of the law, not legal advice; r11 names the articles and what a lawyer has to answer. In short: a game may be used for hiring in France if it is announced, relevant and confidential (Labour Code L1221-6, L1221-8, L1221-9). Placing and rating applicants with AI is high-risk under the EU AI Act (Annex III, 4(a)); those duties start on **2 December 2027**. The GDPR, French labour law, the prohibited practices (Art. 5) and the duty to disclose AI (Art. 50) apply already. A score somebody relies on heavily is itself the decision (`cjeu2023schufa`). A data protection impact assessment is needed before the first real applicant. Consent is no basis for an application, because it is not free; it is one for the talent pool and for research.

Each line is a gate for release. Ids are those of r11.

| Id | The product must | Test |
| --- | --- | --- |
| **Before playing** | | |
| N1 | Keep exploring and applying apart. Applying starts only with "Start my application" on its own screen | No game event leaves the device before `application_started` |
| N2, N3, N9 | Show a notice outside the story before the first counted action, readable by a screen reader and reopenable: employer, job, each skill with its job task, what is recorded and what is not, minutes, whether time counts, who sees it, who decides, how long it is kept, rights, adjustments, the other route, AI in use, strength of the evidence; a second layer with identities, legal basis, recipients, transfers | Checklist over the generated notice in EN and FR; 4 of 5 players can say what is looked at |
| N4 | Put a sign at every place that counts: "Scored here: … Not scored: …" | A place without a sign cannot be published |
| N5 | Never count the practice | Record holds nothing before the sill |
| N6 | Store which notice was shown, when, in which language | A receipt for every application |
| N7 | Never ask "I consent" in order to apply | Text check |
| N8 | Give the job in plain text: employer, title, place, pay or range, contract, date, in French where required; never ask for a past salary | Publication blocked if a field is empty |
| **What is recorded** | | |
| D1 | Accept only observables on the closed list | Unknown event is refused by the schema |
| D2 | Never store or send raw input: mouse path, key timing, camera, voice, face, gaze | No such field; code scan |
| D3 | Have no variable for emotion, stress, personality, honesty, health or potential | Word scan in CI, EN and FR (list in r11, section 16) |
| D4 | Have no covert scene: what counts is announced, what is not announced is not logged | Review of each place |
| D5 | Never score spelling, accent or style | Review; no free text is scored |
| D6 | Keep research apart: own consent, own store, pseudonyms, refusal changes nothing | Same quest runs with research off |
| D7 | Be for people of 18 and over at launch | Declared age, no document |
| **What a recruiter sees** | | |
| V1 | One card a skill: what the person did, of how many chances, range, rung of evidence, what it does not tell, one question for the interview | Card schema |
| V2 | Never a total, match, percentage of fit, rank, star, traffic light, sorting or filtering by result, comparison side by side | No control and no query orders people by a result |
| V3 | Show everybody who applied, in an order drawn anew for each recruiter | Shown = applied |
| V4 | Leave "not measured" empty, with its reason | No zero, no low word |
| V5 | Never show the avatar, cosmetics, time, gaming experience, device, adjustments, route, age, sex, replay, skills nobody asked for, other applications, earlier plays | The answer of the interface has none of these fields |
| V6, V7 | Use a result for one application; ask the player anew for any other. The player's sheet is private by default | No query across employers |
| V8 | Put the notice and the limits on every export | Export test |
| **Making a quest** | | |
| Q1 | Match words to a fixed list written by people, show the words that matched, let a person tick each skill | No skill without a click |
| Q2 | Ask for the job task behind each skill, and show it to applicants | Empty field blocks publication |
| Q3 | Allow three skills, three places, 45 minutes | Hard limit |
| Q4 | Refuse and explain words like age, origin, "native speaker", "stress-resistant" | List in EN and FR |
| Q5 | Ask in France whether the works council was informed and, where needed, consulted | Blocks the first publication |
| Q6 | Open watch and storm only with a written task of monitoring or of urgent things at once | Extra field, checked by us |
| Q7 | Never let play produce anything of use to the employer | Review |
| **People decide** | | |
| H1, H2 | Have a named, trained person decide, who writes the criteria before opening a card | No access without both; time stamps |
| H3, H4 | Ask for a reason in their own words, one person at a time | No template, no bulk refusal |
| H5 | Let them set a result aside, or a place for the whole job | Both work and are logged |
| H6 | Warn when decisions look automatic: under 30 s, or always along the cards | Employer's page |
| H7 | Cards are visible while the person plays, by decision of the founder, against the advice of row 17. Interview ratings may therefore lean towards the cards, so an agreement between the two is no evidence for the places | Text, and a limit on what the Observatory may conclude |
| **What applicants get** | | |
| C1 | The same cards, no later than the recruiter | Same content |
| C2 | For each card, what would have changed it: "With 3 more faults found this would read …" | Computed by rule |
| C3 | After a refusal the main reasons, written by the person who decided | "The game decided" cannot be written |
| C4, C6 | A button to contest that reaches somebody else; a free new visit, the other route, or removal of the result | Reviewer differs; each works to the end |
| C5 | The date by which silence means refusal, and the date until which a review is possible | Both shown |
| C7 | Reading, copying, correcting, deleting, objecting, in the app | One month (EU), 30 days (Switzerland) |
| L1 to L4 | A log that can only grow (notice, form and version, events, cards opened and by whom, decisions, contests), readable by the applicant, apart from game events | Any card can be rebuilt from versions |
| **Everybody can take part** | | |
| A1, A10 | An equal route without the game, with the same skills, dates and cards, chosen without a reason, unknown to the recruiter; every job in a plain list two clicks away | The recruiter's data do not differ |
| A2 | Never score reaction time, aim, camera, walking, typing | Review; the Rose is a control and reaches no card |
| A3 | Have clocks only where the job has them, with 1.5×, 2× and none | Each place with each setting |
| A4 to A6 | Keyboard, mouse, gamepad, one hand, remapping, hold or toggle, auto-walk; captions, text size, contrast, never colour alone, less motion, a picture for every sound; settings, never questions about health | Accessibility test; disabled players before launch |
| A7, A8 | Say "not measured this way" when an adjustment changes the task, "void" when the machine was too slow | Never low |
| **Fairness** | | |
| B1 to B4 | Watch each place over all employers: gaps in SD with an interval, and selection ratios after the human decision; below 200 a group "not enough data yet"; an inquiry at a ratio under .80 or a gap over .35 | Page in the Observatory, bad news included |
| B5 to B7 | Collect groups (gaming hours, age band, sex, language, device, adjustments, first or repeat) by an optional survey after the decision, in a store of its own, shown only as totals of 10 or more | No link to a card |
| B9 | Take a place with a confirmed gap and no proven job link out of hiring | It stays as free play |
| **World and money** | | |
| W1 to W3 | Show everybody the same map; filters only the player sets; green is a published count of real open jobs that nobody can buy | No recommendation from the sheet |
| E1 to E4 | Keep applying free; no shop at launch, no streaks, countdowns or lots; cosmetics for taking part, never for a result; the same number of counted visits for all | Review |
| **Machines** | | |
| M1 to M4 | Mark any character run by a language model; script every scored dialogue; let no language model score, rank, choose or phrase anything about a person; keep a signed inventory of parts, AI or not and why | Inventory in the repository |
| **Proof** | | |
| P1 to P3 | Test first with volunteers who are not applying; then a sealed pilot, results locked until hiring is over; influence on a selection only at composite reliability ≥ .80, with a proven link to the job and a bias check | Rung E5 in `src/data/evidence.json`, signed |

**How long things are kept.** Free exploration: on the device only. Scored events: until the decision, and three months at most. Cards and the record of the decision: archive of five years at most [a lawyer decides]. Logs: at least six months. Talent pool: two years. Account: 24 months without a login. Research key: destroyed within 24 months.

**The sentence on every card and export.** "Exploratory. Shows what this person did in a game on one day. Not validated against work. Use it to prepare interview questions, not to rank or reject." / « Exploratoire. Montre ce que cette personne a fait dans un jeu, un jour donné. Non validé par rapport au travail. À utiliser pour préparer l’entretien, pas pour classer ni écarter. »

## (h) What is not proven yet, and how to say it

Every line belongs on the public science page from the first day, in both languages, and in short on the card it concerns. No line may be softened by marketing. A line goes when the rung named beside it is reached, for that place and edition only.

| No. | What nobody knows yet | What there is instead | What would settle it | In the product |
| --- | --- | --- | --- | --- |
| 1 | Whether any of this goes with how somebody works | Studies on other tests. Across studies game results go with ability tests at .30 (`bipp2024meta`), so nine tenths of the differences are something else. With rated work one study found .08, not distinguishable from nothing (`ohlms2025criterion`), another .29 with 49 people (`landers2022gca`) | E5 | "Nobody has yet shown that this game says how somebody will work." / « Personne n’a encore montré que ce jeu dit comment quelqu’un travaillera. » |
| 2 | Whether people understand the places at all | Briefs and simulated habits | E2, 15 to 30 people a place | "New place. We are still learning whether it is clear." / « Nouveau lieu. Nous vérifions encore s’il est clair. » |
| 3 | How well a place agrees with itself | A model with assumed spreads: two visits to a place agree by about .2 to .6 on one of its main counts, by .1 to .5 on a small event | E3 | "One day in one place. Another day can look different." / « Un jour, un lieu. Un autre jour peut donner autre chose. » |
| 4 | Whether the 25 skills are 25 | Names from research on work. Causes and systems, support and empathy, much of planning may turn out to be one thing each, and several places may show reasoning again (the herald did in its own simulation, .83) | Stage 2 and 3, E4 | "The names describe what we look at, not separate parts of a person." / « Ces noms disent ce que nous regardons, pas des parties séparées d’une personne. » |
| 5 | The numbers in (c) and (d) | Starting values set by hand from published success rates, run through a model | Stage 1 and 2 | Shown in the Observatory as "assumed", in another ink than "measured" |
| 6 | Whether two languages, the plain page, a clock switched off, a gamepad or a phone give the same result | The same rules and forms, and no data | 429 people a setting to show a difference below .2 SD | "Not compared yet." / « Pas encore comparé. » |
| 7 | Whether the game is fair to people who never play, to older people, to either sex, to disabled people | Differences in published games, and an ease term that takes off part of them | 200 people a group for a first look; never "no bias found" | "Not enough data yet to say who this game puts at a disadvantage." / « Pas encore assez de données pour dire qui ce jeu désavantage. » |
| 8 | How much practice helps here | Retests of classic ability tests, and one arcade game for the hand | 500 first and 140 returning visits a place | "You know this place. We take it into account, with a number from other tests." / « Vous connaissez ce lieu. Nous en tenons compte, avec un chiffre venu d’autres tests. » |
| 9 | Perseverance, taking the harder way, initiative, keeping one's word, working under pressure, changing course, watchfulness, new ideas | Moments that can be counted. Even after two rounds of all 18 places they stay under the gate, although three of them (initiative, taking the harder way, perseverance) are asked for in a third or more of all job profiles | Perhaps never by games alone | "We tell what happened. We do not tell how persevering somebody is." / « Nous racontons ce qui s’est passé. Nous ne disons pas à quel point quelqu’un est persévérant. » |
| 10 | Leading and helping people | People who are drawn. In one laboratory leading artificial teams went with leading human ones at .81 (`weidmann2025leadership`); people treat machines less kindly than people (`karpus2021exploit`) | A study with human groups | "These companions are scripted." / « Ces compagnons suivent un script. » |
| 11 | The world map | Green stands for the number of open jobs, places on the compass for a convention | Nothing to prove; it is a picture | "The map shows jobs, not talent." / « La carte montre des emplois, pas des talents. » |
| 12 | Whether cards make interviews better, or only make people surer of themselves | Structured interviews are among the best predictors there are (.42, `sackett2023design`); for our cards nothing | A comparison of interviews with and without cards | "Use it to prepare questions." / « À utiliser pour préparer des questions. » |
| 13 | Whether our table from job words to skills is right | 68 job profiles and 2,336 patterns put together with an AI tool, checked by nobody outside | A named person signs it; 20 recruiters and 200 lines a language, two labellers | "Suggested by a word list. You decide." / « Proposé par une liste de mots. C’est vous qui décidez. » |
| 14 | The second wave | Rules and rough simulations; no brief, no code | Briefs, then the same ladder | Not shown until it exists |
| 15 | Whether results from a player's own device are theirs | Trust. Without a server and without watching people, which we do not want, this cannot be checked | Nothing we would build | "Played on the candidate's own device, not verified." / « Joué sur l’appareil du candidat, sans vérification. » |
| 16 | Whether our reading of the law is right | r11, written without a lawyer | A lawyer in France and one in Switzerland, before the first real applicant | – |

**Four sentences we never write:** that the game predicts performance; that it is free of bias; that it cannot be cheated; that it understands somebody. For the last one the four gates of e.8 are the price.

## Appendix

### z.0 Decided while it was built

What stands above is the state of the research on 31 December 2026, 09:11 UTC, and is left as it was written. Where the platform differs, this list says so and why. The sheets in `docs/places/` win over sections (c) and (d) for the rules of their place.

| Where | Decided | Why |
| --- | --- | --- |
| e.6, step 4 | A further place has to earn its minutes: ten more minutes must bring a tenth of weighed certainty (`MINUTE` in `src/quests/assemble.ts`). Minutes of places that open quests use already count half. | Taking the fewest minutes only when everything else is equal makes every quest as long as allowed. Over the 68 job profiles the price saves every fifth third place and costs a hundredth of certainty. People give this time for nothing. |
| c.3 | "Seen in one place only." stands on every card with one place, whatever the skill, not only for `SEEN_ONCE`. The list itself lives in `tests/coverage.test.ts`. | It is true of the person, not of our list. |
| e.5 | `CAUTION` ends where 300 people stand behind every number a skill was read with, skill by skill. Skills without a band have the state `facts`. | That is what stage 2 means, and it needs no switch that somebody could forget. |
| d.2.1 | `cistern.harder` is left out. The agreed step is a beam across each gate. | The garden is long enough, and the last piece would have come after the finale. |
| d.2.3 | The watch tells of two hundred sleeping pack animals and a beast with a lantern. Goats, jackals and the gate rope are gone; ids, loads and numbers stay. | One spot with one lever is a console, and signs of a few pixels measure screens. |
| d.2.5 | The carpet has ten cups of tea a ford, no bell and no `treaty.know`; loads, levels and minutes are those of its sheet. | A cup set down is the question, the thing somebody stays with is the answer. Laying cushions to say what one has understood was a form to fill in. |
| d.4 | The canyon has no flare. | One shot says nothing about one person, and nobody has to be fetched from there. |

### z.1 What has to change in the platform, in this order

State of the code: 09:11 UTC, read only. Nothing in the platform was changed by this work.

| No. | Where | What |
| --- | --- | --- |
| 1 | `src/science/evidence.ts`, `schema.ts` | `share` and `moments` on `Observable`, `moments` on `Evidence`, `family` on `Visit` (e.2). `TALLY_IDS`, `Tally` and `tallies` go, also in `src/stations/common.ts`, `src/stations/cistern/rules.ts`, `tests/stations.test.ts`, `tests/dossier.test.ts` |
| 2 | `src/science/measure.ts` | A second knack for each set of rules, half of the variance each; loads by moment; `share` in the likelihood |
| 3 | `src/journey/sheet.ts` | `CAUTION = .8` in front of both gates until stage 2; the counts of `fairness` only here |
| 4 | `src/quests/assemble.ts` | `TIME.tries` 2 becomes 0 (the minutes of the briefs contain the practice). At most three places; 35 minutes for one skill, 45 for two or three; the order of e.6 |
| 5 | `src/hiring/brief.ts`, `talk.ts`, `guards.ts` | `AT_MOST`, `NEEDS_AT_MOST` and `MOST_NEEDS` 4 become 3, with the sentence `needsMany` |
| 6 | `src/data/skills.json` | The new definition of `cause` (b); `version` up |
| 7 | `src/stations/cistern/rules.ts` (`tell`), `src/hiring/cards.ts` | The fact about `cistern.isolate` goes: nothing with `use: 'logged'` stands on a card, and `tests/cards.test.ts` checks it for every place. "Seen in one place only." for `SEEN_ONCE` |
| 8 | Briefs and code of the places | Changed loads: `caravan.call` (prioritising 1, resources .3), `oasis.underway` (after a change flexibility + .4), `oasis.reach` (`share` .5), `spans.fix` (scored, learning .6, cause .4), `tales.share` (logged). New: `cistern.agreed`, `caravan.agreed`, `caravan.need`, `oasis.need`, `crossing.fix`, and `harder` at cistern, caravan and aqueduct |
| 9 | Briefs | The sentences about tallies in watch, crossing, baseline, canyon, tales, oasis, caravan and heliograph fall away or become the small events of d.0 |
| 10 | New | `road.gap`: a visit with `station: 'crossing'` and `short: true`, so that it shares the knack and the practice of the crossing. `road.look`: a line in the player's own journal, never in a record that leaves the device |
| 11 | `tests/` | `coverage.test.ts` (c.3); for every place the tests of d (500 forms a band: best play earns every chance, luck earns the guess); the banned words of (g) on every text a person can see |
| 12 | Outdated by the newer briefs | `src/journey/keepsakes.ts` (doors, fires, valves), `reasons.herald` in `src/data/frames.json` (five people and two others), `src/ui/globe/draw/places.ts`, `tests/fixtures/places.ts` with `tests/quests.test.ts` and `tests/sheet.test.ts` (old `claims`, minutes, chances) |
| 13 | Requirements | Everything in (g): each line is a gate for release. The first prototype already needs the notice, the signs, the closed list of observables, cards without totals, and the route without the game |
| 14 | Ids of sources | Old names (z.5) still stand in the platform: `crede2017` in `docs/places/spans.md`; `gerwig2021divergent` in `src/data/crosswalk.json`; `hedge2018reliability` in `docs/places/watch.md`; `langbliese2009` in `docs/places/caravan.md`; `stasielowicz2020` in `docs/places/caravan.md`. If `references.json` moves there, a test should check that every id cited in code and briefs is in it |
| 15 | Second wave | Briefs, then code, in the order lamps, market, herd, barter, shelter; then their ids in `STATION_IDS` |

### z.2 Names and sentences for every observable

`name`, `counts` and `sources` of the type `Observable`, English and French. Rows marked with a dot are already in code or in a brief and stay as they are. Where the last column says *brief*, the sources are those at the end of the brief.

| Observable | `name` | `counts` | `sources` |
| --- | --- | --- | --- |
| `cistern.pipes` • | Hidden pipes mapped · Conduites cachées retrouvées | Leads ropes where pipes run under the sand and leaves out those that do not exist. / Tend des cordes là où des conduites passent sous le sable et laisse de côté celles qui n’existent pas. | code |
| `cistern.drift` • | What the water does by itself · Ce que l’eau fait toute seule | Notices a pool that seeps away, wells up or runs into another, which no gate explains. / Remarque un bassin qui s’infiltre, qui jaillit ou qui coule dans un autre, ce qu’aucune vanne n’explique. | code |
| `cistern.steer` • | Water brought to the turtles · Eau amenée aux tortues | Brings every pool to the step where its turtles wait, in a few strokes, with the pipes laid bare. / Amène chaque bassin à la marche où attendent ses tortues, en quelques coups de pompe, conduites à découvert. | code |
| `caravan.next` | Next stop well chosen · Prochaine étape bien choisie | Goes next to a stop from which as many people as possible can still be reached with the water left. / Va ensuite là d’où l’on peut encore atteindre le plus de monde avec l’eau qui reste. | brief |
| `caravan.turn` | A new way after a change · Un autre chemin après un changement | Finds a right next stop again when a path has closed or a well has filled. / Retrouve une bonne étape quand un chemin s’est fermé ou qu’un puits s’est rempli. | brief |
| `caravan.call` | Whom to serve, whom to leave · Qui servir, qui laisser | Serves the groups that are worth the detour and leaves the others for tomorrow. / Sert les groupes qui valent le détour et laisse les autres pour demain. | brief |
| `watch.steady` • | Steady watch · Veille régulière | Sends the rare animal aside and lets the others pass, for minutes on end. / Écarte la bête rare et laisse passer les autres, plusieurs minutes de suite. | brief |
| `watch.close` • | Telling look-alikes apart · Distinguer les sosies | Sends aside only what shows both signs together. / N’écarte que ce qui porte les deux signes à la fois. | brief |
| `watch.turn` • | Taking up the new rule · Passer à la nouvelle règle | Sends aside what the new rule names, and no longer what the old one did. / Écarte ce que dit la nouvelle règle, et plus ce que disait l’ancienne. | brief |
| `aqueduct.joints` | Wrong shoes found · Mauvais souliers trouvés | Lays clay under the stones whose shoe does not fit, and under no other. / Pose l’argile sous les pierres dont le soulier ne va pas, et sous aucune autre. | brief |
| `treaty.share` | An agreement good for both · Un accord bon pour les deux | Reaches much of what both sides could have together. / Obtient une bonne part de ce que les deux camps peuvent avoir ensemble. | brief |
| `treaty.know` | What matters most to each · Ce qui compte le plus pour chacun | Knows before the first proposal what each elder holds dearest. / Sait, avant la première proposition, à quoi chaque ancien tient le plus. | brief |
| `treaty.ask` | Both sides heard · Les deux camps entendus | Has the side that was heard less show what matters to it as well, before proposing anything. / Fait aussi montrer au camp le moins entendu ce qui compte pour lui, avant de proposer. | brief |
| `treaty.weigh` | A proposal that fits what is known · Une proposition conforme à ce que l’on sait | Proposes what is best for both, given what they have shown so far. / Propose ce qu’il y a de mieux pour les deux, d’après ce qu’ils ont montré jusque-là. | brief |
| `storm.before` | Most urgent first, in still air · Le plus urgent d’abord, sans vent | Takes the hat next whose waiting would cost most. / Prend ensuite le chapeau dont l’attente coûterait le plus. | brief |
| `storm.wind` | Most urgent first, in the gusts · Le plus urgent d’abord, sous les rafales | Does the same with a gust every five seconds. / Fait de même avec une rafale toutes les cinq secondes. | brief |
| `heliograph.draw` | The right bed beyond doubt · Le bon lit, sans plus de doute | Gets enough out of three lookouts to know the right bed. / Apprend assez de trois guetteurs pour savoir quel est le bon lit. | brief |
| `heliograph.mend` | Misunderstandings cleared up · Malentendus levés | Asks again where an answer was unsure, contradicted or misheard. / Redemande quand une réponse était incertaine, contredite ou mal entendue. | brief |
| `heliograph.tell` | Says what others need to know · Dit ce que les autres doivent savoir | Shows a lookout who wants to sleep before asking for an answer. / Montre au guetteur qui veut dormir avant de lui demander une réponse. | brief |
| `heliograph.hand` | Handed up where it is lacking · Tendu là où ça manque | Hands a thing to whoever lacks it and leaves it where there is one already. / Tend la chose à qui n’en a pas et la laisse là où il y en a déjà une. | brief |
| `heliograph.weigh` | Herd spread by what is known · Troupeau réparti selon ce que l’on sait | Spreads the animals over the beds by how sure one can be. / Répartit les bêtes entre les lits selon ce dont on peut être sûr. | brief |
| `mast.plan` | Everybody at the right rope · Chacun à la bonne corde | Places four people so that the whole crew brings in as much as it can. / Place quatre personnes pour que toute l’équipe ramène le plus possible. | brief |
| `mast.need` | A hand where most is lost · Un coup de main là où ça glisse le plus | Helps at the rope that has lost most, whoever may be waving. / Aide à la corde qui a le plus glissé, quel que soit celui qui fait signe. | brief |
| `mast.watch` | Keeps an eye on all ropes · Garde un œil sur toutes les cordes | Changes to another rope when it has slipped farther, and stays when it has not. / Change de corde quand une autre a glissé davantage, et reste quand ce n’est pas le cas. | brief |
| `mast.spare` | Help from where it can be spared · Du renfort pris là où l’on peut s’en passer | Sends the one to help whose own rope holds without them. / Envoie en renfort la personne dont la corde tient sans elle. | brief |
| `oasis.underway` | Counting what is already growing · Compter ce qui pousse déjà | Plants for four moons ahead and minds what is on its way. / Plante pour dans quatre lunes en tenant compte de ce qui arrive déjà. | brief |
| `oasis.reach` | A store within reach · Une réserve à portée | Keeps the plait long enough for people and too short for goats. / Garde la tresse assez longue pour les gens et trop courte pour les chèvres. | brief |
| `herald.matters` | What this family needs, no more · Ce qu’il faut à cette famille, sans plus | Leaves something exactly where this family will need it. / Laisse quelque chose là où cette famille en aura besoin, et seulement là. | brief |
| `herald.source` | Asks whoever was there · Demande à qui y était | Has the place shown by the one it happened to, not by the one who tells it. / Fait montrer l’endroit par la personne à qui c’est arrivé, pas par celle qui le raconte. | brief |
| `herald.exact` | At the spot that was shown · À l’endroit montré | Lays the thing exactly where it was shown. / Pose la chose exactement là où on l’a montré. | brief |
| `crossing.apart` | Another way each time · Une autre façon à chaque fois | Gets an animal over by a kind of way not yet used at this gap. / Fait passer une bête d’une façon pas encore utilisée à cette brèche. | brief |
| `crossing.bare` | With nothing made for it · Avec rien de prévu pour ça | Finds another way where nothing lies about that is long enough. / Trouve une autre façon là où rien d’assez long ne traîne. | brief |
| `spans.back` | Goes back after a fall · Y retourne après une chute | Goes back to the span after a fall, at the latest after a short break. / Retourne à la travée après une chute, au plus tard après une courte pause. | brief |
| `spans.harder` | Starts at the wide end · Commence par le côté large | Lays the first plank where the gap is widest. / Pose la première planche là où l’écart est le plus grand. | brief |
| `tales.hand` | A hand where somebody is stuck · Un coup de main à qui est coincé | Helps whoever is stuck and lets the others be. / Aide qui est coincé et laisse faire les autres. | brief |
| `cistern.agreed`, `caravan.agreed`, `lamps.latch` | Agreed step kept · Geste convenu respecté | Does the small step that was agreed on at the start, without being reminded. / Fait le petit geste convenu au départ, sans qu’on le rappelle. | `westbrook2021doublecheck` |
| `cistern.harder`, `caravan.harder`, `aqueduct.harder` | Harder piece chosen · Morceau difficile choisi | Chooses the harder of two last pieces that take the same time. / Choisit le plus difficile de deux derniers morceaux de même durée. | `porter2020`, `rege2021` |
| `tales.unasked`, `caravan.need`, `oasis.need`, `market.need` | Put right unasked · Remis en ordre sans qu’on le demande | Puts right what is out of order and leaves alone what only looks odd. / Remet en ordre ce qui ne va pas et laisse ce qui paraît seulement étrange. | `tornau2013proactivity`, `lepine2002` |
| `tales.word`, `barter.word` | Word kept · Parole tenue | Does what was promised, or says in time that it cannot be done. / Fait ce qui a été promis, ou prévient à temps que ce ne sera pas possible. | `galizzi2019external` |
| `spans.fix`, `crossing.fix` | Next try changed by the failure · L’essai suivant tient compte de l’échec | Changes at the next try what the failure has just shown. / Change à l’essai suivant ce que l’échec vient de montrer. | `yin2019`, `porter2020` |
| `lamps.again` | Strikes again · Frotte de nouveau | Strikes a stubborn wick again instead of hanging the spare. / Frotte de nouveau une mèche rétive au lieu d’accrocher la lampe de rechange. | `ventura2013`, `dicerbo2014` |
| `market.order` | Order of the jobs · Ordre des tâches | Puts jobs that wait for one another in an order that gets the market up early. / Range des tâches qui dépendent les unes des autres dans un ordre qui monte le marché tôt. | `holt2011planaday`, `logie2011evet` |
| `market.crews` | Jobs to the right crew · La bonne tâche à la bonne équipe | Shares out jobs so that all crews finish early, by what each does well. / Répartit les tâches selon ce que chaque équipe fait bien, pour que toutes finissent tôt. | `caplin2023assignment`, `weidmann2026manager` |
| `market.helper` | Helper where it counts · De l’aide au bon endroit | Sends the helper to the crew whose delay costs most. / Envoie l’aide à l’équipe dont le retard coûte le plus. | `porter2003backup`, `weidmann2026manager` |
| `herd.bells` | Hiccups foretold · Hoquets annoncés | Tells which of four new flocks will have the hiccups. / Dit lesquels de quatre nouveaux troupeaux auront le hoquet. | `schwichow2016cvs`, `stadler2015cps` |
| `herd.ropes` | The right spots closed · Les bons coins fermés | Closes the spots that cause it, and no more than needed. / Ferme les coins en cause, et pas plus qu’il n’en faut. | `schwichow2016cvs`, `stadler2015cps` |
| `lamps.oil` | Light for the oil · De la lumière pour l’huile | Spends a small store of oil where and when it gives most people light. / Dépense une petite réserve d’huile là et quand elle éclaire le plus de monde. | `brehmer1992ddm`, `cronin2009stockflow` |
| `lamps.glass` | Cracked glasses found · Verres fêlés trouvés | Takes down cracked glasses and leaves sound ones hanging. / Décroche les verres fêlés et laisse les bons. | `see2012inspection` |
| `barter.gain` | Own side of the deal · Sa part de l’échange | Reaches a trade that serves the own camp and that the other side accepts. / Obtient un échange utile à son camp et que l’autre accepte. | `thompson1991information`, `tripp1992pareto`, `elfenbein2018dyadic` |
| `barter.know` | What the other would rather have · Ce que l’autre préfère | Knows which of two things the trader would rather have. / Sait laquelle de deux choses le marchand préfère. | `thompson1991information` |
| `shelter.dry` | A roof from what lies about · Un toit avec ce qui traîne | Keeps a guest dry with things that were not made for it. / Garde un hôte au sec avec des choses qui n’étaient pas faites pour ça. | `shute2021creativity`, `gerwig2021intelligence` |
| `shelter.other` | A second roof, another way · Un second toit, autrement | Builds a second roof in another way, without the covers of the first. / Construit un second toit autrement, sans les couvertures du premier. | `leikin2013multiplicity`, `gerwig2021intelligence` |

### z.3 Versions

Place briefs as read for this file (UTC, 31 December 2026): cistern 05:05, caravan 06:43, spans 07:18, storm 07:21, treaty 07:32, crossing 07:35, watch 07:44, tales 07:47, aqueduct 08:25, herald 08:38, heliograph 08:48, oasis 08:48, baseline 08:57, mast 08:57, canyon 09:00.

### z.4 How the numbers were made

All numbers called *simulation* come from one set of Python scripts with fixed seeds, in `/tmp/claude-0/s/415960313268/scratchpad/synth/` (copy them into the repository if they are to last): `design.py` (the table of section d as data), `describe.py` (medians, spreads, agreement by quadrature), `simulate.py` and `cumulate.py` (one visit, several places; 600 and 300 invented people), `quests.py`, `roles.py`, `order.py` (all quests of one to four places against the 68 job profiles of `r02-roles.json`), `full.py` and `stress.py` (journeys with two sets of rules, practice, and worlds harsher than assumed; 500 to 600 people). They use the model of (e), so they can show that it is honest about itself, never that it is right about people. A second program with the same equations in another language, the platform's own `src/science/`, has to give the same medians within .01; that comparison belongs in its tests.

### z.5 References

`references.json` holds 598 works: 242 confirmed by a second reader, 126 confirmed after a correction, 6 seen as a library record only, 224 not checked. *Not checked* means that only the first researcher saw the source, not a second one. No source that (a) to (h) or z.2 cite by its id is of that kind; what they take from a report (r01 to r17) without naming a source can be, so look up the `status` before it is quoted anywhere outside. No source was rejected. Older names still used in reports or briefs, and what they are called now:

`caniuse` → `caniuse2026`, `claypool2007` → `claypool2007framerate`, `codetravail1221` → `codetravail-l1221`, `codetravail2026l1221` → `codetravail-l1221`, `coughlan2020shq` → `coughlan2020retest`, `crede2017` → `crede2017grit`, `dicerbo2014persistence` → `dicerbo2014`, `eisenberg2019ontology` → `eisenberg2019selfregulation`, `enkavi2019` → `enkavi2019reliability`, `enkavi2019retest` → `enkavi2019reliability`, `euguidelines2025emotion` → `euguidelines2025`, `gerwig2021divergent` → `gerwig2021intelligence`, `gh-limits` → `github2026pages`, `gomezmaureira2021` → `gomezmaureira2021patterns`, `hardy2017attrition` → `hardy2017`, `hedge2018reliability` → `hedge2018paradox`, `langbliese2009` → `lang2009taskchange`, `mdn-bcd` → `mdnbcd2026`, `ohlms2025` → `ohlms2025criterion`, `pulakos2000` → `pulakos2000adaptability`, `rahnev2025metacog` → `rahnev2025metacognition`, `stafford2014` → `stafford2014skill`, `stasielowicz2020` → `stasielowicz2020adaptive`, `tornau2013` → `tornau2013proactivity`, `ventura2013persistence` → `ventura2013`

### z.6 Licences to name

The taxonomy contains content of O*NET 30.3 (U.S. Department of Labor, CC BY 4.0, adapted) and points to ESCO concepts (European Commission). The names of the Great Eight competencies belong to SHL: they stand in the crosswalk only and never on a screen.
