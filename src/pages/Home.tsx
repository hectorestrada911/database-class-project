import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Banknote, CalendarDays, MessageCircle } from 'lucide-react'
import FieldHero from '../components/FieldHero'
import PeptidePanel from '../components/PeptidePanel'
import Tracker from '../components/Tracker'
import { money, still, steps, useDemo } from '../lib/demo'
import { MIN_DOSES, PEPTIDES } from '../lib/peptides'

function Reveal({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(still)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { rootMargin: '0px 0px -12% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return <section ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`}>{children}</section>
}

function useTyped(target: string, ms = 18) {
  const [s, setS] = useState(still ? target : '')
  useEffect(() => {
    if (still) { setS(target); return }
    setS('')
    if (!target) return
    let i = 0
    const t = setInterval(() => {
      i++
      setS(target.slice(0, i))
      if (i >= target.length) clearInterval(t)
    }, ms)
    return () => clearInterval(t)
  }, [target, ms])
  return s
}

function Explainer() {
  const { demo: { lang } } = useDemo()
  const [at, setAt] = useState(0)
  const p = PEPTIDES[at % PEPTIDES.length]
  const text = p.how[lang]
  const typed = useTyped(text)
  const written = typed === text
  useEffect(() => {
    if (!written || still) return
    const id = window.setTimeout(() => setAt(n => n + 1), 2800)
    return () => clearTimeout(id)
  }, [written])
  return (
    <div className="explainer" aria-live="polite">
      <p key={p.id} className="row-in explainer-name">{p.name}<small>{p.title[lang]}</small></p>
      <p className="explainer-copy">
        {typed}
        {!still && <span className={`caret-bar ${written ? 'caret' : ''}`} />}
      </p>
    </div>
  )
}

function Ticket() {
  const { t } = useDemo()
  const labels = steps('delivery', t)
  const [at, setAt] = useState(still ? 3 : 0)
  useEffect(() => {
    if (still) return
    const id = window.setInterval(() => setAt(n => (n + 1) % 4), 2200)
    return () => clearInterval(id)
  }, [])
  const sample = PEPTIDES[0]
  return (
    <article className="ticket">
      <header>
        <span>PL-1001</span>
        <small>{t('Pedido de muestra', 'Sample order')}</small>
      </header>
      <p className="ticket-line">
        <img src={sample.image} alt="" />
        <span>{sample.name}<small>{MIN_DOSES} {t('dosis', 'doses')} · {money(sample.price * MIN_DOSES)}</small></span>
      </p>
      <Tracker labels={labels} at={at} />
      <p className="ticket-cash">{t('Efectivo al recibir', 'Cash on delivery')} · {money(sample.price * MIN_DOSES)} MXN</p>
    </article>
  )
}

function Ticker({ onPick }: { onPick: (id: string) => void }) {
  const { t } = useDemo()
  const lap = { '--lap': `${PEPTIDES.length * 5}s` } as CSSProperties
  return (
    <div className="strip">
      <p>{t('En catálogo', 'In catalog')}</p>
      <div className="ticker" style={lap}>
        <ul>
          {[...PEPTIDES, ...PEPTIDES].map((item, n) => (
            <li key={`${item.id}-${n}`} aria-hidden={n >= PEPTIDES.length}>
              <button tabIndex={n >= PEPTIDES.length ? -1 : 0} onClick={() => onPick(item.id)}>
                {item.name}<span>{money(item.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function Home() {
  const { product, t, demo, update } = useDemo()
  const [query, setQuery] = useState('')
  const [details, setDetails] = useState(false)

  function pick(id: string) {
    setQuery('')
    update({ active: id })
    window.scrollTo(0, 0)
    setDetails(true)
  }

  return (
    <>
      <FieldHero query={query} setQuery={setQuery} paused={details} onDetails={() => setDetails(true)} />
      <Ticker onPick={pick} />

      <Reveal className="band split">
        <div>
          <h2>{t('Qué hace.', 'What it does.')} <em>{t('Cómo actúa.', 'How it works.')}</em></h2>
          <p className="lead">{t(
            'Cada péptido dice qué es, cómo actúa y qué se sabe hoy. Sirve para que el médico pregunte con datos, no con un nombre suelto.',
            'Each peptide says what it is, how it acts, and what is known today. So a doctor can ask with facts, not just a name.',
          )}</p>
          <dl className="stats">
            {[
              [String(PEPTIDES.length), t('péptidos', 'peptides')],
              [String(MIN_DOSES), t('dosis mínimo', 'dose minimum')],
              [t('Efectivo', 'Cash'), t('al recibir', 'on delivery')],
            ].map(([n, label]) => (
              <div key={label}><dd>{n}</dd><dt>{label}</dt></div>
            ))}
          </dl>
        </div>
        <Explainer />
      </Reveal>

      <Reveal className="band split walk">
        <div>
          <h2>{t('Del chat a la entrega.', 'From chat to delivery.')}</h2>
          <p className="lead">{t(
            'Prueba ambos lados del pedido en este dispositivo. Los precios son ficticios y los envases están vacíos.',
            'Try both sides of an order on this device. Prices are fictional and packages are empty.',
          )}</p>
          <div className="steps">
            {[
              { path: '/chat', Icon: MessageCircle, title: t('Escríbele a Max', 'Message Max'),
                body: t(`Pregunta por ${product.name} en el chat de prueba.`, `Ask about ${product.name} in the demo chat.`) },
              { path: '/checkout', Icon: Banknote, title: t('Elige dosis, clínica y horario', 'Choose doses, clinic and time'),
                body: t('Confirma el pedido. El efectivo se paga al recibirlo.', 'Confirm the order. Pay cash on delivery.') },
              { path: '/max', Icon: CalendarDays, title: t('Coordina la entrega como Max', 'Manage delivery as Max'),
                body: t('Aparta el horario y registra la entrega y el cobro.', 'Reserve a slot and record delivery and cash collection.') },
            ].map(({ path, Icon, title, body }) => (
              <Link className="row-link" key={path} to={path}>
                <Icon /><span>{title}<small>{body}</small></span><ArrowRight />
              </Link>
            ))}
          </div>
        </div>
        <Ticket />
      </Reveal>

      <Reveal className="band catalog-list">
        <h2>{t('El catálogo.', 'The catalog.')}</h2>
        <ul className="jobs">
          {PEPTIDES.map((item, i) => (
            <li key={item.id}>
              <button className="job-fade catalog-row row-in" style={{ '--i': i } as CSSProperties} onClick={() => pick(item.id)}>
                <img src={item.image} loading="lazy" alt="" />
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.does[demo.lang]}</small>
                </span>
                <em>{money(item.price)}<small>{t('por dosis', 'per dose')}</small></em>
                <ArrowRight />
              </button>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="band finale">
        <h2>{t('Max está listo.', 'Max is ready.')} <em>{t('Cuando usted lo esté.', 'When you are.')}</em></h2>
        <div className="actions">
          <Link className="primary" to="/chat"><MessageCircle />WhatsApp</Link>
          <Link className="secondary" to="/visit"><CalendarDays />{t('Agendar cita', 'Book a meeting')}</Link>
        </div>
      </Reveal>

      {details && <PeptidePanel onClose={() => setDetails(false)} />}
    </>
  )
}
