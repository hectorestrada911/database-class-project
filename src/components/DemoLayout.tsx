import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutGrid, MessageCircle, Package, Shield, ShoppingBag } from 'lucide-react'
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
  const admin = pathname === '/max' || pathname.startsWith('/max/')
  const nav = [
    { path: '/', title: t('Catálogo', 'Catalog'), icon: LayoutGrid },
    { path: '/chat', title: t('Chat de demo', 'Demo chat'), icon: MessageCircle },
    { path: '/orders', title: t('Mis pedidos', 'My orders'), icon: Package },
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
          <nav aria-label={t('Cliente', 'Customer')}>
            {nav.map(({ path, title, icon: Icon }) => (
              <NavLink end key={path} to={path}><Icon size={20} />{title}</NavLink>
            ))}
          </nav>
          <Link to="/max" className={`preview-admin${admin ? ' on' : ''}`} aria-current={admin ? 'page' : undefined}>
            <Shield size={16} />
            <span>{t('Vista previa de admin', 'Preview admin')}</span>
          </Link>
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
      <Link to="/max" className={`preview-admin preview-admin-phone wrap${admin ? ' on' : ''}`} aria-current={admin ? 'page' : undefined}>
        <Shield size={16} />
        <span>{t('Vista previa de admin', 'Preview admin')}</span>
      </Link>
      {admin && <p className="admin-banner wrap" role="status">{t(
        'Vista previa de admin. En una versión real haría falta iniciar sesión y permisos en el servidor. Ocultar el enlace no protege esta pantalla.',
        'Admin preview. A real version would need sign-in and server-side permissions. Hiding the link does not protect this screen.',
      )}</p>}
      {volatile && <p role="alert" className="wrap warn">{t('El almacenamiento del navegador está bloqueado. Al recargar se pierden los cambios.', 'Browser storage is off. Reloading will clear these changes.')}</p>}
      <main className="wrap" key={pathname}>
        <Outlet context={{ demo, update, t, product, setDoses }} />
      </main>
      <footer className="wrap">
        <Logo />
        <span>{t(
          'Demo local · Imágenes ilustrativas. Sin ventas, citas ni pagos reales. Contacto, descripciones y textos médicos pendientes de Max.',
          'Local demo · Illustrative images. No real sales, appointments, or payments. Contact details, product copy, and medical wording are waiting on Max.',
        )}</span>
      </footer>
    </div>
  )
}
