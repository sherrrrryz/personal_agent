import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { preloadPetPortraits } from './screens/profession/pet-portraits'

// Every dog's portrait, fetched once so no page paints a paw in its place (D-65).
preloadPetPortraits()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
