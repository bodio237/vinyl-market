import Placeholder from '../../components/Placeholder'
import AuthForm from './pages/AuthForm'

export const accountRoutes = [
  {
    path: '/connexion',
    element: <AuthForm key="login" mode="login" />
  },
  {
    path: '/inscription',
    element: <AuthForm key="register" mode="register" />
  },
  { path: '/profil', element: <Placeholder title="Mon profil" /> },
  { path: '/favoris', element: <Placeholder title="Mes favoris" /> },
  { path: '/notifications', element: <Placeholder title="Notifications" /> },
  { path: '/administration', element: <Placeholder title="Administration" /> },
]
