// Vite replaces this public origin at build time; local development uses its proxy.
export function apiUrl(path, base = import.meta.env?.VITE_API_BASE_URL || '') {
  if (!path.startsWith('/api/')) throw new Error('Expected a Hello Dunia API path')
  if (!base) return path
  const url = new URL(base)
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) throw new Error('Invalid VITE_API_BASE_URL: use the backend HTTPS origin')
  return `${url.origin}${path}`
}
