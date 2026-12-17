import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { UserRound, LockKeyhole, Heart, Bell, List, Handshake, MessageCircle } from 'lucide-react'
import { useAuth } from '../AuthContext'
import '../account.css'

function ProfileForm({ user, onSave }) {
  const [username, setUsername] = useState(user.username)
  const [email, setEmail] = useState(user.email)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    setBusy(true)

    try {
      await onSave({ username: username.trim(), email: email.trim() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="account-form" onSubmit={submit}>
      <label>
        Nom d'utilisateur
        <input value={username}
          onChange={e => setUsername(e.target.value)}
          required />
      </label>

      <label>
        Adresse e-mail
        <input type="email" value={email}
          onChange={e => setEmail(e.target.value)}
          required />
      </label>

      <button className="button" disabled={busy}>
        {busy ? 'Enregistrement...' : 'Enregistrer les modifications'}
      </button>
    </form>
  )
}

export default function Profile() {
  const { user, request, updateUser } = useAuth()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    request('/api/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) updateUser(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Impossible de récupérer le profil.')
        }
      })

    return () => controller.abort()
  }, [request, updateUser])

  async function save(body) {
    setError('')
    setMessage('')

    try {
      const { data } = await request('/api/auth/me', {
        method: 'PATCH',
        body
      })

      updateUser(data)
      setMessage('Vos informations ont été enregistrées.')
    } catch (failure) {
      setError(failure.status === 409
        ? "Ce nom d'utilisateur ou cet e-mail est déjà utilisé."
        : failure.status === 400
          ? 'Veuillez vérifier vos informations.'
          : 'Modification impossible. Veuillez réessayer.')
    }
  }

  return (
    <section className="account-area">
      <span className="eyebrow">Mon compte</span>
      <h1>Mon espace personnel</h1>
      <p className="account-intro">
        Gérez vos informations et votre activité sur VinylMarket.
      </p>

      <div className="account-panel">
        <div className="profile-identity">
          <div className="profile-avatar"><UserRound size={30} /></div>
          <div>
            <h2>{user.username}</h2>
            <p>{user.role === 'admin' ? 'Administrateur' : 'Membre VinylMarket'}</p>
          </div>
        </div>

        {message && <div className="account-notice" role="status">{message}</div>}
        {error && <div className="account-error" role="alert">{error}</div>}

        <ProfileForm
          key={JSON.stringify([user._id, user.username, user.email])}
          user={user}
          onSave={save}
        />
      </div>

      <div className="account-panel account-shortcuts">
        <h2>Mes achats et ventes</h2>
        <Link to="/mes-annonces">
          <List size={20} /> Mes annonces
        </Link>
        <Link to="/offres">
          <Handshake size={20} /> Mes offres
        </Link>
        <Link to="/messagerie">
          <MessageCircle size={20} /> Ma messagerie
        </Link>
      </div>

      <div className="account-panel account-shortcuts">
        <h2>Mon compte et ma sécurité</h2>
        <Link to="/profil/mot-de-passe">
          <LockKeyhole size={20} /> Modifier mon mot de passe
        </Link>
        <Link to="/favoris">
          <Heart size={20} /> Mes favoris
        </Link>
        <Link to="/notifications">
          <Bell size={20} /> Mes notifications
        </Link>
      </div>
    </section>
  )
}
