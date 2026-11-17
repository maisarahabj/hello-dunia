// Scale the supplied SVG as a whole, preserving its root dimensions and aspect ratio.
export default function Art({ src, width, height, naturalWidth = width, alt = '', className = '' }) {
  return <span className={`art ${className}`} style={{ width, height }} aria-hidden={alt ? undefined : true}>
    <img src={src} alt={alt} draggable="false" style={{ transform: `scale(${width / naturalWidth})` }} />
  </span>
}
