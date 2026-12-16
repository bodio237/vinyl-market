import { Link } from 'react-router-dom'
import { ArrowRight, Disc3, Search, Handshake } from 'lucide-react'
const features = [
  { icon: Search, title: 'Trouvez votre prochain vinyle', text: 'Explorez le catalogue par artiste, genre, état ou prix.' },
  { icon: Disc3, title: 'Donnez une seconde vie à vos disques', text: 'Publiez les vinyles que vous souhaitez vendre.' },
  { icon: Handshake, title: 'Faites une offre', text: 'Échangez avec les vendeurs grâce au système d’offres.' },
]
export default function Home() {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">La marketplace des passionnés</span>
        <h1>Le vinyle a encore de belles histoires.</h1>
        <p>Découvrez, achetez et revendez des disques entre amateurs de musique. Retrouvez les albums qui comptent pour vous.</p>
        <div className="actions"><Link className="button" to="/catalogue">Explorer les vinyles <ArrowRight size={18} /></Link><Link className="button secondary" to="/annonces/nouvelle">Vendre un disque</Link></div>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="sleeve" /><div className="disc" /></div>
    </section>
    <section aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">La musique se partage.</h2><p>Un espace pour les collectionneurs et les curieux.</p></div>
      <div className="feature-grid">{features.map(({ icon: Icon, title, text }) => <article className="feature-card" key={title}><Icon size={28} /><h3>{title}</h3><p>{text}</p></article>)}</div>
    </section>
  </>
}
