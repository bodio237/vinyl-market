import {
  Disc3, Heart, UserRound, Plus,
  Bell, LogOut, ShieldCheck, MessageCircle, Menu, X, List, Handshake
} from 'lucide-react'

import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/account/AuthContext'
import { useRef, useState } from 'react'
import { useAccountData } from '../features/account/account.data'
import '../features/account/account.css'

export default function Layout() {
  const { user, loading, isAdmin, logout } = useAuth()
  const { unreadCount } = useAccountData()
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState('')
  const [openedAt, setOpenedAt] = useState(null)
  const menuButton = useRef(null)
  const menuOpen = openedAt === location.key

  function closeMenu() {
    setOpenedAt(null)
  }

  function handleMenuKey(event) {
    if (event.key === 'Escape' && menuOpen) {
      closeMenu()
      menuButton.current?.focus()
    }
  }

  async function disconnect() {
    closeMenu()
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
      <header className="site-header" onKeyDown={handleMenuKey}>
        <div className="container header-inner">
          <Link className="brand" to="/" onClick={closeMenu} aria-label="VinylMarket, accueil">
            <Disc3 size={28} />VinylMarket
          </Link>

          <button ref={menuButton} className="nav-menu-toggle" type="button"
            aria-controls="main-navigation" aria-expanded={menuOpen}
            aria-label={(menuOpen ? 'Fermer le menu' : 'Ouvrir le menu') + (user && unreadCount > 0 ? ', ' + unreadCount + ' notification(s) non lue(s)' : '')}
            onClick={() => setOpenedAt(menuOpen ? null : location.key)}>
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
            <span>Menu</span>
            {user && unreadCount > 0 && !menuOpen && <span className="notification-count" aria-hidden="true">{unreadCount}</span>}
          </button>

          <nav id="main-navigation" className={'nav' + (menuOpen ? ' nav-open' : '')} aria-label="Navigation principale">
            <NavLink to="/catalogue" onClick={closeMenu}>Catalogue</NavLink>

            <NavLink to="/favoris" onClick={closeMenu}>
              <Heart size={17} /> Favoris
            </NavLink>

            {!loading && (user ? (
              <>
                <NavLink to="/notifications" onClick={closeMenu}>
                  <Bell size={17} /> Notifications
                  {unreadCount > 0 && (
                    <span className="notification-count">{unreadCount}</span>
                  )}
                </NavLink>

                <NavLink to="/messagerie" onClick={closeMenu}>
                  <MessageCircle size={17} /> Messagerie
                </NavLink>

                <NavLink className="nav-mobile-shortcut" to="/mes-annonces" onClick={closeMenu}>
                  <List size={17} /> Mes annonces
                </NavLink>

                <NavLink className="nav-mobile-shortcut" to="/offres" onClick={closeMenu}>
                  <Handshake size={17} /> Mes offres
                </NavLink>

                <NavLink to="/profil" onClick={closeMenu}>
                  <UserRound size={17} /> Mon profil
                </NavLink>

                {isAdmin && (
                  <NavLink to="/administration" onClick={closeMenu}>
                    <ShieldCheck size={17} /> Administration
                  </NavLink>
                )}

                <button className="nav-account-button"
                  type="button" onClick={disconnect}>
                  <LogOut size={17} /> Déconnexion
                </button>
              </>
            ) : (
              <NavLink to="/connexion" onClick={closeMenu}>
                <UserRound size={17} /> Connexion
              </NavLink>
            ))}

            <NavLink className="button"
              to={user ? '/annonces/nouvelle' : '/connexion'} onClick={closeMenu}>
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
