import { useEffect, useRef, useState } from 'react'

export function useDesignViewport() {
  const viewport = useRef(null)
  const [stage, setStage] = useState({ scale: 1, width: 1512, height: 982 })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const scale = Math.min(width / 1512, height / 982)
      setStage({ scale, width: width / scale, height: height / scale })
    })
    observer.observe(viewport.current)
    return () => observer.disconnect()
  }, [])
  return { viewport, style: { '--stage-width': `${stage.width}px`, '--stage-height': `${stage.height}px`, '--stage-scale': stage.scale, '--tray-scale': (stage.width - 66) / 1451, '--expanded-tray-scale': (stage.width - 66) / 1462 } }
}
