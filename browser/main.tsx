import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { getSettings, applyTheme } from '@/lib/settings'
import App from './App'

getSettings().then(({ theme }) => applyTheme(theme))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
