import { Link } from 'react-router-dom'
import { ArrowRight, Banknote, CalendarDays, Package, Truck } from 'lucide-react'
import AdminTabs from '../components/AdminTabs'
import { clinics, dayKey, money, slotLabel, total, useDemo, type Request } from '../lib/demo'
import { PEPTIDES } from '../lib/peptides'

/** Sample figures for panels the demo does not track yet. */
const sampleStock = [18, 26, 14, 31, 12, 22, 9, 16]
const sampleWeek = [2, 3, 1, 4, 2, 0, 1]
const sampleClinics = [6, 3, 2]

const sum = (requests: Request[]) => requests.reduce((value, r) => value + total(r.items), 0)

export default function Dashboard() {
  const { t, demo } = useDemo()
  const { requests, lang } = demo
  const open = requests.filter(r => !r.canceled && !r.completed)
  const pending = open.filter(r => !r.booked)
  const scheduled = open.filter(r => r.booked).sort((a, b) =>
    `${a.booked!.day}${a.booked!.time}`.localeCompare(`${b.booked!.day}${b.booked!.time}`))
  const due = requests.filter(r => r.kind === 'delivery' && !r.canceled && !r.paid)
  const collected = requests.filter(r => r.paid)
  const today = dayKey()
  const todayRows = scheduled.filter(r => r.booked?.day === today)
  const demand = PEPTIDES.map(p => ({
    p,
    doses: requests.filter(r => !r.canceled).reduce((n, r) => n + (r.items[p.id] || 0), 0),
  })).filter(row => row.doses > 0).sort((a, b) => b.doses - a.doses)
  const weekMax = Math.max(...sampleWeek)
  const stockMax = Math.max(...sampleStock)
  const days = lang === 'es' ? ['L', 'M', 'X', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']

  const kpis = [
    { icon: Package, label: t('Por confirmar', 'To confirm'), value: String(pending.length), note: t('Pedidos de prueba en este navegador', 'Demo orders in this browser') },
    { icon: CalendarDays, label: t('En agenda', 'Scheduled'), value: String(scheduled.length), note: t('Entregas y citas confirmadas', 'Confirmed deliveries and calls') },
    { icon: Truck, label: t('Por entregar', 'To deliver'), value: String(open.filter(r => r.kind === 'delivery').length), note: t('Pedidos abiertos', 'Open orders') },
    { icon: Banknote, label: t('Por cobrar', 'Cash due'), value: money(sum(due)), note: t('Efectivo de prueba pendiente', 'Demo cash still open') },
  ]

  return (
    <section className="page dash">
      <AdminTabs />
      <div className="between">
        <h1>{t('Tablero de Max', 'Max’s dashboard')}</h1>
        <Link className="text-link" to="/max/agenda">{t('Abrir la agenda', 'Open the schedule')} <ArrowRight /></Link>
      </div>
      <p className="sub">{t(
        'Vista previa del tablero. Las cifras de arriba salen de los pedidos de prueba de este navegador. Los paneles marcados como muestra solo enseñan cómo se vería el diseño.',
        'Dashboard preview. The figures above come from the demo orders in this browser. Panels marked sample only show how the layout would look.',
      )}</p>

      <div className="dash-kpis">
        {kpis.map(({ icon: Icon, label, value, note }) => (
          <article key={label}>
            <small><Icon />{label}</small>
            <strong>{value}</strong>
            <span>{note}</span>
          </article>
        ))}
      </div>

      <div className="dash-grid">
        <article className="panel">
          <div className="between">
            <h2>{t('Hoy', 'Today')}</h2>
            <span className="live-tag">{t('De esta demo', 'From this demo')}</span>
          </div>
          {todayRows.length ? <ul className="dash-list">
            {todayRows.map(r => (
              <li key={r.id}>
                <div>
                  <strong>{r.id}</strong>
                  <small>{r.kind === 'visit' ? t('Cita', 'Call') : clinics[r.clinic]} · {slotLabel(r.booked!, lang)}</small>
                </div>
                <span>{r.kind === 'visit' ? t('Cita', 'Call') : money(total(r.items))}</span>
              </li>
            ))}
          </ul> : <p className="dash-empty">{t(
            'No hay entregas de prueba confirmadas para hoy. Confírmalas en la agenda.',
            'No demo deliveries are confirmed for today. Confirm them on the schedule.',
          )}</p>}
          <Link className="text-link" to="/max/agenda">{t('Ir a la agenda', 'Go to the schedule')} <ArrowRight /></Link>
        </article>

        <article className="panel">
          <div className="between">
            <h2>{t('Cobrado', 'Collected')}</h2>
            <span className="live-tag">{t('De esta demo', 'From this demo')}</span>
          </div>
          <p className="dash-figure">{money(sum(collected))}<small>MXN</small></p>
          <p className="dash-empty">{t(
            `${collected.length} cobro${collected.length === 1 ? '' : 's'} de prueba registrado${collected.length === 1 ? '' : 's'}.`,
            `${collected.length} demo cash record${collected.length === 1 ? '' : 's'}.`,
          )}</p>
        </article>
      </div>

      <div className="dash-grid">
        <article className="panel">
          <div className="between">
            <h2>{t('Entregas de la semana', 'Deliveries this week')}</h2>
            <span className="sample-tag">{t('Muestra', 'Sample')}</span>
          </div>
          <div className="week" aria-hidden="true">
            {sampleWeek.map((n, i) => (
              <div key={days[i] + i}>
                <i style={{ height: `${Math.max(6, Math.round((n / weekMax) * 88))}px` }} />
                <b>{n}</b>
                <small>{days[i]}</small>
              </div>
            ))}
          </div>
          <p className="dash-empty">{t('Conteo de ejemplo. No sale de pedidos reales.', 'Sample count. It does not come from real orders.')}</p>
        </article>

        <article className="panel">
          <div className="between">
            <h2>{t('Clínicas', 'Clinics')}</h2>
            <span className="sample-tag">{t('Muestra', 'Sample')}</span>
          </div>
          <ul className="dash-list">
            {clinics.map((clinic, i) => (
              <li key={clinic}>
                <div>
                  <strong>{clinic.split(' · ')[0]}</strong>
                  <small>{clinic.split(' · ')[1]}</small>
                </div>
                <span>{sampleClinics[i]} {t('pedidos', 'orders')}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="dash-grid">
        <article className="panel">
          <div className="between">
            <h2>{t('Existencias', 'Stock')}</h2>
            <span className="sample-tag">{t('Muestra', 'Sample')}</span>
          </div>
          <ul className="stock">
            {PEPTIDES.map((p, i) => (
              <li key={p.id}>
                <img src={p.image} alt="" />
                <div>
                  <strong>{p.name}</strong>
                  <i><b style={{ width: `${(sampleStock[i] / stockMax) * 100}%` }} /></i>
                </div>
                <span>{sampleStock[i]}</span>
              </li>
            ))}
          </ul>
          <p className="dash-empty">{t('Unidades de ejemplo. El inventario real lo define Max.', 'Sample units. Max still has to define real stock.')}</p>
        </article>

        <article className="panel">
          <div className="between">
            <h2>{t('Más pedidos', 'Most ordered')}</h2>
            <span className={demand.length ? 'live-tag' : 'sample-tag'}>{demand.length ? t('De esta demo', 'From this demo') : t('Muestra', 'Sample')}</span>
          </div>
          <ul className="dash-list">
            {(demand.length ? demand : PEPTIDES.slice(0, 4).map((p, i) => ({ p, doses: [40, 28, 22, 16][i] }))).slice(0, 5).map(({ p, doses }) => (
              <li key={p.id}>
                <div className="dash-product">
                  <img src={p.image} alt="" />
                  <div>
                    <strong>{p.name}</strong>
                    <small>{doses} {t('dosis', 'doses')}</small>
                  </div>
                </div>
                <span>{doses}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  )
}
