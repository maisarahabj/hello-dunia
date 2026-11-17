// Placeholder frame only: activity-specific Phaser scenes supply visual interaction.
export default function Phase1Workspace({ children, title = 'Phase 1 · Visual Logic' }) {
  return <section aria-label={title}><h2>{title}</h2>{children}</section>
}
