import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, LayoutGrid, MessageCircle, Package, ShoppingBag } from 'lucide-react'
import { Logo } from './ui'
import { lines, loadDemo, storageKey, type Demo, type Translate } from '../lib/demo'
import { MAX_DOSES, MIN_DOSES, PEPTIDES, peptideById } from '../lib/peptides'
import '../demo.css'

export default function DemoLayout() {
  const [demo, setDemo] = useState(loadDemo)
  const latest = useRef(demo)
  const [volatile, setVolatile] = useState(false)
  const { pathname } = useLocation()
  const t: Translate = (es, en) => demo.lang === 'es' ? es : en
  const product = peptideById(demo.active) ?? PEPTIDES[0]
  const quantity = lines(demo.cart).length
  const nav = [
    { path: '/', title: t('Catálogo', 'Catalog'), icon: LayoutGrid },
    { path: '/chat', title: 'WhatsApp', icon: MessageCircle },
    { path: '/orders', title: t('Mis pedidos', 'My orders'), icon: Package },
    { path: '/max', title: t('Vista de Max', 'Max’s view'), icon: CalendarDays },
  ]

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    document.documentElement.lang = demo.lang
    document.title = `Pepline · ${demo.lang === 'es' ? 'Catálogo de péptidos' : 'Peptide catalog'}`
  }, [demo.lang])
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== storageKey) return
      latest.current = loadDemo()
      setDemo(latest.current)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  // Changes are applied to the newest state, not to the one a caller saw when it rendered.
  // A timer that fires late, like the catalog walking itself, must not undo what happened since.
  const update = useCallback((change: Partial<Demo>) => {
    const next = { ...latest.current, ...change }
    latest.current = next
    setDemo(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setVolatile(true)
    }
  }, [])

  function setDoses(id: string, doses: number) {
    const cart = { ...latest.current.cart }
    if (doses <= 0) delete cart[id]
    else cart[id] = Math.min(MAX_DOSES, Math.max(MIN_DOSES, Math.round(doses)))
    update({ cart, active: id })
  }

  return (
    <div className="demo">
      <header className="top">
        <div className="wrap bar">
          <Link to="/" aria-label="Pepline"><Logo /></Link>
          <span className="demo-tag">Demo</span>
          <nav>
            {nav.map(({ path, title, icon: Icon }) => (
              <NavLink end key={path} to={path}><Icon size={20} />{title}</NavLink>
            ))}
          </nav>
          <div className="languages" role="group" aria-label={t('Idioma', 'Language')}>
            {(['es', 'en'] as const).map(lang => (
              <button key={lang} lang={lang} aria-pressed={demo.lang === lang} aria-label={lang === 'es' ? 'Español' : 'English'}
                onClick={() => update({ lang })}>{lang.toUpperCase()}</button>
            ))}
          </div>
          <Link to="/checkout" className="bag" aria-label={`${t('Carrito', 'Cart')} (${quantity})`}>
            <ShoppingBag size={19} />{quantity > 0 && <b key={quantity} className="pop">{quantity}</b>}
          </Link>
        </div>
      </header>
      {volatile && <p role="alert" className="wrap warn">{t('Almacenamiento bloqueado. Los cambios se perderán al recargar.', 'Storage disabled. Refreshing will clear changes.')}</p>}
      <main className="wrap" key={pathname}>
        <Outlet context={{ demo, update, t, product, setDoses }} />
      </main>
      <footer className="wrap">
        <Logo />
        <span>{t('Demo local · Imágenes ilustrativas. Sin ventas, citas ni pagos reales.', 'Local demo · Illustrative images. No real sales, appointments or payments.')}</span>
      </footer>
    </div>
  )
}
