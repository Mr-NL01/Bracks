/** Small icons, drawn with the colour of the text around them. */
export const STAR = 'M12 2.6 L14.9 8.6 L21.4 9.5 L16.7 14.1 L17.8 20.7 L12 17.6 L6.2 20.7 L7.3 14.1 L2.6 9.5 L9.1 8.6 Z'

const TEETH = Array.from({ length: 8 }, (_, i) => i * 45)

export function CogIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {TEETH.map((angle) => (
        <path key={angle} d="M12 2.6V6" strokeWidth="4" transform={`rotate(${angle} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="5.4" strokeWidth="3.4" />
    </svg>
  )
}

export function LockIcon() {
  return (
    <svg className="icon lock" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeWidth="2.4" />
      <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function StarIcon() {
  return (
    <svg className="icon star-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} />
    </svg>
  )
}

/** Three stars, the earned ones filled. */
export function SmallStars({ stars }: { stars: number }) {
  return (
    <span className="small-stars">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={i < stars ? 'earned' : undefined}>
          <path d={STAR} />
        </svg>
      ))}
    </span>
  )
}
