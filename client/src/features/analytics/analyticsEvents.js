let revision = 0
export const learningRevision = () => revision
export function notifyLearningChange() {
  revision++
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('hello-dunia:learning-changed'))
}
