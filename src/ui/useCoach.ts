import { useEffect, useState } from 'react'
import { coach, type Coaching } from '../board/coach'
import { GUIDE } from '../data/config'
import type { Game, GameView } from '../engine/game'
import type { Level } from '../engine/level'

/**
 * Help that comes by itself when the player makes no move for a while (SPEC §6.1): first where to look,
 * later the move. Every move, and everything that sets `on` to false, takes it away and starts the wait again.
 */
export function useCoach(on: boolean, level: Level, game: Game, { board, missed }: GameView): Coaching['look'] | Coaching['show'] | null {
  const [help, setHelp] = useState<Coaching['look'] | Coaching['show'] | null>(null)
  useEffect(() => {
    if (!on) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const stop = () => {
      timers.forEach(clearTimeout)
      timers = []
      setHelp(null)
    }
    const start = () => {
      stop()
      if (document.visibilityState !== 'visible') return
      const give = (kind: keyof Coaching) => () => {
        // Not while a finger is halfway a slide.
        if (!game.moving) setHelp(coach(level, game.board)?.[kind] ?? null)
      }
      timers = [setTimeout(give('look'), GUIDE.look), setTimeout(give('show'), GUIDE.help)]
    }
    start()
    document.addEventListener('visibilitychange', start)
    return () => {
      document.removeEventListener('visibilitychange', start)
      stop()
    }
  }, [on, level, game, board, missed])
  return help
}
