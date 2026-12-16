import ProtectedRoute from '../account/ProtectedRoute'
import ChatPage from './ChatPage'

export const chatRoutes = [
  { path: '/messagerie', element: <ProtectedRoute><ChatPage /></ProtectedRoute> },
  { path: '/messagerie/:id', element: <ProtectedRoute><ChatPage /></ProtectedRoute> }
]
