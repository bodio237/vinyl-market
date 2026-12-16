import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { useMarketplaceAuth } from '../marketplace/useMarketplaceAuth'
import { chatError, objectId, openChat } from './chat.api'
import './chat.css'

export default function ContactSellerButton({ record }) {
  const { accountId, loading, request } = useMarketplaceAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const sellerId = objectId(record.seller ?? record.sellerId)
  const id = objectId(record)

  async function contact() {
    if (!id || pending.current || loading) return
    if (!accountId) {
      navigate('/connexion', {
        state: { from: location.pathname + location.search }
      })
      return
    }
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const chat = await openChat(request, accountId, id)
      navigate('/messagerie/' + chat.id)
    } catch (failure) {
      setError(chatError(failure, 'create'))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  if (!id || record.status !== 'for_sale' || (sellerId && sellerId === accountId)) return null

  return (
    <div className="chat-contact">
      <button type="button" className="button secondary" onClick={contact}
        disabled={loading || busy}>
        <MessageCircle size={18} aria-hidden="true" />
        {busy ? 'Ouverture...' : 'Contacter le vendeur'}
      </button>
      {error && <span className="chat-error-text" role="alert">{error}</span>}
    </div>
  )
}
