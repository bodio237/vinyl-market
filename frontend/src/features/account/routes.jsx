import AuthForm from './pages/AuthForm'
import Profile from './pages/Profile'
import ChangePassword from './pages/ChangePassword'
import Wishlist from './pages/Wishlist'
import Notifications from './pages/Notifications'
import AdminDashboard from './pages/AdminDashboard'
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
    element: <ProtectedRoute><Wishlist /></ProtectedRoute>
  },
  {
    path: '/notifications',
    element: <ProtectedRoute><Notifications /></ProtectedRoute>
  },
  {
    path: '/administration',
    element: <ProtectedRoute admin><AdminDashboard /></ProtectedRoute>
  }
]
