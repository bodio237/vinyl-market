import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export default function ProtectedRoute({ children, admin = false }) {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()

  if (loading) {
    return <p role="status">Chargement de votre session...</p>
  }

  if (!user) {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }

  if (admin && !isAdmin) {
    return (
      <section className="placeholder">
        <h1>Accès refusé</h1>
        <p>Cette page est réservée aux administrateurs.</p>
      </section>
    )
  }

  return children
}
