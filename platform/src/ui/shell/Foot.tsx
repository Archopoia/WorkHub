import { useWords } from '@/ui/kit/words'
import './foot.css'

/** Leads back to the front page of the project and to the licences of the letters used here. */
export function Foot(): React.ReactElement {
  const words = useWords()
  return (
    <footer className="s-foot">
      <a href="../">{words({ en: 'About WorkHub', fr: 'À propos de WorkHub' })}</a>
      <a href="./licences.txt">{words({ en: 'Licences', fr: 'Licences' })}</a>
    </footer>
  )
}
