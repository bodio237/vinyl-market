import {
  Disc3, Heart, UserRound, Plus,
  Bell, LogOut, ShieldCheck, MessageCircle
} from 'lucide-react'

import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/account/AuthContext'
import { useState } from 'react'
import { useAccountData } from '../features/account/account.data'
import '../features/account/account.css'

export default function Layout() {
  const { user, loading, isAdmin, logout } = useAuth()
  const { unreadCount } = useAccountData()
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')

  async function disconnect() {
    setNotice('')

    try {
      await logout()
    } catch {
      setNotice("Déconnexion locale effectuée, mais la révocation distante n'a pas pu être confirmée.")
    }

    navigate('/connexion', { replace: true })
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="VinylMarket, accueil">
            <Disc3 size={28} />VinylMarket
          </Link>

          <nav className="nav" aria-label="Navigation principale">
            <NavLink to="/catalogue">Catalogue</NavLink>

            <NavLink to="/favoris">
              <Heart size={17} /> Favoris
            </NavLink>

            {!loading && (user ? (
              <>
                <NavLink to="/notifications">
                  <Bell size={17} /> Notifications
                  {unreadCount > 0 && (
                    <span className="notification-count">{unreadCount}</span>
                  )}
                </NavLink>

                <NavLink to="/messagerie">
                  <MessageCircle size={17} /> Messagerie
                </NavLink>

                <NavLink to="/profil">
                  <UserRound size={17} /> Mon profil
                </NavLink>

                {isAdmin && (
                  <NavLink to="/administration">
                    <ShieldCheck size={17} /> Administration
                  </NavLink>
                )}

                <button className="nav-account-button"
                  type="button" onClick={disconnect}>
                  <LogOut size={17} /> Déconnexion
                </button>
              </>
            ) : (
              <NavLink to="/connexion">
                <UserRound size={17} /> Connexion
              </NavLink>
            ))}

            <NavLink className="button"
              to={user ? '/annonces/nouvelle' : '/connexion'}>
              <Plus size={17} /> Vendre
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="container main-content">
        {notice && <p className="account-notice" role="status">{notice}</p>}
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <strong>VinylMarket</strong>
          <span>Projet ISEN Nantes · Pricilia Bodio &amp; Danielle Keune</span>
        </div>
      </footer>
    </>
  )
}
