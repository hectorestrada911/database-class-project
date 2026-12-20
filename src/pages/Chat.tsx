import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarDays, CheckCheck, Send, ShoppingBag } from 'lucide-react'
import { money, still, useDemo } from '../lib/demo'
import { DEFAULT_DOSES, both, type Text } from '../lib/peptides'

type Exchange = { question: Text; reply: Text }

export default function Chat() {
  const { product: p, demo: { lang, cart }, t, setDoses } = useDemo()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Exchange[]>([])
  const [pending, setPending] = useState<Exchange | null>(null)
  const [ready, setReady] = useState(still)
  const [draft, setDraft] = useState('')
  const history = useRef<HTMLDivElement>(null)
  const price = `${money(p.price)} MXN`
  const topics = [
    {
      match: /qu[eé] hace|para qu[eé]|c[oó]mo act[uú]a|what does|how does|what is it/,
      question: both('¿Qué hace exactamente?', 'What does it actually do?'),
      reply: both(p.how.es, p.how.en),
    },
    {
      match: /precio|cu[aá]nto|vale|cost|price|how much/,
      question: both('¿En cuánto sale?', 'How much is it?'),
      reply: both(
        `${price} por dosis. El pedido empieza en ${DEFAULT_DOSES} dosis, o sea ${money(p.price * DEFAULT_DOSES)} MXN, y se puede ajustar.`,
        `${price} per dose. The order starts at ${DEFAULT_DOSES} doses, so ${money(p.price * DEFAULT_DOSES)} MXN, and the quantity can be changed.`,
      ),
    },
    {
      match: /efectivo|pago|paga|cash|pay/,
      question: both('¿Le pago al recibirlo?', 'Can I pay when it arrives?'),
      reply: both('Sí, en efectivo. Si puede, tenga el importe exacto en recepción.', 'Yes, cash is fine. Exact change at the front desk would be great.'),
    },
    {
      match: /entrega|cu[aá]ndo|horario|ma[nñ]ana|hora|when|deliver|time|tomorrow/,
      question: both('¿Cuándo puede pasar?', 'When can you stop by?'),
      reply: both('¿Qué día le queda bien? Deje el horario en el pedido y le confirmo en cuanto revise la ruta.',
        'What day works for you? Pick a time on the order and I’ll confirm once I check my route.'),
    },
    {
      match: /cita|llamada|call|meet/,
      question: both('¿Podemos hablar antes?', 'Can we talk first?'),
      reply: both('Claro. Pida una cita aquí abajo y buscamos un rato para hablar.', 'Sure. Tap the meeting button below and we’ll find a time.'),
    },
  ]
  const opening: Exchange = {
    question: both(`Hola, Max. Soy la Dra. Vega. ¿Me pasa más información de ${p.name}?`, `Hi Max, Dr. Vega here. Could you send me more information on ${p.name}?`),
    reply: both('Hola, doctora. Claro, aquí la tiene.', 'Hi, Dr. Vega. Of course, here you go.'),
  }
  const busy = !ready || !!pending

  function scroll() {
    requestAnimationFrame(() => {
      const el = history.current
      if (el) el.scrollTop = el.scrollHeight
    })
  }

  function send(exchange: Exchange) {
    if (busy) return
    setDraft('')
    if (still) {
      setMessages(prev => [...prev, exchange])
      scroll()
      return
    }
    setPending(exchange)
    scroll()
  }

  useEffect(() => {
    setMessages([])
    setPending(null)
    setReady(still)
    setDraft('')
  }, [p.id])

  useEffect(() => {
    if (ready) return
    const id = window.setTimeout(() => { setReady(true); scroll() }, 1100)
    return () => clearTimeout(id)
  }, [ready, p.id])

  useEffect(() => {
    if (!pending) return
    const id = window.setTimeout(() => {
      setMessages(prev => [...prev, pending])
      setPending(null)
      scroll()
    }, 900)
    return () => clearTimeout(id)
  }, [pending])

  return (
    <section className="page split chat-page">
      <div className="chat-intro">
        <Link className="back" to="/"><ArrowLeft />{t('Catálogo', 'Catalog')}</Link>
        <h1>{t('Chat de demo', 'Demo chat')}</h1>
        <p className="sub">{t('Conversación simulada con Max. No es WhatsApp y no envía mensajes. No escriba datos personales.',
          'A simulated conversation with Max. This is not WhatsApp and nothing is sent. Do not enter personal details.')}</p>
        <img src={p.image} alt={p.name} />
      </div>
      <div className="chat panel">
        <div className="contact">
          <Link to="/" className="mobile-back" aria-label={t('Volver', 'Back')}><ArrowLeft /></Link>
          <span className="avatar">M</span>
          <div>Max · Pepline<small>{t('Chat de demo · No envía mensajes', 'Demo chat · Nothing is sent')}</small></div>
        </div>
        <div className="history" ref={history} role="log" aria-label={t('Chat de demo', 'Demo chat')}>
          <div>
            <p className="bubble mine">{opening.question[lang]} <CheckCheck size={16} /></p>
            {ready && <div className="bubble">{opening.reply[lang]}
              <div className="attachment">
                <img src={p.image} alt="" />
                <strong>{p.name} · {p.title[lang]}</strong>
                <p>{p.does[lang]}</p>
                <small>{p.category[lang]} · {price} {t('por dosis', 'per dose')} · {t('muestra', 'sample')}</small>
              </div>
            </div>}
          </div>
          {messages.map((pair, i) => (
            <div key={i}>
              <p className="bubble mine">{pair.question[lang]} <CheckCheck size={16} /></p>
              <div className="bubble">{pair.reply[lang]}</div>
            </div>
          ))}
          {pending && <p className="bubble mine">{pending.question[lang]} <CheckCheck size={16} /></p>}
          {busy && <p className="bubble typing" aria-label={t('Max está escribiendo', 'Max is typing')}><i /><i /><i /></p>}
        </div>
        <div className="replies no-scrollbar">
          {topics.map(topic => <button key={topic.question.es} disabled={busy} onClick={() => send(topic)}>{topic.question[lang]}</button>)}
        </div>
        <form className="compose" onSubmit={e => {
          e.preventDefault()
          const text = draft.trim()
          if (!text) return
          const topic = topics.find(v => v.match.test(text.toLowerCase()))
          send({ question: both(text, text), reply: topic?.reply ?? both(
            '¿Lo vemos por teléfono? Si prefiere, aquí mismo puede pedir una cita.',
            'Want to go over that by phone? You can request a meeting right here.') })
        }}>
          <input aria-label={t('Mensaje', 'Message')} placeholder={t('Mensaje de prueba', 'Demo message')} value={draft}
            maxLength={350} onChange={e => setDraft(e.target.value)} />
          <button className="primary" disabled={!draft.trim() || busy} aria-label={t('Enviar', 'Send')}><Send /></button>
        </form>
        <div className="actions">
          <button className="primary" onClick={() => { setDoses(p.id, cart[p.id] || DEFAULT_DOSES); navigate('/checkout') }}>
            <ShoppingBag />{t('Hacer pedido', 'Place order')}
          </button>
          <Link className="secondary" to="/visit"><CalendarDays />{t('Cita de prueba', 'Demo call')}</Link>
        </div>
      </div>
    </section>
  )
}
