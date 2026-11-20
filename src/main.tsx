import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import Home from './pages/Home'
import Finder from './pages/Finder'
import Today from './pages/Today'
import PipelinePage from './pages/Pipeline'
import ProfilePage from './pages/Profile'
import About from './pages/About'
import Guide from './pages/Guide'
import Blog from './pages/Blog'
import Docs from './pages/Docs'
import ProductDocument from './pages/ProductDocument'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/document" element={<ProductDocument />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="today" element={<Today />} />
          <Route path="find" element={<Finder />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="about" element={<About />} />
          <Route path="guide" element={<Guide />} />
          <Route path="blog" element={<Blog />} />
          <Route path="docs" element={<Docs />} />
        </Route>
      </Routes>
    </HashRouter>
  </StrictMode>,
)
