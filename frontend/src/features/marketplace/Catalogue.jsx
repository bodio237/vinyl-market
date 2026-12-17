import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Disc3, ChevronLeft, ChevronRight, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { conditions, priceLabel, currentYear } from './recordLabels'
import FavoriteButton from '../account/FavoriteButton'
import './catalogue.css'

const sorts = { newest: 'Plus récents', oldest: 'Plus anciens', price_asc: 'Prix croissant', price_desc: 'Prix décroissant', title_asc: 'Titre A–Z' }
const fields = ['search', 'fullText', 'genre', 'condition', 'year', 'status', 'minPrice', 'maxPrice', 'sort']

export function Cover({ record }) {
  const [failed, setFailed] = useState(false)
  const path = record.coverImage
  const valid = typeof path === 'string' && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(path)
  return <div className="vm-cover">
    {valid && !failed ? <img src={path} alt={'Pochette de ' + record.title} loading="lazy" onError={() => setFailed(true)} /> : <div className="vm-cover-fallback" aria-label="Pochette indisponible"><Disc3 size={76} strokeWidth={1} aria-hidden="true" /><span>VINYLMARKET</span></div>}
    <span className={'vm-status ' + (record.status === 'sold' ? 'sold' : '')}>{record.status === 'sold' ? 'Vendu' : 'Disponible'}</span>
  </div>
}

function FilterForm({ params, onApply, onReset }) {
  const [mode, setMode] = useState(params.has('fullText') ? 'fullText' : 'search')
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const activeCount = fields.filter(field => params.get(field) && !(field === 'sort' && params.get(field) === 'newest')).length
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const field of fields) {
      const value = String(form.get(field) || '').trim()
      if (value) next.set(field, value)
    }
    if (next.has('minPrice') && next.has('maxPrice') && Number(next.get('minPrice')) > Number(next.get('maxPrice'))) {
      setError('Le prix minimum doit être inférieur ou égal au prix maximum.'); return
    }
    setError(''); setExpanded(false); onApply(next)
  }
  return <form className={'vm-filters' + (expanded ? ' vm-filters-open' : '')} onSubmit={submit}>
    <h2><SlidersHorizontal size={19} /> Affiner la recherche</h2>
    <button className="vm-filter-toggle" type="button" aria-expanded={expanded}
      aria-controls="catalogue-filter-fields" onClick={() => setExpanded(value => !value)}>
      <SlidersHorizontal size={19} aria-hidden="true" />
      <span>Filtres de recherche{activeCount > 0 ? ` (${activeCount})` : ''}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    <div className="vm-filter-fields" id="catalogue-filter-fields">
      <label>Rechercher<input name={mode} defaultValue={params.get('search') || params.get('fullText') || ''} placeholder="Album, artiste…" maxLength={100} /></label>
      <label>Mode de recherche<select value={mode} onChange={event => setMode(event.target.value)}><option value="search">Titre ou artiste</option><option value="fullText">Titre, artiste ou description</option></select></label>
      <label>Genre<input name="genre" defaultValue={params.get('genre') || ''} placeholder="Jazz, Rock, Pop…" maxLength={80} /></label>
      <label>État<select name="condition" defaultValue={params.get('condition') || ''}><option value="">Tous les états</option>{Object.entries(conditions).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      <label>Année<input type="number" name="year" min="1900" max={currentYear} step="1" defaultValue={params.get('year') || ''} placeholder="1982" /></label>
      <div className="vm-price-inputs"><label>Prix min (€)<input type="number" name="minPrice" min="0" max="10000" step="0.01" defaultValue={params.get('minPrice') || ''} /></label><label>Prix max (€)<input type="number" name="maxPrice" min="0" max="10000" step="0.01" defaultValue={params.get('maxPrice') || ''} /></label></div>
      <label>Disponibilité<select name="status" defaultValue={params.get('status') || ''}><option value="">Toutes les annonces</option><option value="for_sale">Disponibles</option><option value="sold">Vendues</option></select></label>
      <label>Trier par<select name="sort" defaultValue={params.get('sort') || 'newest'}>{Object.entries(sorts).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      {error && <p className="vm-error" role="alert">{error}</p>}
      <button className="button" type="submit"><Search size={17} /> Appliquer</button>
      <button className="button secondary" type="button" onClick={event => { event.currentTarget.form?.reset(); setMode('search'); setError(''); setExpanded(false); onReset() }}>Réinitialiser</button>
    </div>
  </form>
}

export default function Catalogue() {
  const [params, setParams] = useSearchParams()
  const key = params.toString()
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.get('page'), 10) || 1))
  const [result, setResult] = useState(null)
  const [failure, setFailure] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const source = new URLSearchParams(key)
    const query = new URLSearchParams()
    for (const field of fields) if (source.get(field)) query.set(field, source.get(field))
    if (query.has('search')) query.delete('fullText')
    query.set('page', String(page)); query.set('limit', '12')
    apiRequest('/api/records?' + query, { signal: controller.signal }).then(({ data, headers }) => {
      if (!Array.isArray(data)) throw new Error('Réponse inattendue du catalogue.')
      const total = headers.get('X-Total-Count'), pages = headers.get('X-Total-Pages')
      if (total === null || pages === null) throw new Error('En-têtes de pagination manquants.')
      if (!controller.signal.aborted) setResult({ key, attempt, records: data, total: Number(total), pages: Math.max(1, Number(pages)) })
    }).catch(error => { if (!controller.signal.aborted) setFailure({ key, attempt, message: error.message }) })
    return () => controller.abort()
  }, [key, page, attempt])
  const current = result?.key === key && result?.attempt === attempt ? result : null
  const error = failure?.key === key && failure?.attempt === attempt ? failure.message : null
  function goTo(nextPage) { const next = new URLSearchParams(key); next.set('page', String(nextPage)); setParams(next); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  return <section className="vm-catalogue">
    <header className="vm-heading"><span className="eyebrow">Explorez la collection</span><h1>Le catalogue des vinyles</h1><p>Des disques à découvrir, à collectionner et à faire tourner de nouveau.</p></header>
    <div className="vm-catalogue-layout">
      <FilterForm key={key} params={params} onApply={setParams} onReset={() => setParams(new URLSearchParams())} />
      <div className="vm-results" aria-busy={!current && !error}>
        <div className="vm-results-heading"><h2>{current ? current.total + ' annonce(s)' : 'Les vinyles'}</h2><Link className="button secondary" to="/annonces/nouvelle">Vendre un disque</Link></div>
        {error ? <div className="vm-empty" role="alert"><h3>Impossible de charger le catalogue</h3><p>{error}</p><button className="button secondary" onClick={() => setAttempt(n => n + 1)}>Réessayer</button></div> : !current ? <p className="vm-empty" role="status">Chargement des vinyles…</p> : current.records.length === 0 ? <div className="vm-empty"><Disc3 size={44} /><h3>Aucun vinyle trouvé</h3><p>{page > 1 ? 'Cette page ne contient plus de résultats.' : 'Essayez de modifier vos critères.'}</p><button className="button secondary" onClick={() => setParams(new URLSearchParams())}>Voir tout le catalogue</button></div> : <div className="vm-record-grid">{current.records.map(record => <article className="vm-record-card" key={record._id}><Link className="vm-record-link" to={'/vinyles/' + record._id}><Cover key={record.coverImage || 'none'} record={record} /><div className="vm-record-body"><span className="vm-meta">{record.genre}{record.year ? ' · ' + record.year : ''}</span><h3>{record.title}</h3><p>{record.artist}</p><div className="vm-record-bottom"><strong>{priceLabel(record.price)}</strong><span>{record.condition}</span></div></div></Link><div className="vm-record-favorite"><FavoriteButton id={record._id} /></div></article>)}</div>}
        {current && (current.pages > 1 || page > 1) && <nav className="vm-pagination" aria-label="Pagination"><button className="button secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}><ChevronLeft size={17} /> Précédent</button><span>Page {page} / {current.pages}</span><button className="button secondary" disabled={page >= current.pages} onClick={() => goTo(page + 1)}>Suivant <ChevronRight size={17} /></button></nav>}
      </div>
    </div>
  </section>
}
