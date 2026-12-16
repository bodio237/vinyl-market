import { useState } from 'react'
import { Bell, CheckCheck, Check, Radio, WifiOff } from 'lucide-react'
import { useAccountData } from '../account.data'
import { isRead, formatDate, accountError } from '../services/account.api'
import '../account-lists.css'

const titles = {
  'offer.created': 'Nouvelle offre',
  'offer.accepted': 'Offre acceptée',
  'offer.rejected': 'Offre refusée',
  OFFER_CREATED: 'Nouvelle offre',
  OFFER_ACCEPTED: 'Offre acceptée',
  OFFER_REJECTED: 'Offre refusée'
}


const messageTranslations = new Map([
  ['You received a new offer', 'Vous avez reçu une nouvelle offre.'],
  ['Your offer has been accepted', 'Votre offre a été acceptée.'],
  ['Your offer has been rejected', 'Votre offre a été refusée.']
])

export default function Notifications() {
  const {
    notifications,
    unreadCount,
    connected,
    markAsRead,
    markAllAsRead
  } = useAccountData()

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function mark(id) {
    if (busy) return
    setBusy(true)
    setError('')

    try {
      if (id) await markAsRead(id)
      else await markAllAsRead()
    } catch (failure) {
      setError(accountError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account-dashboard">
      <span className="eyebrow">Mon activité</span>
      <h1>Mes notifications</h1>

      <p className="account-intro">
        Suivez vos offres et votre activité sur VinylMarket.
      </p>

      <div className="account-toolbar">
        <span className="connection-status">
          {connected ? <Radio size={18} /> : <WifiOff size={18} />}
          {connected ? 'Connecté en temps réel' : 'Temps réel indisponible'}
        </span>

        <button className="button secondary"
          onClick={() => mark()}
          disabled={busy || !unreadCount}>
          <CheckCheck size={18} /> Tout marquer comme lu
        </button>
      </div>

      {(error || notifications.error) && (
        <div className="account-error" role="alert">
          {error || notifications.error}
          <button className="button secondary" onClick={notifications.reload}>
            Réessayer
          </button>
        </div>
      )}

      {notifications.loading && <p role="status">Chargement...</p>}

      {!notifications.loading && !notifications.error && !notifications.rows.length && (
        <div className="account-empty">
          <Bell size={45} />
          <h2>Aucune notification</h2>
          <p>Vos prochaines notifications apparaîtront ici.</p>
        </div>
      )}

      <div className="notification-list">
        {notifications.rows.map(notification => {
          const read = isRead(notification)
          const id = notification._id ?? notification.id

          return (
            <article key={id}
              className={'notification-card' + (read ? '' : ' unread')}>
              <Bell size={23} />

              <div className="notification-content">
                <h2>
                  {titles[notification.type] ??
                    notification.title ??
                    'Notification'}
                </h2>
                <p>{messageTranslations.get(notification.message ?? notification.description) ?? notification.message ?? notification.description ?? ''}</p>
                <small>{formatDate(notification.createdAt)}</small>
              </div>

              {!read && (
                <button type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => mark(id)}>
                  <Check size={16} /> Marquer comme lu
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
