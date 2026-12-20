import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, MessageCircle, X } from 'lucide-react'
import { useDemo } from '../lib/demo'
import Buy from './Buy'

export default function PeptidePanel({ onClose }: { onClose: () => void }) {
  const { product: p, demo: { lang }, t } = useDemo()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const facts = [
    [t('Cómo actúa', 'How it works'), p.how[lang]],
    [t('Para qué se usa', 'What it is used for'), p.use[lang]],
    [t('Qué se sabe', 'What is known'), p.evidence[lang]],
  ] as const
  return (
    <dialog ref={ref} className="sheet-in" aria-labelledby="brief-title" onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <article>
        <button className="close" aria-label={t('Cerrar', 'Close')} onClick={onClose}><X /></button>
        <img src={p.image} alt={`Pepline · ${p.name}`} />
        <div className="product-body">
          <div className="between">
            <h2 id="brief-title">{p.name}</h2>
            <span className="status">{p.category[lang]}</span>
          </div>
          <p className="sub">{p.title[lang]}</p>
          <p className="does">{p.does[lang]}</p>
          <dl className="facts">
            {facts.map(([label, body]) => (
              <div key={label}><dt>{label}</dt><dd>{body}</dd></div>
            ))}
          </dl>
          <Buy p={p} />
          <p className="note">{t(
            'Texto de muestra, pendiente de que Max apruebe las descripciones y el lenguaje médico. Dosis sin definir. Envase ilustrativo, sin producto activo. Esto no sustituye la información para prescribir.',
            'Sample copy, waiting for Max to approve the product descriptions and medical wording. Dose unspecified. Illustrative packaging with no active product. This is not prescribing information.',
          )}</p>
          <div className="actions">
            <Link className="secondary" to="/chat"><MessageCircle />{t('Chat de demo', 'Demo chat')}</Link>
            <Link className="secondary" to="/visit"><CalendarDays />{t('Cita de prueba', 'Demo call')}</Link>
          </div>
        </div>
      </article>
    </dialog>
  )
}
