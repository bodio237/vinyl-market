import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LockKeyhole, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../AuthContext'
import '../account.css'

export default function ChangePassword() {
  const { request, logout } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmation: ''
  })

  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError('')

    if (form.newPassword.length < 8 ||
        new TextEncoder().encode(form.newPassword).length > 72) {
      return setError('Le mot de passe doit contenir au moins 8 caractères et au maximum 72 octets.')
    }

    if (form.newPassword !== form.confirmation) {
      return setError('Les mots de passe ne correspondent pas.')
    }

    if (form.currentPassword === form.newPassword) {
      return setError("Choisissez un mot de passe différent de l'ancien.")
    }

    setBusy(true)

    try {
      await request('/api/auth/password', {
        method: 'PATCH',
        body: {
          currentPassword: form.currentPassword,
          newPassword: form.newPassword
        }
      })

      logout().catch(() => {})

      navigate('/connexion', {
        replace: true,
        state: { passwordChanged: true }
      })
    } catch (failure) {
      if (failure.status === 403) {
        setError('Le mot de passe actuel est incorrect.')
      } else if (failure.status === 429) {
        setError('Trop de tentatives. Veuillez patienter.')
      } else if (failure.status === 404) {
        setError("La modification du mot de passe n'est pas disponible sur ce serveur.")
      } else {
        setError('Modification impossible. Veuillez réessayer.')
      }
    } finally {
      setBusy(false)
    }
  }

  const fields = [
    ['currentPassword', 'Mot de passe actuel'],
    ['newPassword', 'Nouveau mot de passe'],
    ['confirmation', 'Confirmer le nouveau mot de passe']
  ]

  return (
    <section className="account-shell">
      <div className="account-card">
        <div className="account-brand">
          <LockKeyhole size={28} /> Sécurité du compte
        </div>

        <h1>Modifier mon mot de passe</h1>

        <p className="account-intro">
          Pour votre sécurité, vous devrez vous reconnecter après cette modification.
        </p>

        <form className="account-form" onSubmit={submit}>
          {error && <div className="account-error" role="alert">{error}</div>}

          {fields.map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                type={visible ? 'text' : 'password'}
                name={name}
                value={form[name]}
                autoComplete={name === 'currentPassword'
                  ? 'current-password' : 'new-password'}
                onChange={e => setForm(previous => ({
                  ...previous, [name]: e.target.value
                }))}
                required
              />
            </label>
          ))}

          <button type="button" className="button secondary"
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            <span>{visible ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}</span>
          </button>

          <button className="button" disabled={busy}>
            {busy ? 'Modification...' : 'Modifier mon mot de passe'}
          </button>

          <Link className="account-link" to="/profil">
            Retour à mon profil
          </Link>
        </form>
      </div>
    </section>
  )
}
