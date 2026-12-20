/** Ordered steps of a request. `at` is the step already reached. */
export default function Tracker({ labels, at }: { labels: string[]; at: number }) {
  return (
    <ol className="tracker" style={{ ['--n' as string]: labels.length }}>
      {labels.map((label, i) => (
        <li key={label} data-on={i <= at} aria-current={i === at ? 'step' : undefined}>
          <i />
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}
