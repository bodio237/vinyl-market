import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowUpRight, Disc3, LockKeyhole, MessageCircle,
  Radio, RefreshCw, Send, UserRound, WifiOff
} from 'lucide-react'
import { useMarketplaceAuth } from '../marketplace/useMarketplaceAuth'
import {
  chatDate, chatError, getChat, getMessages, listChats, MAX_MESSAGE_LENGTH,
  mergeMessages, objectId, sendMessage
} from './chat.api'
import { useChatRoom } from './useChatRoom'
import './chat.css'

const connectionText = {
  joining: 'Connexion au chat...',
  live: 'Connecté en temps réel',
  unconfirmed: 'Salle non confirmée — actualisation possible',
  offline: 'Temps réel indisponible — historique accessible'
}

function Retry({ message, onClick }) {
  return (
    <div className="chat-alert" role="alert">
      <p>{message}</p>
      <button className="button secondary" type="button" onClick={onClick}>
        <RefreshCw size={15} aria-hidden="true" /> Réessayer
      </button>
    </div>
  )
}

function ConversationList({ rows, error, loading, onReload }) {
  return (
    <aside className="chat-sidebar" aria-label="Mes conversations">
      <div className="chat-sidebar-heading">
        <h2>Conversations</h2>
        <button type="button" className="chat-icon-button" onClick={onReload}
          aria-label="Actualiser les conversations" title="Actualiser les conversations">
          <RefreshCw size={17} aria-hidden="true" />
        </button>
      </div>
      {loading && <p className="chat-muted" role="status">Chargement...</p>}
      {error && <Retry message={error} onClick={onReload} />}
      {!loading && !error && rows.length === 0 && (
        <div className="chat-list-empty">
          <MessageCircle size={30} aria-hidden="true" />
          <p>Vous n'avez pas encore de conversation.</p>
          <Link to="/catalogue">Explorer le catalogue</Link>
        </div>
      )}
      <div className="chat-list">
        {rows.map(chat => (
          <NavLink key={chat.id} to={'/messagerie/' + chat.id}
            className={({ isActive }) => 'chat-conversation' + (isActive ? ' selected' : '')}
            end>
            <span className="chat-avatar"><UserRound size={20} aria-hidden="true" /></span>
            <span className="chat-conversation-text">
              <strong>{chat.peerName}</strong>
              <span>{chat.recordTitle}</span>
              {chat.lastMessage && <small>{chat.lastMessage}</small>}
            </span>
          </NavLink>
        ))}
      </div>
    </aside>
  )
}

function EmptyConversation() {
  return (
    <div className="chat-empty-thread">
      <div className="chat-empty-icon"><MessageCircle size={42} strokeWidth={1.5} aria-hidden="true" /></div>
      <h2>Vos conversations privées</h2>
      <p>Sélectionnez une conversation ou contactez un vendeur depuis la fiche d'un vinyle.</p>
      <Link to="/catalogue" className="button secondary">Voir le catalogue <ArrowUpRight size={17} /></Link>
    </div>
  )
}

function Message({ message, own, peerName }) {
  return (
    <div className={'chat-message-row' + (own ? ' own' : '')}>
      <div className="chat-message">
        <span className="chat-message-author">{own ? 'Vous' : peerName}</span>
        <p>{message.text}</p>
        <time dateTime={message.createdAt}>{chatDate(message.createdAt)}</time>
      </div>
    </div>
  )
}

function ConversationThread({ chatId, accountId, token, request, onActivity }) {
  const [chatResult, setChatResult] = useState(null)
  const [chatAttempt, setChatAttempt] = useState(0)
  const [historyAttempt, setHistoryAttempt] = useState(0)
  const [messages, setMessages] = useState([])
  const [historyResult, setHistoryResult] = useState(null)
  const [draft, setDraft] = useState('')
  const [sendError, setSendError] = useState('')
  const [sending, setSending] = useState(false)
  const pendingSend = useRef(false)
  const messageArea = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    getChat(request, accountId, chatId, controller.signal).then(chat => {
      if (!controller.signal.aborted) setChatResult({ attempt: chatAttempt, chat })
    }).catch(error => {
      if (!controller.signal.aborted) setChatResult({ attempt: chatAttempt, error: chatError(error) })
    })
    return () => controller.abort()
  }, [accountId, chatId, request, chatAttempt])

  const current = chatResult?.attempt === chatAttempt ? chatResult : null
  const chat = current?.chat
  const authorized = Boolean(chat)

  const refreshHistory = useCallback(() => {
    setHistoryAttempt(value => value + 1)
  }, [])

  useEffect(() => {
    if (!authorized) return
    const controller = new AbortController()
    getMessages(request, chatId, controller.signal).then(rows => {
      if (!controller.signal.aborted) {
        setMessages(previous => mergeMessages(previous, rows))
        setHistoryResult({ attempt: historyAttempt })
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        setHistoryResult({ attempt: historyAttempt, error: chatError(error) })
      }
    })
    return () => controller.abort()
  }, [authorized, request, chatId, historyAttempt])

  const onMessage = useCallback(message => {
    setMessages(previous => mergeMessages(previous, [message]))
    onActivity()
  }, [onActivity])

  const sync = useCallback(() => {
    refreshHistory()
    onActivity()
  }, [refreshHistory, onActivity])

  const socketState = useChatRoom({
    accountId, token, chatId: authorized ? chatId : null, onMessage, onSync: sync
  })

  useEffect(() => {
    const area = messageArea.current
    if (area) area.scrollTop = area.scrollHeight
  }, [messages.length])

  async function submit(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!chat?.canSend || !text || text.length > MAX_MESSAGE_LENGTH || pendingSend.current) return
    pendingSend.current = true
    setSending(true)
    setSendError('')
    try {
      const message = await sendMessage(request, chatId, text)
      // REST and WebSocket can return the same message: merge by persistent ID.
      setMessages(previous => mergeMessages(previous, [message]))
      setDraft('')
      onActivity()
    } catch (error) {
      setSendError(chatError(error))
      refreshHistory()
    } finally {
      pendingSend.current = false
      setSending(false)
    }
  }

  if (!current) return <div className="chat-empty-thread" role="status">Chargement de la conversation...</div>
  if (current.error) return <div className="chat-empty-thread"><Retry message={current.error} onClick={() => setChatAttempt(value => value + 1)} /></div>

  const historyReady = historyResult?.attempt === historyAttempt
  const historyError = historyReady && historyResult.error

  return (
    <section className="chat-thread" aria-label="Conversation privée">
      <header className="chat-thread-header">
        <span className="chat-avatar large"><UserRound size={25} aria-hidden="true" /></span>
        <div className="chat-thread-identification">
          <h2>{chat.peerName}</h2>
          <p><Disc3 size={15} aria-hidden="true" /> {chat.recordTitle}{chat.recordArtist && ' · ' + chat.recordArtist}</p>
          <span className={'chat-connection ' + (socketState === 'live' ? 'live' : '')} role="status">
            {socketState === 'live' ? <Radio size={14} /> : <WifiOff size={14} />}
            {connectionText[socketState]}
          </span>
        </div>
        <button type="button" className="chat-icon-button" onClick={refreshHistory}
          title="Actualiser les messages" aria-label="Actualiser les messages">
          <RefreshCw size={18} />
        </button>
        {chat.recordId && <Link className="chat-record-link" to={'/vinyles/' + chat.recordId}>Voir le vinyle <ArrowUpRight size={15} /></Link>}
      </header>

      <div ref={messageArea} className="chat-message-area" role="log" aria-live="polite" aria-relevant="additions text">
        <div className="chat-privacy"><LockKeyhole size={14} /> Conversation réservée aux participants</div>
        {!historyReady && !messages.length && <p className="chat-muted">Chargement des messages...</p>}
        {historyError && <Retry message={historyError} onClick={refreshHistory} />}
        {historyReady && !historyError && messages.length === 0 && (
          <div className="chat-first-message">
            <MessageCircle size={32} strokeWidth={1.5} />
            <p>Envoyez votre premier message.</p>
          </div>
        )}
        {messages.map(message => (
          <Message key={message.id} message={message} own={message.from === accountId}
            peerName={chat.peerName} />
        ))}
      </div>

      <form className="chat-composer" onSubmit={submit}>
        {sendError && <p className="chat-error-text" role="alert">{sendError}</p>}
        {!chat.canSend && <p className="chat-muted" role="status">Cette conversation est en lecture seule.</p>}
        <label className="chat-composer-label" htmlFor="chat-text">Votre message</label>
        <div className="chat-compose-row">
          <textarea id="chat-text" value={draft} onChange={event => setDraft(event.target.value)}
            placeholder="Écrire un message..." rows={2} maxLength={MAX_MESSAGE_LENGTH}
            disabled={sending || !chat.canSend} />
          <button type="submit" className="button" disabled={sending || !chat.canSend || !draft.trim()}>
            <Send size={17} aria-hidden="true" /> {sending ? 'Envoi...' : 'Envoyer'}
          </button>
        </div>
        <small>{draft.length}/{MAX_MESSAGE_LENGTH}</small>
      </form>
    </section>
  )
}

function ChatWorkspace({ accountId, token, request }) {
  const { id } = useParams()
  const selected = objectId(id)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => setAttempt(value => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    listChats(request, accountId, controller.signal).then(rows => {
      if (!controller.signal.aborted) setResult({ attempt, rows, error: null })
    }).catch(error => {
      if (!controller.signal.aborted) {
        setResult(previous => ({
          attempt, rows: previous?.rows ?? [], error: chatError(error, 'list')
        }))
      }
    })
    return () => controller.abort()
  }, [accountId, request, attempt])

  return (
    <section className="chat-page">
      <header className="chat-page-heading">
        <span className="eyebrow">Mon activité</span>
        <h1>Ma messagerie</h1>
        <p>Échangez en privé au sujet de vos vinyles.</p>
      </header>
      {id && <Link className="chat-mobile-back" to="/messagerie"><ArrowLeft size={17} /> Toutes les conversations</Link>}
      <div className={'chat-layout' + (id ? ' thread-open' : '')}>
        <ConversationList rows={result?.rows ?? []} error={result?.error}
          loading={!result || result.attempt !== attempt} onReload={reload} />
        {id && !selected
          ? <div className="chat-empty-thread" role="alert">Cette adresse de conversation est invalide.</div>
          : selected
            ? <ConversationThread key={selected} chatId={selected} accountId={accountId}
                token={token} request={request} onActivity={reload} />
            : <EmptyConversation />}
      </div>
    </section>
  )
}

export default function ChatPage() {
  const { accountId, token, request } = useMarketplaceAuth()
  const id = objectId(accountId)
  if (!id) return <p role="status">Chargement de votre session...</p>
  return <ChatWorkspace key={id} accountId={id} token={token} request={request} />
}
