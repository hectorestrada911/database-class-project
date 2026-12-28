import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Search, X } from 'lucide-react'
import { still, useDemo } from '../lib/demo'
import { useVerticalPageDrag } from '../lib/drag'
import { searchPeptides, type Peptide } from '../lib/peptides'
import Buy from './Buy'
import Reel from './Reel'

const WAIT = 6000
const canHover = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches
const phoneQuery = typeof matchMedia === 'undefined' ? null : matchMedia('(max-width: 760px)')

/** True at phone width, where the photos are a strip to drag and the search stays folded away. */
function usePhone() {
  return useSyncExternalStore(
    notify => {
      phoneQuery?.addEventListener('change', notify)
      return () => phoneQuery?.removeEventListener('change', notify)
    },
    () => !!phoneQuery?.matches,
  )
}

export default function FieldHero({
  query, setQuery, paused, onDetails,
}: {
  query: string
  setQuery: (value: string) => void
  paused: boolean
  onDetails: () => void
}) {
  const { demo: { lang }, product, update, t } = useDemo()
  const phone = usePhone()
  const hero = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useVerticalPageDrag(list)
  const [held, setHeld] = useState(false)
  const [hover, setHover] = useState(false)
  const [seen, setSeen] = useState(true)
  const [searching, setSearching] = useState(false)
  const [under, setUnder] = useState<Peptide | null>(null)
  const shown = useRef(product)
  const hits = searchPeptides(query)
  const p = hits.includes(product) ? product : hits[0]
  const index = hits.indexOf(p)
  const next = hits[(index + 1) % hits.length]?.id
  const finding = searching || !!query
  // Left alone and on screen, the list walks itself.
  const walking = !still && seen && !paused && !held && !hover && !query && hits.length > 1
  const words = t('Pedir para la clínica, más fácil.', 'An easier order for the clinic.').split(' ')

  function select(item: Peptide) {
    if (item.id !== product.id) update({ active: item.id })
  }

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting))
    io.observe(hero.current!)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (shown.current.id === p?.id) return
    setUnder(shown.current)
    shown.current = p ?? shown.current
    const hide = window.setTimeout(() => setUnder(null), 520)
    return () => clearTimeout(hide)
  }, [p])

  useEffect(() => {
    if (!walking || !next) return
    const id = window.setTimeout(() => update({ active: next }), WAIT)
    return () => clearTimeout(id)
  }, [walking, next, update])

  useLayoutEffect(() => {
    const button = list.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (button && list.current && list.current.scrollWidth > list.current.clientWidth) {
      list.current.scrollLeft = button.offsetLeft - (list.current.clientWidth - button.offsetWidth) / 2
    }
  }, [p, query])

  return (
    <section className="hero" ref={hero} onPointerDown={() => setHeld(true)} onKeyDown={() => setHeld(true)}>
      <h1>
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className="word" style={{ '--i': i } as CSSProperties}>
            <span>{word}{i < words.length - 1 ? '\u00a0' : ''}</span>
          </span>
        ))}
      </h1>
      <p className="lead rise rise-2">{phone
        ? t('Empieza en 10 dosis. Efectivo al recibir.', 'Starts at 10 doses. Cash on delivery.')
        : t('El pedido empieza en 10 dosis y se entrega en clínica. El efectivo se cobra al recibir.',
          'Orders start at 10 doses and are delivered to the clinic. Cash is collected on arrival.')}</p>
      <div className="catalog">
        <div className="picker">
          {(!phone || finding) && <div className="lookup">
            <Search size={19} />
            <input type="search" value={query} autoFocus={phone} aria-label={t('Buscar péptido', 'Search peptides')}
              placeholder={t('Buscar por nombre o alias', 'Search by name or alias')}
              onChange={e => {
                const q = e.target.value
                setQuery(q)
                const results = searchPeptides(q)
                if (results.length && !results.includes(product)) update({ active: results[0].id })
              }}
              onKeyDown={e => { if (e.key === 'Enter' && p) { select(p); e.currentTarget.blur() } }}
            />
            {!phone && query && <button aria-label={t('Borrar', 'Clear')} onClick={() => setQuery('')}><X size={18} /></button>}
          </div>}
          {phone && <button className="find" aria-expanded={finding}
            aria-label={finding ? t('Cerrar búsqueda', 'Close search') : t('Buscar péptido', 'Search peptides')}
            onClick={() => { setQuery(''); setSearching(!finding) }}>
            {finding ? <X size={18} /> : <Search size={18} />}
          </button>}
          <div className="choices no-scrollbar" ref={list}
            onPointerEnter={() => canHover && setHover(true)}
            onPointerLeave={() => canHover && setHover(false)}>
            {hits.map((item, i) => {
              const on = item === p
              return (
                <button key={item.id} className="line" style={{ '--i': i + 3 } as CSSProperties}
                  aria-pressed={on}
                  onPointerMove={e => { if (e.pointerType === 'mouse' && !query) select(item) }}
                  onFocus={() => select(item)}
                  onClick={() => { select(item); onDetails() }}>
                  <span className="field" data-on={on}>
                    {item.name}
                    <span aria-hidden className="field-fill">{item.name}</span>
                    {on && walking &&
                      <span key={item.id} aria-hidden className="fill-across wait" style={{ '--wait': `${WAIT}ms` } as CSSProperties} />}
                  </span>
                  <ArrowRight />
                </button>
              )
            })}
          </div>
        </div>
        {!p ? <div className="panel empty" role="status">
          <h2>{t('Sin resultados', 'No matches')}</h2>
          <button className="secondary" onClick={() => setQuery('')}>{t('Ver todo el catálogo', 'Show all peptides')}</button>
        </div> : <article className="product">
          {phone ? <Reel items={hits} at={index} pick={select} open={onDetails} /> : <div className="photo">
            <button onClick={onDetails} aria-label={t('Ampliar imagen', 'Enlarge image')}>
              {under && <img className="photo-under" src={under.image} alt="" width="636" height="356" />}
              <img key={p.id} className="photo-now" src={p.image} alt={`Pepline · ${p.name}`} width="636" height="356" fetchPriority="high" />
            </button>
            {hits.length > 1 && <div className="arrows">
              <button aria-label={t('Anterior', 'Previous')} onClick={() => select(hits[(index + hits.length - 1) % hits.length])}><ChevronLeft /></button>
              <button aria-label={t('Siguiente', 'Next')} onClick={() => select(hits[(index + 1) % hits.length])}><ChevronRight /></button>
            </div>}
          </div>}
          <div className="product-body" key={p.id}>
            {!phone && <>
              <div className="between row-in" style={{ '--i': 0 } as CSSProperties}>
                <h2>{p.name}</h2><span className="status">{p.category[lang]}</span>
              </div>
              <p className="sub row-in" style={{ '--i': 1 } as CSSProperties}>{p.title[lang]}</p>
            </>}
            <p className="does row-in" style={{ '--i': 2 } as CSSProperties}>{p.does[lang]}</p>
            {!phone && <p className="use row-in" style={{ '--i': 3 } as CSSProperties}>{p.use[lang]}</p>}
            <div className="row-in" style={{ '--i': 4 } as CSSProperties}><Buy p={p} /></div>
            <div className="links row-in" style={{ '--i': 5 } as CSSProperties}>
              <Link className="text-link" to="/chat"><MessageCircle />{t('Preguntar en el chat de demo', 'Ask in the demo chat')}</Link>
              <button className="text-link" onClick={onDetails}>{t('Más información', 'More information')}</button>
            </div>
            <Link className="visit-link" to="/visit"><CalendarDays />{t('Pedir una cita de prueba con Max', 'Request a demo call with Max')}</Link>
          </div>
        </article>}
      </div>
    </section>
  )
}
