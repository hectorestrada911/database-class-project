import { useLayoutEffect, useRef } from 'react'
import { still, useDemo } from '../lib/demo'
import { useVerticalPageDrag } from '../lib/drag'
import type { Peptide } from '../lib/peptides'

/**
 * The phone's product photos as a strip the finger drags, one product per screen width.
 * Dragging reports the product that lands in view. When the product changes anywhere else,
 * the strip travels to it.
 */
export default function Reel({ items, at, pick, open }: {
  items: Peptide[]
  at: number
  pick: (item: Peptide) => void
  open: () => void
}) {
  const { demo: { lang }, t } = useDemo()
  const strip = useRef<HTMLDivElement>(null)
  useVerticalPageDrag(strip)
  const placed = useRef(false)
  /** The slide the strip is travelling to on its own. The slides it passes are not reported. */
  const bound = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = strip.current
    if (!el || at < 0) return
    const left = at * el.clientWidth
    if (!placed.current) {
      placed.current = true
      el.scrollLeft = left
    } else if (Math.round(el.scrollLeft / el.clientWidth) !== at) {
      bound.current = at
      el.scrollTo({ left, behavior: still ? 'auto' : 'smooth' })
    }
  }, [at, items.length])

  function report() {
    const el = strip.current!
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (bound.current !== null) {
      if (i === bound.current && Math.abs(el.scrollLeft - i * el.clientWidth) < 2) bound.current = null
      return
    }
    if (i !== at && items[i]) pick(items[i])
  }

  // A finger or a wheel takes the strip back from a trip it was making on its own.
  const release = () => { bound.current = null }

  return (
    <div className="reel no-scrollbar" ref={strip} onScroll={report} onPointerDown={release} onWheel={release}>
      {items.map((item, i) => (
        <div className="slide" key={item.id} aria-hidden={i !== at}>
          <button tabIndex={i === at ? 0 : -1}
            aria-label={`${t('Más información de', 'More information on')} ${item.name}`}
            onClick={() => { pick(item); open() }}>
            <img src={item.image} alt="" width="636" height="356"
              loading={i === at ? 'eager' : 'lazy'} fetchPriority={i === at ? 'high' : 'auto'} />
          </button>
          <div className="caption">
            <h2>{item.name}</h2>
            <span className="status">{item.category[lang]}</span>
            <p className="sub">{item.title[lang]}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
