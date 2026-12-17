import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Disc3, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMarketplaceAuth } from './useMarketplaceAuth'
import { conditions, currentYear, priceLabel } from './recordLabels'
import { Cover } from './Catalogue'
import './catalogue.css'
import './manageRecords.css'


function AuthNotice() {
  return <div className="vm-seller-notice"><p>Connectez-vous pour gérer vos annonces.</p><Link className="button secondary" to="/connexion">Se connecter</Link></div>
}

function useMine(token) {
  const { request } = useMarketplaceAuth()
  const [result, setResult] = useState(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    request('/api/records/mine', { signal: controller.signal }).then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Réponse inattendue de mes annonces.')
      if (!controller.signal.aborted) setResult({ token, version, records: data })
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ token, version, error: error.message })
    })
    return () => controller.abort()
  }, [token, version, request])
  return { current: token && result?.token === token && result?.version === version ? result : null, reload: () => setVersion(n => n + 1) }
}

function CoverPreview({ file, record }) {
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setPreview({ file, url: reader.result })
    reader.readAsDataURL(file)
    return () => { reader.onload = null; if (reader.readyState === FileReader.LOADING) reader.abort() }
  }, [file])
  return file && preview?.file === file ? <img className="vm-seller-preview" src={preview.url} alt="Aperçu de la pochette" /> : record ? <Cover key={record.coverImage || 'none'} record={record} /> : <div className="vm-seller-preview-empty"><Disc3 size={66} strokeWidth={1} /><span>Aucune pochette sélectionnée</span></div>
}

function RecordForm({ token, record }) {
  const { request } = useMarketplaceAuth()
  const editing = Boolean(record)
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const sold = record?.status === 'sold'
  function selectFile(event) {
    const next = event.target.files?.[0] || null
    if (next && (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 5 * 1024 * 1024 || next.size === 0)) {
      event.target.value = ''; setFile(null); setFileError('Choisissez une image JPG, PNG ou WEBP non vide de 5 Mo maximum.'); return
    }
    setFileError(''); setFile(next)
  }
  async function submit(event) {
    event.preventDefault()
    if (!token || sold || saved || fileError || lock.current) return
    const values = new FormData(event.currentTarget)
    const body = Object.fromEntries(['title', 'artist', 'genre', 'condition', 'description'].map(name => [name, String(values.get(name) || '').trim()]))
    body.price = Number(values.get('price'))
    const year = String(values.get('year') || '').trim()
    if (year) body.year = Number(year)
    if (!body.title || !body.artist || !body.genre || !Number.isFinite(body.price) || body.price < 0.01 || body.price > 10000) { setError('Vérifiez les champs obligatoires et le prix.'); return }
    lock.current = true; setBusy(true); setError('')
    try {
      const { data } = await request(editing ? '/api/records/' + encodeURIComponent(record._id) : '/api/records', { method: editing ? 'PATCH' : 'POST', body })
      const id = data?._id || record?._id
      // The record may already be persisted even if the response or cover upload fails.
      setSaved({ id, coverFailed: false })
      if (file && id) {
        const cover = new FormData(); cover.append('cover', file)
        try { await request('/api/records/' + encodeURIComponent(id) + '/cover', { method: 'POST', body: cover }) }
        catch (uploadError) { setSaved({ id, coverFailed: true }); setError('Annonce enregistrée, mais la pochette n’a pas été ajoutée : ' + uploadError.message) }
      } else if (file) { setSaved({ id, coverFailed: true }); setError('Annonce enregistrée. Retrouvez-la dans Mes annonces pour ajouter la pochette.') }
    } catch (requestError) { setError(requestError.message + ' Vérifiez Mes annonces avant de réessayer si la connexion a été interrompue.') }
    finally { lock.current = false; setBusy(false) }
  }
  if (saved && !busy) return <div className="vm-seller-panel" role="status"><h2>{saved.coverFailed ? 'Annonce enregistrée, pochette à vérifier' : 'Annonce enregistrée !'}</h2>{error && <p className="vm-error">{error}</p>}<div className="vm-seller-actions"><Link className="button" to="/mes-annonces">Mes annonces</Link>{saved.id && !saved.coverFailed && <Link className="button secondary" to={'/vinyles/' + saved.id}>Voir l’annonce publique</Link>}</div><p>Pour modifier ou compléter la pochette, retournez dans Mes annonces.</p></div>
  return <form className="vm-seller-form" onSubmit={submit}>
    {!token && <AuthNotice />}
    {sold && <p className="vm-seller-notice">Un disque vendu ne peut plus être modifié.</p>}
    <div className="vm-seller-grid">
      <fieldset className="vm-seller-panel" disabled={busy || sold}>
        <legend>Informations du vinyle</legend>
        <label>Titre de l’album<input name="title" required maxLength={200} defaultValue={record?.title || ''} placeholder="Abbey Road" /></label>
        <label>Artiste<input name="artist" required maxLength={150} defaultValue={record?.artist || ''} placeholder="The Beatles" /></label>
        <div className="vm-seller-fields"><label>Genre<input name="genre" required maxLength={80} defaultValue={record?.genre || ''} placeholder="Rock" /></label><label>Année<input type="number" name="year" min="1900" max={currentYear} step="1" defaultValue={record?.year || ''} required={Boolean(record?.year)} placeholder="1969" /></label></div>
        <div className="vm-seller-fields"><label>État<select name="condition" required defaultValue={record?.condition || ''}><option value="" disabled>Choisir l’état</option>{Object.entries(conditions).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label><label>Prix (€)<input type="number" name="price" required min="0.01" max="10000" step="0.01" defaultValue={record?.price ?? ''} placeholder="30.00" /></label></div>
        <label>Description<textarea name="description" rows={5} maxLength={2000} defaultValue={record?.description || ''} placeholder="État de la pochette, édition, informations utiles…" /></label>
      </fieldset>
      <fieldset className="vm-seller-panel" disabled={busy || sold}><legend>Pochette du disque</legend><CoverPreview file={file} record={record} /><label className="vm-upload-label"><ImagePlus size={20} /> Choisir une image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectFile} /></label><p className="vm-meta">JPG, PNG ou WEBP · 5 Mo maximum. Facultatif.</p>{fileError && <p role="alert" className="vm-error">{fileError}</p>}</fieldset>
    </div>
    {error && <p role="alert" className="vm-error">{error}</p>}
    <div className="vm-seller-actions"><button className="button" type="submit" disabled={!token || busy || sold || Boolean(fileError)}>{busy ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : 'Publier l’annonce'}</button><Link className="button secondary" to="/mes-annonces">Mes annonces</Link><Link className="button secondary" to="/catalogue">Annuler</Link></div>
  </form>
}

export function NewRecord() {
  const { token, accountId, loading } = useMarketplaceAuth()
  if (loading) return <p role="status">Vérification de votre session…</p>
  return <section className="vm-seller"><header className="vm-heading"><span className="eyebrow">Donnez une seconde vie à vos disques</span><h1>Vendre un vinyle</h1><p>Présentez votre disque aux collectionneurs.</p></header><RecordForm key={accountId || 'guest'} token={token} /></section>
}

export function EditRecord() {
  const { accountId, loading } = useMarketplaceAuth()
  if (loading) return <p role="status">Vérification de votre session…</p>
  return <EditRecordContent key={accountId || 'guest'} />
}

function EditRecordContent() {
  const { token } = useMarketplaceAuth()
  const { id } = useParams()
  const { current, reload } = useMine(token)
  const record = current?.records?.find(item => item._id === id)
  return <section className="vm-seller"><Link className="vm-back" to="/mes-annonces"><ArrowLeft size={18} /> Mes annonces</Link><header className="vm-heading"><h1>Modifier une annonce</h1></header>{!token ? <AuthNotice /> : !current ? <p role="status">Chargement…</p> : current.error ? <div role="alert"><p>{current.error}</p><button className="button secondary" onClick={reload}>Réessayer</button></div> : !record ? <p role="alert">Cette annonce ne fait pas partie de vos annonces.</p> : <RecordForm key={id} token={token} record={record} />}</section>
}

export function MyRecords() {
  const { accountId, loading } = useMarketplaceAuth()
  if (loading) return <p role="status">Vérification de votre session…</p>
  return <MyRecordsContent key={accountId || 'guest'} />
}

function MyRecordsContent() {
  const { token, request } = useMarketplaceAuth()
  const { current, reload } = useMine(token)
  const [confirmId, setConfirmId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const lock = useRef(false)
  async function remove(id) {
    if (!token || lock.current) return
    lock.current = true; setBusy(true); setMessage(null)
    try { await request('/api/records/' + encodeURIComponent(id), { method: 'DELETE' }); setMessage({ text: 'Annonce supprimée.' }); reload() }
    catch (error) { setMessage({ error: true, text: error.message }); if (error.status === 404) reload() }
    finally { setConfirmId(null); setBusy(false); lock.current = false }
  }
  return <section className="vm-seller"><header className="vm-heading"><span className="eyebrow">Espace vendeur</span><h1>Mes annonces</h1><p>Retrouvez et gérez les disques que vous avez publiés.</p></header><div className="vm-seller-actions"><Link className="button" to="/annonces/nouvelle"><Plus size={18} /> Nouvelle annonce</Link><Link className="button secondary" to="/offres">Mes offres</Link></div>{message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'vm-error' : 'vm-seller-notice'}>{message.text}</p>}{!token ? <AuthNotice /> : !current ? <p role="status">Chargement…</p> : current.error ? <div role="alert"><p>{current.error}</p><button className="button secondary" onClick={reload}>Réessayer</button></div> : !current.records.length ? <div className="vm-empty"><Disc3 size={42} /><h2>Aucune annonce</h2><p>Publiez votre premier vinyle.</p></div> : <div className="vm-seller-list">{current.records.map(record => <article key={record._id} className="vm-seller-item"><Cover key={record.coverImage || 'none'} record={record} /><div><h2>{record.title}</h2><p>{record.artist} · {priceLabel(record.price)}</p>{record.isHidden && <p>Annonce masquée par la modération.</p>}<p>{record.status === 'sold' ? 'Vendu' : 'Disponible'}</p></div><div className="vm-seller-actions">{!record.isHidden && <Link className="button secondary" to={'/vinyles/' + record._id}>Voir</Link>}{record.status !== 'sold' && <><Link className="button secondary" to={'/annonces/' + record._id + '/modifier'}><Pencil size={16} /> Modifier</Link>{confirmId === record._id ? <><span>Confirmer la suppression ?</span><button className="button" disabled={busy} onClick={() => remove(record._id)}>Confirmer</button><button className="button secondary" disabled={busy} onClick={() => setConfirmId(null)}>Annuler</button></> : <button className="button secondary" disabled={busy} onClick={() => setConfirmId(record._id)}><Trash2 size={16} /> Supprimer</button>}</>}</div></article>)}</div>}</section>
}
