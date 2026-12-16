import { useState } from 'react'
import { Link, useLocation, Navigate } from 'react-router-dom'
import { Disc3, Eye, EyeOff, CheckCircle } from 'lucide-react'
import { useAuth } from '../AuthContext'
import '../account.css'

function errorMessage(error) {
  switch (error.status) {
    case 400:
      return 'Veuillez vérifier les informations saisies.'
    case 401:
      return 'Adresse e-mail ou mot de passe incorrect.'
    case 409:
      return "Ce nom d'utilisateur ou cette adresse e-mail existe déjà."
    case 429:
      return 'Trop de tentatives. Veuillez réessayer plus tard.'
    default:
      return 'Une erreur est survenue. Veuillez réessayer.'
  }
}

export default function AuthForm({ mode = 'login' }) {
  const location = useLocation()
  const registering = mode === 'register'
  const { login, register, user, loading } = useAuth()

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmation: ''
  })

  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function update(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    if (registering && !form.username.trim()) {
      setError("Le nom d'utilisateur est obligatoire.")
      return
    }

    if (registering && form.password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }

    if (new TextEncoder().encode(form.password).length > 72) {
      setError('Le mot de passe dépasse la longueur autorisée.')
      return
    }

    if (registering && form.password !== form.confirmation) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }

    setBusy(true)
    setError('')

    try {
      const credentials = {
        email: form.email.trim(),
        password: form.password
      }

      if (registering) {
        await register({
          ...credentials,
          username: form.username.trim()
        })
      } else {
        await login(credentials)
      }
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <p role="status">Vérification de votre session...</p>
  }

  if (user && typeof location.state?.from === 'string' &&
      /^\/(?![/\\])/.test(location.state.from) &&
      !/^\/(connexion|inscription)(\/|$|\?)/.test(location.state.from)) {
    return <Navigate to={location.state.from} replace />
  }

  if (user) {
    return (
      <section className="account-shell">
        <div className="account-card account-success">
          <CheckCircle size={42} />
          <h1>Bienvenue, {user.username} !</h1>
          <p>Vous êtes connecté à VinylMarket.</p>
          <Link className="button" to="/catalogue">
            Explorer le catalogue
          </Link>
          <Link className="account-link" to="/profil">
            Consulter mon profil
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="account-shell">
      <div className="account-card">
        <div className="account-brand">
          <Disc3 size={32} />
          <span>VinylMarket</span>
        </div>

        <span className="eyebrow">
          {registering ? 'Rejoignez-nous' : 'Espace membre'}
        </span>

        <h1>{registering ? 'Créer un compte' : 'Bon retour !'}</h1>

        <p className="account-intro">
          {registering
            ? 'Partagez votre passion du vinyle avec notre communauté.'
            : 'Connectez-vous pour retrouver votre univers musical.'}
        </p>

        <form className="account-form" onSubmit={submit}>
          {location.state?.passwordChanged && (
            <div className="account-notice" role="status">
              Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.
            </div>
          )}
          {error && (
            <div className="account-error" role="alert">{error}</div>
          )}

          {registering && (
            <label>
              Nom d'utilisateur
              <input
                name="username"
                value={form.username}
                onChange={update}
                autoComplete="username"
                placeholder="Votre pseudo"
                required
              />
            </label>
          )}

          <label>
            Adresse e-mail
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={update}
              autoComplete="email"
              placeholder="nom@exemple.fr"
              required
            />
          </label>

          <label>
            Mot de passe
            <div className="account-password">
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={update}
                autoComplete={registering ? 'new-password' : 'current-password'}
                placeholder={registering ? '8 caractères minimum' : 'Votre mot de passe'}
                required
              />
              <button
                type="button"
                aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </label>

          {registering && (
            <label>
              Confirmer le mot de passe
              <input
                type="password"
                name="confirmation"
                value={form.confirmation}
                onChange={update}
                autoComplete="new-password"
                required
              />
            </label>
          )}

          <button className="button" disabled={busy} type="submit">
            {busy
              ? 'Veuillez patienter...'
              : registering ? "S'inscrire" : 'Se connecter'}
          </button>
        </form>

        <p className="account-switch">
          {registering ? 'Déjà membre ? ' : 'Pas encore de compte ? '}
          <Link
            className="account-link"
            to={registering ? '/connexion' : '/inscription'}
          >
            {registering ? 'Se connecter' : 'Créer un compte'}
          </Link>
        </p>
      </div>
    </section>
  )
}
