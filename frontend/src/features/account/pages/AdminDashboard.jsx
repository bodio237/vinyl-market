import { useState } from 'react'
import { ShieldCheck, Eye, EyeOff, Search } from 'lucide-react'
import { useAuth } from '../AuthContext'
import { useAccountCollection } from '../useAccountCollection'
import {
  loadAdminRecords,
  recordId,
  formatPrice,
  accountError
} from '../services/account.api'
import '../account-lists.css'

export default function AdminDashboard() {
  const { user, request } = useAuth()

  const records = useAccountCollection(
    '/api/admin/records',
    user._id,
    request,
    loadAdminRecords
  )

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const hiddenCount = records.rows.filter(record => record.isHidden).length

  const filtered = records.rows.filter(record => {
    const text = `${record.title ?? ''} ${record.artist ?? ''}`.toLowerCase()
    const matchesSearch = text.includes(search.toLowerCase().trim())

    const matchesFilter = filter === 'all' ||
      (filter === 'hidden' && record.isHidden) ||
      (filter === 'visible' && !record.isHidden)

    return matchesSearch && matchesFilter
  })

  async function moderate(record) {
    if (busy) return

    const id = recordId(record)
    const action = record.isHidden ? 'unhide' : 'hide'

    if (!window.confirm(
      record.isHidden ? 'Restaurer cette annonce ?' : 'Masquer cette annonce ?'
    )) return

    setBusy(id)
    setError('')
    setMessage('')

    try {
      await request('/api/admin/records/' + encodeURIComponent(id) + '/' + action, {
        method: 'PATCH'
      })

      setMessage(record.isHidden ? 'Annonce restaurée.' : 'Annonce masquée.')
      await records.reload()
    } catch (failure) {
      setError(accountError(failure))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="account-dashboard">
      <span className="eyebrow">Administration</span>
      <h1><ShieldCheck size={30} /> Gestion des annonces</h1>

      <p className="account-intro">
        Consultez et modérez les annonces de VinylMarket.
      </p>

      <div className="admin-stats">
        <div><span>Annonces chargées</span><strong>{records.rows.length}</strong></div>
        <div><span>Visibles</span><strong>{records.rows.length - hiddenCount}</strong></div>
        <div><span>Masquées</span><strong>{hiddenCount}</strong></div>
      </div>

      <div className="account-toolbar">
        <label className="admin-search">
          <Search size={18} />
          <input
            aria-label="Rechercher une annonce"
            placeholder="Titre ou artiste..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>

        <select aria-label="Filtrer la visibilité" value={filter}
          onChange={event => setFilter(event.target.value)}>
          <option value="all">Toutes les annonces</option>
          <option value="visible">Visibles</option>
          <option value="hidden">Masquées</option>
        </select>
      </div>

      {message && <div className="account-notice" role="status">{message}</div>}

      {(error || records.error) && (
        <div className="account-error" role="alert">
          {error || records.error}
          <button className="button secondary" onClick={records.reload}>
            Réessayer
          </button>
        </div>
      )}

      {records.loading && <p role="status">Chargement...</p>}

      {!records.loading && !records.error && !filtered.length && (
        <div className="account-empty">
          <h2>Aucune annonce trouvée</h2>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Annonce</th>
              <th>Artiste</th>
              <th>Prix</th>
              <th>Visibilité</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map(record => (
              <tr key={recordId(record)}>
                <td><strong>{record.title}</strong></td>
                <td>{record.artist}</td>
                <td>{formatPrice(record.price)}</td>
                <td>
                  <span className={record.isHidden ? 'visibility-hidden' : 'visibility-public'}>
                    {record.isHidden ? 'Masquée' : 'Visible'}
                  </span>
                </td>
                <td>
                  <button className="button secondary"
                    disabled={Boolean(busy)}
                    onClick={() => moderate(record)}>
                    {record.isHidden ? <Eye size={16} /> : <EyeOff size={16} />}
                    {busy === recordId(record)
                      ? 'Modification...'
                      : record.isHidden ? 'Restaurer' : 'Masquer'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
