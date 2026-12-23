/** The two styles of step 9 (SPEC §9.1). Colours and fonts are in ui/theme.css, under `data-look`. */
export type Look = 'wood' | 'modern'

/** Height of a digit compared to the font size, to centre numbers (see `baseline`). */
export const DIGIT_HEIGHT: Record<Look, number> = { wood: 0.61, modern: 0.71 }
