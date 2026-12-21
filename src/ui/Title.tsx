import { useEffect, useRef } from 'react'
import { observeCover } from '../ar/scene'
export function CoverArt() {
  const surface = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (surface.current) return observeCover(surface.current)
  }, [])
  return <canvas aria-hidden="true" ref={surface} className="photo" />
}
export function Title() {
  return (
    <h1 className="title" aria-label="Web Shift">
      <svg viewBox="0 0 424 273" aria-hidden="true">
        <defs>
          <linearGradient id="metal" x1="0" x2=".16" y1="0" y2="1">
            <stop stopColor="#b7ccdc" />
            <stop offset=".34" stopColor="#ffffff" />
            <stop offset=".72" stopColor="#e8eff7" />
            <stop offset="1" stopColor="#8eacbd" />
          </linearGradient>
          <linearGradient id="scarlet" x1=".28" x2=".58" y1="0" y2="1">
            <stop stopColor="#ff7151" />
            <stop offset=".39" stopColor="#fa392f" />
            <stop offset="1" stopColor="#a50522" />
          </linearGradient>
        </defs>
        <g fontFamily="Anton, Impact, sans-serif" fontSize="147" transform="translate(38 0) skewX(-8)">
          <text
            textLength="331"
            lengthAdjust="spacingAndGlyphs"
            y="121"
            stroke="#213549"
            strokeWidth="3"
            transform="translate(-1 3)"
          >
            WEB
          </text>
          <text
            textLength="331"
            lengthAdjust="spacingAndGlyphs"
            y="121"
            fill="url(#metal)"
            stroke="#fff"
            strokeWidth=".31"
          >
            WEB
          </text>
          <text
            textLength="390"
            lengthAdjust="spacingAndGlyphs"
            y="264"
            stroke="#490b16"
            strokeWidth="3"
            transform="translate(-1 3)"
          >
            SHIFT
          </text>
          <text
            textLength="390"
            lengthAdjust="spacingAndGlyphs"
            y="264"
            fill="url(#scarlet)"
            stroke="#fc603f"
            strokeWidth=".31"
          >
            SHIFT
          </text>
        </g>
      </svg>
    </h1>
  )
}
