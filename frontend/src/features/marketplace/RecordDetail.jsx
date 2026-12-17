import { OfferBox } from './Offers'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { Cover } from './Catalogue'
import { priceLabel, conditionLabel } from './recordLabels'
import FavoriteButton from '../account/FavoriteButton'
import ContactSellerButton from '../chat/ContactSellerButton'
import './catalogue.css'

export default function RecordDetail() {
  const { id } = useParams()
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/api/records/' + encodeURIComponent(id), { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ id, attempt, data })
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ id, attempt, error: error.status === 404 ? 'Cette annonce n’est plus disponible.' : error.message })
    })
    return () => controller.abort()
  }, [id, attempt])
  const current = result?.id === id && result?.attempt === attempt ? result : null
  const record = current?.data
  return <section className="vm-detail"><Link className="vm-back" to="/catalogue"><ArrowLeft size={18} /> Retour au catalogue</Link>
    {!current ? <p className="vm-empty" role="status">Chargement de l’annonce…</p> : current.error ? <div className="vm-empty" role="alert"><p>{current.error}</p><button className="button secondary" onClick={() => setAttempt(n => n + 1)}>Réessayer</button></div> : record && <div className="vm-detail-grid"><Cover key={id + ':' + record.coverImage} record={record} /><div className="vm-detail-info"><span className="eyebrow">{record.genre}</span><h1>{record.title}</h1><p className="vm-artist">{record.artist}</p><p className="vm-detail-price">{priceLabel(record.price)}</p><div className="vm-detail-favorite"><FavoriteButton id={record._id} /><ContactSellerButton key={record._id} record={record} /></div><dl><div><dt>État</dt><dd>{conditionLabel(record.condition)}</dd></div><div><dt>Année</dt><dd>{record.year || 'Non renseignée'}</dd></div><div><dt>Disponibilité</dt><dd>{record.status === 'sold' ? 'Vendu' : 'Disponible'}</dd></div>{record.seller?.username && <div><dt>Vendeur</dt><dd>{record.seller.username}</dd></div>}</dl><h2>Description</h2><p className="vm-description">{record.description || 'Aucune description renseignée.'}</p><OfferBox key={record._id} record={record} /></div></div>}
  </section>
}
