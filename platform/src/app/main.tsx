import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { lang } from '@/i18n/text'
import '@/ui/base.css'
import { App } from './App'

document.documentElement.lang = lang()

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
