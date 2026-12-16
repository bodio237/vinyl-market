import Offers from './Offers'
import { NewRecord, EditRecord, MyRecords } from './ManageRecords'
import Catalogue from './Catalogue'
import RecordDetail from './RecordDetail'
import Home from './Home'
export const marketplaceRoutes = [
  { path: '/', element: <Home /> },
  { path: '/catalogue', element: <Catalogue /> },
  { path: '/vinyles/:id', element: <RecordDetail /> },
  { path: '/annonces/nouvelle', element: <NewRecord /> },
  { path: '/annonces/:id/modifier', element: <EditRecord /> },
  { path: '/mes-annonces', element: <MyRecords /> },
  { path: '/offres', element: <Offers /> },
]
