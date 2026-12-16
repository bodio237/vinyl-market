import Catalogue from './Catalogue'
import RecordDetail from './RecordDetail'
import Home from './Home'
import Placeholder from '../../components/Placeholder'
export const marketplaceRoutes = [
  { path: '/', element: <Home /> },
  { path: '/catalogue', element: <Catalogue /> },
  { path: '/vinyles/:id', element: <RecordDetail /> },
  { path: '/annonces/nouvelle', element: <Placeholder title="Publier une annonce" /> },
  { path: '/annonces/:id/modifier', element: <Placeholder title="Modifier une annonce" /> },
  { path: '/mes-annonces', element: <Placeholder title="Mes annonces" /> },
  { path: '/offres', element: <Placeholder title="Mes offres" /> },
]
