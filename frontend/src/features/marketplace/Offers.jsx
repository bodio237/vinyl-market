import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMarketplaceAuth } from './useMarketplaceAuth'
import { priceLabel } from './recordLabels'
import './offers.css'

const labels = { pending: 'En attente', accepted: 'Acceptée', rejected: 'Refusée' }
function LoginNotice() {
  return <div className="vm-offer-panel"><p>Connectez-vous pour accéder aux offres d’achat.</p><Link className="button secondary" to="/connexion">Se connecter</Link></div>
}
export function OfferBox({ record }) {
  const { accountId, loading } = useMarketplaceAuth()
  if (record.status === 'sold') return <p className="vm-notice">Ce disque a déjà été vendu.</p>
  if (loading) return <p role="status">Vérification de votre session…</p>
  return <OfferBoxContent key={accountId || 'guest'} record={record} />
}
function OfferBoxContent({ record }) {
  const session = useMarketplaceAuth()
  const { request } = session
  const token = session?.token
  const userId = session?.user?._id || session?.user?.id
  const sellerId = record.seller?._id || record.seller?.id || record.seller
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const lock = useRef(false)
  async function submit(event) {
    event.preventDefault()
    if (!token || lock.current || record.status !== 'for_sale' || (userId && userId === sellerId)) return
    const amount = Number(new FormData(event.currentTarget).get('amount'))
    if (!Number.isFinite(amount) || amount < 0.01 || amount > 10000) { setNotice({ error: 'Montant invalide.' }); return }
    lock.current = true; setBusy(true); setNotice(null)
    try {
      await request('/api/records/' + encodeURIComponent(record._id) + '/offers', { method: 'POST', body: { amount } })
      setNotice({ success: 'Votre offre a été envoyée au vendeur.' })
    } catch (error) { setNotice({ error: error.message + ' Consultez Mes offres avant de réessayer.' }) }
    finally { lock.current = false; setBusy(false) }
  }
  if (record.status === 'sold') return <p className="vm-notice">Ce disque a déjà été vendu.</p>
  if (!token) return <LoginNotice />
  if (userId && sellerId === userId) return <p className="vm-notice">Vous ne pouvez pas faire une offre sur votre propre annonce.</p>
  return <div className="vm-offer-panel"><h2>Faire une offre</h2><p>Proposez votre prix au vendeur. Aucun paiement ne sera effectué ici.</p><form onSubmit={submit} className="vm-offer-form"><label>Montant proposé (€)<input name="amount" type="number" min="0.01" max="10000" step="0.01" required defaultValue={record.price} disabled={busy || Boolean(notice?.success)} /></label><button className="button" disabled={busy || Boolean(notice?.success)}>{busy ? 'Envoi…' : 'Envoyer mon offre'}</button></form>{notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'vm-error' : 'vm-offer-success'}>{notice.error || notice.success}</p>}<Link className="vm-back" to="/offres">Voir mes offres</Link></div>
}

function OffersList({ token }) {
  const { request } = useMarketplaceAuth()
  const [tab, setTab] = useState('sent')
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const lock = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    request('/api/offers/' + tab, { signal: controller.signal }).then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Réponse inattendue des offres.')
      if (!controller.signal.aborted) setResult({ tab, version, token, data })
    }).catch(error => { if (!controller.signal.aborted) setResult({ tab, version, token, error: error.message }) })
    return () => controller.abort()
  }, [tab, version, token, request])
  const current = result?.tab === tab && result?.version === version && result?.token === token ? result : null
  function changeTab(next) { setTab(next); setConfirmation(null); setMessage(null) }
  async function decide() {
    if (!confirmation || lock.current || tab !== 'received') return
    const { offer, action } = confirmation
    lock.current = true; setBusy(offer.offerId); setMessage(null); setConfirmation(null)
    try {
      await request('/api/offers/' + encodeURIComponent(offer.offerId) + '/' + action, { method: 'PATCH' })
      setMessage({ success: action === 'accept' ? 'Offre acceptée. Le vinyle est vendu.' : 'Offre refusée.' })
    } catch (error) { setMessage({ error: error.message + ' La liste sera actualisée.' }) }
    finally { lock.current = false; setBusy(null); setVersion(n => n + 1) }
  }
  return <><div className="vm-offer-tabs" aria-label="Type d’offres"><button type="button" className={'button ' + (tab === 'sent' ? '' : 'secondary')} aria-pressed={tab === 'sent'} disabled={Boolean(busy)} onClick={() => changeTab('sent')}>Offres envoyées</button><button type="button" className={'button ' + (tab === 'received' ? '' : 'secondary')} aria-pressed={tab === 'received'} disabled={Boolean(busy)} onClick={() => changeTab('received')}>Offres reçues</button><button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => {setConfirmation(null);setVersion(n => n + 1)}}>Actualiser</button></div>
    {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'vm-error' : 'vm-offer-success'}>{message.error || message.success}</p>}
    {!current ? <p className="vm-empty" role="status">Chargement des offres…</p> : current.error ? <p className="vm-empty" role="alert">{current.error}</p> : current.data.length === 0 ? <div className="vm-empty"><h3>Aucune offre {tab === 'sent' ? 'envoyée' : 'reçue'}</h3><Link className="button secondary" to={tab === 'sent' ? '/catalogue' : '/mes-annonces'}>{tab === 'sent' ? 'Explorer le catalogue' : 'Mes annonces'}</Link></div> : <div className="vm-offer-list">{current.data.map(offer => <article className="vm-offer-panel vm-offer-card" key={offer.offerId}><div><span className={'vm-offer-status status-' + offer.status}>{labels[offer.status] || offer.status}</span><h2>{offer.recordTitle}</h2><Link to={'/vinyles/' + encodeURIComponent(offer.recordId)}>Voir le vinyle</Link><p className="vm-meta">{offer.createdAt ? new Date(offer.createdAt).toLocaleDateString('fr-FR') : ''}</p></div><div><strong className="vm-detail-price">{priceLabel(offer.amount)}</strong>{tab === 'received' && offer.status === 'pending' && <div className="vm-offer-actions"><button className="button" disabled={Boolean(busy)} onClick={() => setConfirmation({ offer, action: 'accept' })}>Accepter</button><button className="button secondary" disabled={Boolean(busy)} onClick={() => setConfirmation({ offer, action: 'reject' })}>Refuser</button></div>}</div>{confirmation?.offer.offerId === offer.offerId && <div className="vm-offer-confirm"><p>{confirmation.action === 'accept' ? 'Confirmer la vente ? Les autres offres en attente seront refusées.' : 'Confirmer le refus de cette offre ?'}</p><div className="vm-offer-actions"><button className="button" onClick={decide}>Confirmer</button><button className="button secondary" onClick={() => setConfirmation(null)}>Annuler</button></div></div>}</article>)}</div>}
  </>
}
export default function Offers() {
  const session = useMarketplaceAuth()
  const token = session?.token
  return <section className="vm-offers"><header className="vm-heading"><span className="eyebrow">Achetez et vendez</span><h1>Mes offres</h1><p>Suivez vos propositions d’achat et vos ventes.</p></header>{session.loading ? <p role="status">Vérification de votre session…</p> : token ? <OffersList key={session?.user?._id || session?.user?.id || 'session'} token={token} /> : <LoginNotice />}</section>
}
