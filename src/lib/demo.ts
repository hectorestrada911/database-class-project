import { useOutletContext } from 'react-router-dom'
import { MAX_DOSES, MIN_DOSES, PEPTIDES, type Language, type Peptide } from './peptides'

/** Doses ordered, by product id. */
export type Cart = Record<string, number>
export type Slot = { day: string; time: string }
export type Request = {
  id: string
  kind: 'delivery' | 'visit'
  /** What a delivery carries. Empty for a visit. */
  items: Cart
  /** The product a visit is about. */
  about?: string
  clinic: number
  preferred: Slot
  booked?: Slot
  completed?: boolean
  paid?: boolean
  canceled?: boolean
}
export type Demo = { lang: Language; active: string; cart: Cart; requests: Request[] }
export const initial: Demo = { lang: 'es', active: 'reta', cart: {}, requests: [] }
export const storageKey = 'pepline.demo.v2'
export const clinics = ['Clínica Roma · Av. Ejemplo 24', 'Centro Norte · Calle Demo 15', 'Consultorio Sur · Plaza Sol 8']
export const times = ['09:00', '11:00', '13:00', '15:00', '17:00']
export const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const money = (value: number) => `$${value.toLocaleString('es-MX')}`
export const lines = (cart: Cart) => PEPTIDES.filter(p => cart[p.id] > 0)
export const total = (cart: Cart) => lines(cart).reduce((sum, p) => sum + p.price * cart[p.id], 0)

export function loadDemo(): Demo {
  try {
    const data: Demo = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (data && ['es', 'en'].includes(data.lang) && data.cart && Array.isArray(data.requests)) {
      const cart: Cart = {}
      for (const [id, n] of Object.entries(data.cart)) {
        if (PEPTIDES.some(p => p.id === id) && Number.isFinite(n) && n > 0) {
          cart[id] = Math.min(MAX_DOSES, Math.max(MIN_DOSES, Math.round(n)))
        }
      }
      return { ...data, cart }
    }
  } catch {
    // The demo can also run in memory when browser storage is disabled.
  }
  return initial
}

export function dayKey(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export function slotLabel(slot: Slot, lang: Language) {
  const day = new Date(`${slot.day}T12:00`).toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', {
    weekday: 'short', day: 'numeric', month: 'short',
  })
  return `${day} · ${slot.time}`
}

export function available(requests: Request[], slot: Slot, except?: string) {
  return times.includes(slot.time) && new Date(`${slot.day}T${slot.time}`) > new Date()
    && !requests.some(r => !r.canceled && r.id !== except && r.booked?.day === slot.day && r.booked.time === slot.time)
}

export function nextSlot(requests: Request[]): Slot {
  for (let i = 1; ; i++) {
    const day = dayKey(i)
    const time = times.find(time => available(requests, { day, time }))
    if (time) return { day, time }
  }
}

export type Translate = (es: string, en: string) => string

export function status(r: Request, t: Translate) {
  if (r.canceled) return t('Cancelada', 'Canceled')
  if (r.completed) return r.kind === 'visit' ? t('Cita realizada', 'Visit completed') : t('Entregado', 'Delivered')
  if (r.booked) return t('En agenda', 'Scheduled')
  return t('Por confirmar', 'Awaiting confirmation')
}

/** What happens to a request, in order. Cash is its own step because Max collects it by hand. */
export const steps = (kind: Request['kind'], t: Translate) => kind === 'visit'
  ? [t('Solicitud', 'Request'), t('Confirmada', 'Confirmed'), t('Realizada', 'Done')]
  : [t('Pedido', 'Order'), t('Agenda', 'Schedule'), t('Entrega', 'Delivery'), t('Cobro', 'Cash')]

/** The step of `steps` a request has reached. */
export const stage = (r: Request) => r.paid ? 3 : r.completed ? 2 : r.booked ? 1 : 0

export const useDemo = () => useOutletContext<{
  demo: Demo
  update: (change: Partial<Demo>) => void
  t: Translate
  product: Peptide
  /** Sets the doses of one product in the cart. Zero takes it out. */
  setDoses: (id: string, doses: number) => void
}>()
