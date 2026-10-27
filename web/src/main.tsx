import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadStore } from './store'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
loadStore().then(() => root.render(<StrictMode><App /></StrictMode>))
