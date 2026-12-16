import { Disc3, Heart, UserRound, Plus } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'

export default function Layout() {
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="VinylMarket, accueil"><Disc3 size={28} />VinylMarket</Link>
          <nav className="nav" aria-label="Navigation principale">
            <NavLink to="/catalogue">Catalogue</NavLink>
            <NavLink to="/favoris"><Heart size={17} /> Favoris</NavLink>
            <NavLink to="/connexion"><UserRound size={17} /> Connexion</NavLink>
            <NavLink className="button" to="/annonces/nouvelle"><Plus size={17} /> Vendre</NavLink>
          </nav>
        </div>
      </header>
      <main className="container main-content"><Outlet /></main>
      <footer className="site-footer"><div className="container footer-inner"><strong>VinylMarket</strong><span>Projet ISEN Nantes · Pricilia Bodio &amp; Danielle Keune</span></div></footer>
    </>
  )
}
