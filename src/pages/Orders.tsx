import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Banknote, CalendarDays, Check, MapPin, Truck, Video } from 'lucide-react'
import { Num } from '../components/Buy'
import Tracker from '../components/Tracker'
import { available, clinics, lines, money, slotLabel, stage, status, steps, total, useDemo, type Request } from '../lib/demo'
import { peptideById } from '../lib/peptides'
import { Schedule } from './Checkout'
import AdminTabs from '../components/AdminTabs'

function Order({ r, max }: { r: Request; max: boolean }) {
  const { t, update, demo } = useDemo()
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState<'cancel' | 'cash' | null>(null)
  const [slot, setSlot] = useState(r.booked ?? r.preferred)
  const visit = r.kind === 'visit'
  const about = r.about ? peptideById(r.about) : undefined
  const amount = `${money(total(r.items))} MXN`
  const active = !r.completed && !r.canceled
  const { lang } = demo
  function patch(change: Partial<Request>) {
    update({ requests: demo.requests.map(item => item.id === r.id ? { ...item, ...change } : item) })
    setEditing(false)
    setConfirm(null)
  }

  return (
    <article className="panel order stack">
      <div className="between">
        <span className="icon-note">{visit ? <Video /> : <Truck />}{visit ? t('Cita', 'Meeting') : t('Entrega', 'Delivery')} · {r.id}</span>
        <span className={r.canceled ? 'sub' : 'status'}>{status(r, t)}</span>
      </div>
      {!r.canceled && <Tracker labels={steps(r.kind, t)} at={stage(r)} />}
      {visit && about && <div className="order-line">
        <img src={about.image} alt="" />
        <div>{about.name}<small>{about.title[lang]}</small></div>
      </div>}
      {lines(r.items).map(p => (
        <div className="order-line" key={p.id}>
          <img src={p.image} alt="" />
          <div>{p.name} · {r.items[p.id]} {t('dosis', 'doses')}<small>{p.title[lang]}</small></div>
          <span>{money(p.price * r.items[p.id])}</span>
        </div>
      ))}
      <div className="details">
        <p className="icon-note"><MapPin />{visit ? t('Videollamada', 'Video call') : clinics[r.clinic]}{max && t(' · Dra. Vega', ' · Dr. Vega')}</p>
        {!r.canceled && <p className="icon-note"><CalendarDays />
          {r.booked ? t('Confirmado', 'Confirmed') : t('Preferencia', 'Requested')}: {slotLabel(r.booked ?? r.preferred, lang)}
        </p>}
        {!visit && !r.canceled && <div className="between">
          <p className={`icon-note ${r.paid ? 'success' : 'warn'}`}><Banknote />
            {r.paid ? t('Efectivo recibido', 'Cash collected') : t('Efectivo pendiente', 'Cash due')}
          </p>
          <strong>{amount}</strong>
        </div>}
      </div>
      {confirm ? <>
        <p>{confirm === 'cash' ? t(`¿Recibiste los ${amount} en efectivo?`, `Did you collect ${amount} in cash?`) :
          t(`¿Cancelar ${r.id}?`, `Cancel ${r.id}?`)}</p>
        <div className="actions">
          <button className="secondary" onClick={() => setConfirm(null)}>{t('Volver', 'Back')}</button>
          <button className="primary" onClick={() => patch(confirm === 'cash' ? { paid: true } : { canceled: true })}>
            {confirm === 'cash' ? t('Sí, registrar cobro', 'Yes, record cash') : t('Sí, cancelar', 'Yes, cancel')}
          </button>
        </div>
      </> : <>
        {active && max && (!r.booked || editing) && <>
          <Schedule slot={slot} change={setSlot} except={r.id} />
          <button className="primary" disabled={!available(demo.requests, slot, r.id)} onClick={() => patch({ booked: slot })}>
            <CalendarDays />{visit ? t('Confirmar cita', 'Confirm meeting') : t('Programar entrega', 'Schedule delivery')}
          </button>
          {editing && <button onClick={() => { setEditing(false); setSlot(r.booked!) }}>{t('Descartar cambios', 'Discard changes')}</button>}
        </>}
        {active && max && r.booked && !editing && <div className="actions">
          <button className="secondary" onClick={() => setEditing(true)}>{t('Reprogramar', 'Reschedule')}</button>
          <button className="primary" onClick={() => patch({ completed: true })}><Check />
            {visit ? t('Finalizar cita', 'Finish meeting') : t('Marcar entregado', 'Mark delivered')}
          </button>
        </div>}
        {max && r.completed && !r.paid && !visit &&
          <button className="primary" onClick={() => setConfirm('cash')}><Banknote />{t('Registrar efectivo', 'Record cash')}</button>}
        {active && !max && !r.booked && <Link className="primary" to="/max">
          {t('Abrir vista previa de admin', 'Open admin preview')} <ArrowRight />
        </Link>}
        {active && !editing && <button className="cancel" onClick={() => setConfirm('cancel')}>
          {visit ? t('Cancelar cita', 'Cancel meeting') : t('Cancelar pedido', 'Cancel order')}
        </button>}
      </>}
    </article>
  )
}

export default function Orders({ max = false }: { max?: boolean }) {
  const { t, demo, update } = useDemo()
  const [filter, setFilter] = useState('all')
  const [reset, setReset] = useState(false)
  const { requests } = demo
  const open = requests.filter(r => !r.canceled && !r.completed)
  const due = requests.filter(r => r.kind === 'delivery' && !r.canceled && !r.paid)
  const received = requests.filter(r => r.paid)
  const sum = (rs: Request[]) => rs.reduce((value, r) => value + total(r.items), 0)
  const schedule = open.filter(r => r.booked).sort((a, b) =>
    `${a.booked!.day}${a.booked!.time}`.localeCompare(`${b.booked!.day}${b.booked!.time}`))
  const filters = [
    { key: 'all', title: t('Todo', 'All'), rows: requests },
    { key: 'new', title: t('Por confirmar', 'Pending'), rows: open.filter(r => !r.booked) },
    { key: 'booked', title: t('Agenda', 'Schedule'), rows: schedule },
    { key: 'due', title: t('Por cobrar', 'Cash due'), rows: due },
  ]
  const visible = filters.find(f => f.key === filter)!.rows
  return (
    <section className="page records">
      {max && <AdminTabs />}
      <div className="between">
        <h1>{max ? t('Agenda de Max', 'Max’s schedule') : t('Mis pedidos y citas', 'Orders and calls')}</h1>
        {max && <Link className="text-link" to="/max">
          {t('Volver al tablero', 'Back to the dashboard')} <ArrowRight />
        </Link>}
      </div>
      <p className="sub">{max ? t('Vista previa de admin. Agenda la entrega y luego registra el cobro de prueba.', 'Admin preview. Schedule the delivery, then record the demo cash separately.') :
        t('Dra. Vega · Los pedidos y citas de prueba solo se guardan en este navegador.', 'Dr. Vega · Demo orders and calls are saved only in this browser.')}</p>
      {max && <>
        <div className="ledger">
          <div><small>{t('Por cobrar', 'Cash due')} · MXN</small><Num v={sum(due)} prefix="$" /></div>
          <div><small>{t('Cobrado', 'Collected')} · MXN</small><Num v={sum(received)} prefix="$" /></div>
        </div>
        <div className="filters">
          {filters.map(f => <button key={f.key} aria-pressed={f.key === filter} onClick={() => setFilter(f.key)}>
            {f.title} · {f.rows.length}
          </button>)}
        </div>
      </>}
      {!visible.length ? <div className="empty">
        <p>{requests.length ? t('No hay solicitudes en esta vista.', 'No requests in this view.') :
          t('Aún no hay pedidos ni citas de prueba. Empieza en el chat de demo.', 'No demo orders or calls yet. Start in the demo chat.')}</p>
        <Link className="primary" to={requests.length ? '/' : '/chat'}>{requests.length ? t('Ver catálogo', 'View catalog') : t('Abrir chat de demo', 'Open demo chat')}<ArrowRight /></Link>
      </div> : <div className="orders">
        {visible.map(r => <Order key={`${r.id}-${r.booked?.day}-${r.booked?.time}`} r={r} max={max} />)}
      </div>}
      {max && !!requests.length && <div className="reset">
        {reset ? <>
          <p>{t('¿Borrar los pedidos, las citas y los cobros de esta demo?', 'Clear all demo orders, meetings and cash records?')}</p>
          <button className="secondary" onClick={() => setReset(false)}>{t('No', 'No')}</button>
          <button className="secondary" onClick={() => { update({ requests: [] }); setReset(false); setFilter('all') }}>{t('Sí, borrar', 'Yes, clear')}</button>
        </> : <button onClick={() => setReset(true)}>{t('Borrar historial de prueba', 'Clear demo history')}</button>}
      </div>}
    </section>
  )
}
