import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './features/account/AuthProvider'
import AccountDataProvider from './features/account/AccountDataProvider'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <AccountDataProvider>
        <App />
      </AccountDataProvider>
    </AuthProvider>
  </StrictMode>,
)
