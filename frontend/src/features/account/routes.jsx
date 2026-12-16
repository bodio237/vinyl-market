import Placeholder from '../../components/Placeholder'
import AuthForm from './pages/AuthForm'
import Profile from './pages/Profile'
import ChangePassword from './pages/ChangePassword'
import ProtectedRoute from './ProtectedRoute'

export const accountRoutes = [
  {
    path: '/connexion',
    element: <AuthForm key="login" mode="login" />
  },
  {
    path: '/inscription',
    element: <AuthForm key="register" mode="register" />
  },
  {
    path: '/profil',
    element: <ProtectedRoute><Profile /></ProtectedRoute>
  },
  {
    path: '/profil/mot-de-passe',
    element: <ProtectedRoute><ChangePassword /></ProtectedRoute>
  },
  {
    path: '/favoris',
    element: <ProtectedRoute><Placeholder title="Mes favoris" /></ProtectedRoute>
  },
  {
    path: '/notifications',
    element: <ProtectedRoute><Placeholder title="Notifications" /></ProtectedRoute>
  },
  {
    path: '/administration',
    element: <ProtectedRoute admin><Placeholder title="Administration" /></ProtectedRoute>
  }
]
