import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { useAuth } from './AuthContext'
import { useAccountData } from './account.data'
import { recordId, accountError } from './services/account.api'

export default function FavoriteButton({ id }) {
  const { user, loading } = useAuth()
  const { favorites, toggleFavorite } = useAccountData()
  const navigate = useNavigate()
  const location = useLocation()

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const favorite = favorites.rows.some(
    record => recordId(record) === String(id)
  )

  async function toggle(event) {
    event.preventDefault()
    event.stopPropagation()

    if (!user) {
      navigate('/connexion', {
        state: { from: location.pathname + location.search }
      })
      return
    }

    if (busy || favorites.loading || favorites.error) return

    setBusy(true)
    setError('')

    try {
      await toggleFavorite(String(id))
    } catch (failure) {
      setError(accountError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <span>
      <button
        type="button"
        className="button secondary"
        disabled={busy || loading || favorites.loading || Boolean(favorites.error)}
        aria-pressed={favorite}
        aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        onClick={toggle}
      >
        <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
        {favorite ? 'Dans mes favoris' : 'Favori'}
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  )
}
