import calibration from '@/data/calibration.json'
import evidence from '@/data/evidence.json'
import hypotheses from '@/data/hypotheses.json'
import recovered from '@/data/recovered.json'
import type { Text } from '@/i18n/text'
import { SaveButton } from '@/ui/kit/take'
import { useWords } from '@/ui/kit/words'

const T = {
  take: { en: 'Take the numbers with you', fr: 'Emportez les nombres' },
  takeSays: { en: 'These files hold everything the pages of the Observatory show. None of them speaks about a real person.', fr: 'Ces fichiers contiennent tout ce que montrent les pages de l’Observatoire. Aucun ne parle d’une personne réelle.' },
  questions: { en: 'The sealed questions', fr: 'Les questions scellées' },
  difficulty: { en: 'How hard each thing is', fr: 'La difficulté de chaque chose comptée' },
  found: { en: 'Skills found again', fr: 'Les compétences retrouvées' },
  steps: { en: 'Steps reached', fr: 'Les étapes atteintes' },
  again: { en: 'Do it again', fr: 'Refaites-le' },
  againSays: { en: 'The code is open. The same numbers come out on any machine, because every invented person is drawn from a written-down seed. In the folder of the platform:', fr: 'Le code est ouvert. Les mêmes nombres sortent sur n’importe quelle machine, car chaque personne inventée est tirée d’une graine notée. Dans le dossier de la plateforme :' },
  yours: { en: 'Take part with your own visits', fr: 'Participer avec vos propres visites' },
  yoursSays: { en: 'Your visits stay in your browser. On your own page you can save them in the research format, without your name, an employer or a job, and give the file to whoever studies this. Nothing is sent by itself.', fr: 'Vos visites restent dans votre navigateur. Sur votre page, vous pouvez les enregistrer dans le format de la recherche, sans votre nom, ni employeur, ni poste, et confier le fichier à qui étudie le sujet. Rien n’est envoyé tout seul.' },
  next: { en: 'What has to happen next', fr: 'Ce qui doit venir ensuite' },
  nextSays: { en: 'First, people have to play and say whether they understood what a place asked of them. Then the same people come back, and we see whether a place says the same thing twice. After that comes the comparison with other tests, and last, with the work itself. Each step has its questions, and their answers will stand here whether we like them or not.', fr: 'D’abord, il faut que des gens jouent et disent s’ils ont compris ce qu’un lieu leur demandait. Puis les mêmes personnes reviennent, et l’on voit si un lieu dit deux fois la même chose. Vient ensuite la comparaison avec d’autres tests et, enfin, avec le travail lui-même. Chaque étape a ses questions, et leurs réponses figureront ici, qu’elles nous plaisent ou non.' },
} satisfies Record<string, Text>

const COMMANDS = ['npm install', 'npm test', 'npm run calibrate', 'npm run recover', 'npm run lab']

/** Files to download, and how to come to the same numbers. */
export function Data(): React.ReactElement {
  const words = useWords()
  const file = (name: string, content: unknown) => () => ({ name: `workhub-${name}.json`, type: 'application/json' as const, content: JSON.stringify(content, null, 1) })
  return (
    <>
      <section className="j-part">
        <h2>{words(T.take)}</h2>
        <p>{words(T.takeSays)}</p>
        <div className="o-files">
          <SaveButton label={T.questions} file={file('questions', hypotheses)} />
          <SaveButton label={T.difficulty} file={file('difficulty', calibration)} />
          <SaveButton label={T.found} file={file('recovered', recovered)} />
          <SaveButton label={T.steps} file={file('steps', evidence)} />
        </div>
      </section>
      <section className="j-part">
        <h2>{words(T.again)}</h2>
        <p>{words(T.againSays)}</p>
        <pre>{COMMANDS.join('\n')}</pre>
      </section>
      <section className="j-part">
        <h2>{words(T.yours)}</h2>
        <p>{words(T.yoursSays)}</p>
      </section>
      <section className="j-part">
        <h2>{words(T.next)}</h2>
        <p>{words(T.nextSays)}</p>
      </section>
    </>
  )
}
