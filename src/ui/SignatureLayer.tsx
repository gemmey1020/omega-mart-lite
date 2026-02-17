import type { CSSProperties, ReactNode } from 'react'
import type { Theme } from '../config/schema'
import './SignatureLayer.css'

interface SignatureLayerProps {
  theme: Theme
  children: ReactNode
}

type ThemeCssVariables = CSSProperties & Record<`--${string}`, string>

function buildMeshGradient(stops: string[]): string {
  if (stops.length === 0) {
    return 'none'
  }

  const layers = stops.map((stop, index) => {
    const x = (index * 31 + 17) % 100
    const y = (index * 37 + 23) % 100
    return `radial-gradient(circle at ${x}% ${y}%, ${stop} 0%, transparent 68%)`
  })

  return layers.join(', ')
}

export function SignatureLayer({ theme, children }: SignatureLayerProps) {
  const style: ThemeCssVariables = {
    '--theme-background': theme.background,
    '--theme-surface': theme.surface,
    '--theme-text': theme.text,
    '--theme-muted-text': theme.mutedText,
    '--theme-accent': theme.accent,
    '--theme-accent-2': theme.accent2,
    '--theme-mesh-gradient': buildMeshGradient(theme.meshStops),
  }

  return (
    <div className="signature-layer" style={style}>
      <div className="signature-layer__base" />
      {theme.meshStops.length > 0 ? <div className="signature-layer__mesh" /> : null}
      {theme.hudGrid ? <div className="signature-layer__grid" /> : null}
      {theme.noise ? <div className="signature-layer__noise" /> : null}
      <div className="signature-layer__content">{children}</div>
    </div>
  )
}
