import { NavLink } from 'react-router-dom'
import { useDemo } from '../lib/demo'

/** Switches the admin preview between the sample dashboard and the working schedule. */
export default function AdminTabs() {
  const { t } = useDemo()
  return (
    <nav className="admin-tabs" aria-label={t('Vista previa de admin', 'Admin preview')}>
      <NavLink to="/max" end>{t('Tablero', 'Dashboard')}</NavLink>
      <NavLink to="/max/agenda">{t('Agenda', 'Schedule')}</NavLink>
    </nav>
  )
}
