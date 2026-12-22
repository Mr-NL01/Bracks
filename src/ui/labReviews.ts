import picks from '../data/picks.json'

/** Votes and notes on pool levels: the ones saved in the project, plus newer ones on this device. */
export type Vote = 'approved' | 'rejected'

export interface Review {
  vote?: Vote
  note?: string
}

export type Reviews = Record<string, Review>

const KEY = 'bracks-lab'

export function loadReviews(): Reviews {
  return { ...(picks as Reviews), ...loadLocal() }
}

function loadLocal(): Reviews {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return typeof data === 'object' && data !== null ? (data as Reviews) : {}
  } catch {
    return {}
  }
}

export function saveReviews(reviews: Reviews): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reviews))
  } catch {
    // Storage blocked or full: the votes still count until the page closes.
  }
}

/** Plain text to paste in a comment. */
export function reviewsAsText(reviews: Reviews): string {
  const block = (title: string, vote: Vote | undefined) => {
    const lines = Object.entries(reviews)
      .filter(([, r]) => r.vote === vote && (vote || r.note?.trim()))
      .map(([id, r]) => `- ${id}${r.note?.trim() ? `: ${r.note.trim()}` : ''}`)
    return lines.length > 0 ? [`${title}:`, ...lines].join('\n') : ''
  }
  const text = [block('Approved', 'approved'), block('Rejected', 'rejected'), block('Notes only', undefined)]
  return text.filter(Boolean).join('\n\n') || 'No picks yet.'
}
