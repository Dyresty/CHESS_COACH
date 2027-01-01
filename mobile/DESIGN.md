# Chess Coach design notes

For a beginner on a phone, often with two minutes to spare. Every screen answers "what do I do now?" without reading a paragraph.

## Rules

- **One next step.** Each screen has one filled button. In exercises and games it sits at the bottom, in reach of the thumb, and never scrolls away.
- **Show it on the board first.** Arrows, yellow squares and frames carry the meaning; words support them. Red arrow: what went wrong. Green arrow: the better move. Yellow: the last move, or a hint.
- **Plain sentences.** "Your knight isn't safe on d5", not "hanging piece" or an evaluation number. Never notation alone.
- **Explain at the moment of use.** Each exercise introduces itself once, over a real position. There is no long tutorial; How the app works is there for anyone who wants it.
- **Never guess what the bot did.** If it behaves oddly (misses a piece), say so.

## Look

Flat blocks like a printed tournament poster: cobalt, a cool off-white and one signal yellow, with large pieces.

- Cobalt is the brand colour because green and red already mean good and bad moves. Don't use green or red for anything else.
- Yellow is for the one button on a blue area, hints, the last move and trained days.
- Lists of skills and bots use a strip of alternating board squares down the left edge, each holding a piece.
- No gradients, shadows, emoji or stock icon sets.

| Role | Face |
| --- | --- |
| Titles and big numbers | Barlow Condensed Bold |
| Everything else | Barlow 400, 500, 700 |

Condensed titles let a full sentence fit on one or two lines of a phone. Body text is 16, supporting text 14 or 15, nothing below 12.

Colours, including dark mode, are in `src/ui/theme.ts`. Spacing is 4 / 8 / 12 / 20 / 32. Corners are 10 on buttons and cards, 4 on the board.

## Motion and feedback

Pieces slide in 170 ms. A dragged piece is enlarged and rides above the finger. Light tick on a move, a distinct buzz for right and wrong. Nothing else moves.
