import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Disc3, Trash2 } from 'lucide-react'
import { useAccountData } from '../account.data'
import { recordId, formatPrice, accountError } from '../services/account.api'
import '../account-lists.css'

export default function Wishlist() {
  const { favorites, toggleFavorite } = useAccountData()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  async function remove(id) {
    if (busy) return

    setBusy(id)
    setError('')

    try {
      await toggleFavorite(id)
    } catch (failure) {
      setError(accountError(failure))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="account-dashboard">
      <span className="eyebrow">Ma collection</span>
      <h1>Mes favoris</h1>
      <p className="account-intro">
        Retrouvez les disques qui vous font envie.
      </p>

      {(error || favorites.error) && (
        <div className="account-error" role="alert">
          {error || favorites.error}
          <button className="button secondary" onClick={favorites.reload}>
            Réessayer
          </button>
        </div>
      )}

      {favorites.loading && <p role="status">Chargement...</p>}

      {!favorites.loading && !favorites.error && !favorites.rows.length && (
        <div className="account-empty">
          <Heart size={45} />
          <h2>Aucun favori pour le moment</h2>
          <p>Explorez le catalogue et ajoutez vos disques préférés.</p>
          <Link className="button" to="/catalogue">Explorer le catalogue</Link>
        </div>
      )}

      <div className="favorite-grid">
        {favorites.rows.map(record => {
          const id = recordId(record)
          const cover = record.coverImage

          return (
            <article className="favorite-card" key={id}>
              <div className="favorite-cover">
                {typeof cover === 'string' && cover.startsWith('/uploads/')
                  ? <img src={cover} alt={'Pochette de ' + record.title} />
                  : <Disc3 size={80} />}
              </div>

              <div className="favorite-content">
                <h2>{record.title}</h2>
                <p>{record.artist}</p>
                <strong>{formatPrice(record.price)}</strong>

                <button className="button secondary"
                  disabled={Boolean(busy)}
                  onClick={() => remove(id)}>
                  <Trash2 size={16} />
                  {busy === id ? 'Suppression...' : 'Retirer des favoris'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
