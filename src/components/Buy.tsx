import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import { money, still, useDemo } from '../lib/demo'
import { DEFAULT_DOSES, MAX_DOSES, MIN_DOSES, type Peptide } from '../lib/peptides'

/** A number that runs to its new value instead of jumping. */
export function Num({ v, prefix = '' }: { v: number; prefix?: string }) {
  const [shown, setShown] = useState(v)
  const last = useRef(v)
  useEffect(() => {
    const from = last.current
    if (from === v || still) {
      last.current = v
      return setShown(v)
    }
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 500)
      const x = Math.round(from + (v - from) * (1 - Math.pow(1 - p, 3)))
      last.current = x
      setShown(x)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [v])
  return <>{prefix}{shown.toLocaleString('es-MX')}</>
}

const clamp = (n: number) => Math.min(MAX_DOSES, Math.max(MIN_DOSES, Math.round(n) || MIN_DOSES))

/** Dose count from `MIN_DOSES` to `MAX_DOSES`. The field can be typed into; Enter or blur commits. */
export function Doses({ value, change, name }: { value: number; change: (n: number) => void; name: string }) {
  const { t } = useDemo()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = () => {
    const next = clamp(Number(draft))
    setDraft(String(next))
    if (next !== value) change(next)
  }
  return (
    <div className="doses">
      <button type="button" aria-label={`${t('Menos dosis de', 'Fewer doses of')} ${name}`}
        disabled={value <= MIN_DOSES} onClick={() => change(value - 1)}><Minus /></button>
      <label>
        <input inputMode="numeric" value={draft} aria-label={`${t('Dosis de', 'Doses of')} ${name}`}
          onChange={e => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
          onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit() } }} />
        <span>{t('dosis', 'doses')}</span>
      </label>
      <button type="button" aria-label={`${t('Más dosis de', 'More doses of')} ${name}`}
        disabled={value >= MAX_DOSES} onClick={() => change(value + 1)}><Plus /></button>
    </div>
  )
}

/** Price per dose, a starting quantity of 10, and the button that puts this product in the cart. */
export default function Buy({ p }: { p: Peptide }) {
  const { demo, setDoses, t } = useDemo()
  const navigate = useNavigate()
  const inCart = demo.cart[p.id] || 0
  const [doses, setLocal] = useState(inCart || DEFAULT_DOSES)
  useEffect(() => setLocal(inCart || DEFAULT_DOSES), [p.id, inCart])
  const amount = p.price * doses
  const same = inCart === doses
  return (
    <div className="buy">
      <div className="buy-meta">
        <p>
          <strong>{money(p.price)}</strong>
          <span>{t('MXN por dosis · muestra', 'MXN per dose · sample')}</span>
        </p>
        <small>{t(`Desde ${MIN_DOSES} dosis`, `From ${MIN_DOSES} dose`)}</small>
      </div>
      <Doses value={doses} change={setLocal} name={p.name} />
      {same
        ? <Link className="primary" to="/checkout">{t('Ver pedido', 'View order')} · <Num v={amount} prefix="$" /></Link>
        : <button className="primary" onClick={() => { setDoses(p.id, doses); navigate('/checkout') }}>
            {inCart ? t('Actualizar', 'Update') : t('Agregar', 'Add')} · <Num v={amount} prefix="$" />
          </button>}
    </div>
  )
}
