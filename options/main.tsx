import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { getSettings, applyTheme } from '@/lib/settings'
import OptionsApp from './Options'

// Applique le thème avant le premier render pour éviter un flash
getSettings().then(({ theme }) => applyTheme(theme))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OptionsApp />
  </StrictMode>,
)
