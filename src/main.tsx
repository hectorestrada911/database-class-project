import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import DemoLayout from './components/DemoLayout'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Checkout from './pages/Checkout'
import Orders from './pages/Orders'
import Dashboard from './pages/Dashboard'

// Keep the original class project available without loading its API and PDF tools on phones.
const ProjectRoutes = lazy(() => import('./ProjectRoutes'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route element={<DemoLayout />}>
          <Route index element={<Home />} />
          <Route path="chat" element={<Chat />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="visit" element={<Checkout visit />} />
          <Route path="orders" element={<Orders />} />
          <Route path="max" element={<Dashboard />} />
          <Route path="max/agenda" element={<Orders max />} />
        </Route>
        <Route path="*" element={<Suspense fallback={<p className="p-6" role="status">…</p>}><ProjectRoutes /></Suspense>} />
      </Routes>
    </HashRouter>
  </StrictMode>,
)
