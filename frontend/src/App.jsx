import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Placeholder from './components/Placeholder'
import { marketplaceRoutes } from './features/marketplace/routes'
import { accountRoutes } from './features/account/routes'
import { chatRoutes } from './features/chat/routes'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          {[...marketplaceRoutes, ...accountRoutes, ...chatRoutes].map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
          <Route path="*" element={<Placeholder title="Page introuvable" description="Cette adresse ne correspond à aucune page de VinylMarket." />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
