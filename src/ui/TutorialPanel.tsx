import type { Tutorial } from './useTutorial'

/** What to do now, in the place of the buttons below the board. */
export function TutorialPanel({ tutorial: { step, next }, onSkip }: { tutorial: Tutorial; onSkip?: () => void }) {
  return (
    <section className="tutorial" aria-label="Tutorial">
      <p key={step.text} role="status">
        {step.text}
      </p>
      <div>
        <button type="button" className="tutorial-skip" onClick={onSkip}>
          Skip tutorial
        </button>
        {!step.move && (
          <button type="button" className="game-button main" onClick={next}>
            {step.button ?? 'Next'}
          </button>
        )}
      </div>
    </section>
  )
}
