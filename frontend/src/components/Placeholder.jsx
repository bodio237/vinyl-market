import { Link } from 'react-router-dom'
export default function Placeholder({ title, description = 'Cette fonctionnalité sera connectée à l’API pendant le développement de cette page.' }) {
  return <section className="placeholder"><span className="eyebrow">VinylMarket</span><h1>{title}</h1><p>{description}</p><Link className="button secondary" to="/">Retour à l’accueil</Link></section>
}
