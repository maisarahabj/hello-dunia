// Shared asset-loading helpers will be added once final PNGs and spritesheets arrive.
export function assetPath(relativePath) {
  return `/assets/${relativePath.replace(/^\/+/, '')}`
}
