export default function JourneyPanel({ title, children, className = '' }) {
  return <section className={`journey-panel ${className}`}><h2>{title}</h2>{children}</section>
}
