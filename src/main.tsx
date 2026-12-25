import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { protectSave } from './ui/save'
import { followUpdates } from './ui/updates'
import './ui/fonts.css'
import './ui/theme.css'
import './ui/app.css'

protectSave(__BUILD_INFO__.commit)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD) void followUpdates()
