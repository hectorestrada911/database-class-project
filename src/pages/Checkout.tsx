import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Banknote, CalendarDays, Plus, Trash2 } from 'lucide-react'
import { Doses, Num } from '../components/Buy'
import { available, clinics, dayKey, lines, money, nextSlot, slotLabel, times, total, useDemo, type Request, type Slot } from '../lib/demo'
import { peptideById } from '../lib/peptides'

export function Schedule({ slot, change, except }: { slot: Slot; change: (slot: Slot) => void; except?: string }) {
  const { demo, t } = useDemo()
  return (
    <div className="schedule">
      <label>{t('Fecha', 'Date')}
        <input type="date" value={slot.day} min={dayKey()} required onChange={e => change({ ...slot, day: e.target.value })} />
      </label>
      <label>{t('Hora local', 'Local time')}
        <select value={slot.time} onChange={e => change({ ...slot, time: e.target.value })}>
          {times.map(time => <option key={time} disabled={!available(demo.requests, { day: slot.day, time }, except)}>{time}</option>)}
        </select>
      </label>
      {!available(demo.requests, slot, except) && <small role="alert" className="warn">
        {t('Ese horario no está libre. Elige otra fecha u hora.', 'That time is taken. Pick another date or time.')}
      </small>}
    </div>
  )
}

export default function Checkout({ visit = false }: { visit?: boolean }) {
  const { demo, t, product, update, setDoses } = useDemo()
  const [clinic, setClinic] = useState(0)
  const [slot, setSlot] = useState(() => nextSlot(demo.requests))
  const navigate = useNavigate()
  const products = visit ? [] : lines(demo.cart)
  const about = visit ? (peptideById(product.id) ?? product) : null
  const back = <Link to="/" className="back"><ArrowLeft />{t('Catálogo', 'Catalog')}</Link>

  if (!visit && !products.length) return (
    <section className="page empty">
      <h1>{t('Tu carrito está vacío', 'Your cart is empty')}</h1>
      <Link className="primary" to="/">{t('Explorar catálogo', 'Browse catalog')}<ArrowRight /></Link>
    </section>
  )
  return (
    <section className="page review">
      {back}
      <h1>{visit ? t('Cita de prueba con Max', 'Demo call with Max') : t('Revisa tu pedido', 'Review your order')}</h1>
      <p className="sub">{visit ? t('Simulación de una llamada de 15 minutos. No se agenda una cita real y no es una consulta médica.', 'A simulated 15-minute call. No real appointment is booked, and this is not a medical consultation.') :
        t('Pedido de prueba · Envases vacíos y precios ficticios. La cantidad empieza en 10 y se puede bajar. No hay cobro real.', 'Demo order · Empty packages and fictional prices. Quantity starts at 10 and can be lowered. No real charge.')}</p>
      <form className="split checkout" onSubmit={e => {
        e.preventDefault()
        if (!available(demo.requests, slot)) return
        const request: Request = {
          id: `PL-${1001 + demo.requests.length}`,
          kind: visit ? 'visit' : 'delivery',
          clinic, preferred: slot,
          items: visit ? {} : demo.cart,
          about: visit ? product.id : undefined,
        }
        update({ requests: [request, ...demo.requests], cart: visit ? demo.cart : {} })
        navigate('/orders', { replace: true })
      }}>
        <div>
          {visit && about && <div className="item">
            <img src={about.image} alt="" />
            <div>
              <strong>{about.name}</strong><small>{about.title[demo.lang]}</small>
            </div>
          </div>}
          {products.map(p => (
            <div className="item" key={p.id}>
              <img src={p.image} alt="" />
              <div>
                <strong>{p.name}</strong><small>{p.title[demo.lang]} · {money(p.price)} {t('por dosis', 'per dose')}</small>
                <div className="qty-row">
                  <Doses value={demo.cart[p.id]} name={p.name} change={n => setDoses(p.id, n)} />
                  <button type="button" className="drop" aria-label={`${t('Quitar', 'Remove')} ${p.name}`}
                    onClick={() => setDoses(p.id, 0)}><Trash2 /></button>
                </div>
              </div>
              <strong><Num v={p.price * demo.cart[p.id]} prefix="$" /></strong>
            </div>
          ))}
          {!visit && <Link to="/" className="text-link"><Plus />{t('Agregar otro producto', 'Add another product')}</Link>}
          <label>{t('Clínica de ejemplo', 'Sample clinic')}
            <select value={clinic} onChange={e => setClinic(Number(e.target.value))}>
              {clinics.map((name, index) => <option value={index} key={name}>{name}</option>)}
            </select>
          </label>
          <Schedule slot={slot} change={setSlot} />
        </div>
        <aside className="panel stack">
          <h2>{visit ? t('Videollamada de prueba', 'Demo video call') : t('Efectivo al recibir', 'Cash on delivery')}</h2>
          <p className="icon-note"><CalendarDays />{slot.day && slotLabel(slot, demo.lang)}</p>
          {!visit && <p className="icon-note"><Banknote />{t('Paga al recibir. Sin anticipo.', 'Pay on delivery. No deposit.')}</p>}
          <div className="between price">
            <span>{visit ? t('Costo', 'Cost') : t('Total con entrega', 'Total with delivery')}</span>
            <strong>{visit ? t('Sin costo', 'Free') : <><Num v={total(demo.cart)} prefix="$" /> MXN</>}</strong>
          </div>
          <button type="submit" className="primary" disabled={!available(demo.requests, slot)}>
            {visit ? t('Solicitar cita de prueba', 'Request demo call') : t('Confirmar pedido de prueba', 'Confirm demo order')} <ArrowRight />
          </button>
          <small>{t('En esta demo, Max confirma el horario desde la vista previa de admin.', 'In this demo, Max confirms the time from the admin preview.')}</small>
        </aside>
      </form>
    </section>
  )
}
