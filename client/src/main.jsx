import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/global.css'
import './styles/typography.css'
import './styles/homepage.css'
import './styles/activity.css'
import './styles/phase2.css'
import './styles/variables.css'
import './styles/casting.css'
import './styles/traffic.css'

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>
)
