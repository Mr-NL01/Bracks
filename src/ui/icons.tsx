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

export function PauseIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5V19M16 5V19" strokeWidth="4.4" strokeLinecap="round" />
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

export function CloseIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7L17 17M17 7L7 17" strokeWidth="2.6" />
    </svg>
  )
}

/** As on an iPhone: a box with an arrow up. */
export function ShareIcon() {
  return (
    <svg className="icon share" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.5 9.5H6V20.5H18V9.5H15.5M12 14.5V3.5M8.5 6.5L12 3L15.5 6.5" strokeWidth="2.2" strokeLinejoin="round" />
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

/** A number of tickets, with the ticket drawn next to it. With `of`: how many there are of what is needed, as 8/10. */
export function Tickets({ count, of, plus = false }: { count: number; of?: number; plus?: boolean }) {
  return (
    <span className="tickets" role="img" aria-label={of === undefined ? `${count} ticket${count === 1 ? '' : 's'}` : `${count} of ${of} tickets`}>
      {plus && '+'}
      {count}
      {of !== undefined && `/${of}`}
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 5.5H21A1.5 1.5 0 0 1 22.5 7V10A2 2 0 0 0 22.5 14V17A1.5 1.5 0 0 1 21 18.5H3A1.5 1.5 0 0 1 1.5 17V14A2 2 0 0 0 1.5 10V7A1.5 1.5 0 0 1 3 5.5Z" />
        <path className="ticket-line" d="M15.5 8V16" />
      </svg>
    </span>
  )
}
