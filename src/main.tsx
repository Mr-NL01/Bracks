import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { colourStatusBar } from './ui/look'
import './ui/fonts.css'
import './ui/theme.css'
import './ui/app.css'

colourStatusBar()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
