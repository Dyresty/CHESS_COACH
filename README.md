# Chess Coach

An Android app (Expo / React Native, in `mobile/`) and a web app that help you get better at chess by training on **your own mistakes**.

Lessons teach chess in general. Your rating drops because of the same few mistakes you make again and again.
Chess Coach imports your chess.com games, finds the moves that cost you, and drills them with spaced repetition
until you stop making them.

## What it does

- **Today's training.** One button, about six minutes: spot what their last move attacks, fix your own mistakes, win free pieces, give checkmate. Missed ones come back at the end and again on later days (FSRS spaced repetition).
- **Gets your chess.com games by itself.** New games are downloaded when the app opens and checked in the background by Stockfish, which runs on the device. Mistakes are tagged by cause and turned into exercises.
- **Explains in words.** "Your knight isn't safe on d5. They take it for free with exd5." See `core/explain.ts`.
- **Game review.** Every move by both sides rated from Brilliant to Blunder, with why it was bad, the better move, and the option to play on from any point.
- **Full games against a bot** with four strengths, hints, take-backs and a blunder guard. Finished games can be reviewed like any other.
- **Warm-up** before playing on chess.com, and **Safe or not?** on moves from your own games.
- **Progress.** Blunders per game, training days, and mistakes by kind with how many are fixed.

Everything runs on your device. Games and progress are stored in the browser's local storage; there is no server.

## Install on your phone

**Android:** download [chess-coach.apk](https://github.com/Dyresty/CHESS_COACH/releases/latest/download/chess-coach.apk)
on your phone and open it (allow installs from your browser when asked). Every push to `main` that touches the app
builds a new APK in GitHub Actions and publishes it as the latest release; new versions install over old ones and keep your data.

**Web:** open the deployed site and use **Add to Home Screen**.

No AI service is involved. Analysis is done by Stockfish, a chess engine that runs on the device, offline.

## Mobile app (`mobile/`)

Expo SDK 58 with Expo Router. Stockfish runs in a hidden WebView (`src/engine/`), fed by an HTML page with the
WebAssembly engine inlined (`scripts/build-engine.mjs`, run on install). Screens live in `src/app/`, the design
rules in [`mobile/DESIGN.md`](mobile/DESIGN.md). Chess logic shared with the web app lives in `core/`.

```bash
cd mobile
npm install
npx expo start          # needs a development build because of the WebView engine
npx expo export -p web  # the same app as a website, handy for checking screens
```

Checkmate, free-piece and threat positions are mined from bot games with Stockfish by `scripts/build-puzzles.ts` (run with `npx tsx scripts/build-puzzles.ts`, about 10 minutes) and proven correct in `test/threats.test.ts`.

## Development

```bash
npm install      # also copies the Stockfish engine into public/engine
npm run dev      # http://localhost:5173
npm test         # analysis tests, run against the real engine in Node
npm run build
```

Code layout:

- `core/analyse.ts` turns a PGN into mistakes using engine evaluations and lichess-style winning chances.
- `core/patterns.ts` names the cause of each mistake from the engine's lines.
- `src/lib/engine.ts` wraps Stockfish in a Web Worker; `test/nodeEngine.ts` runs the same build in Node for tests.
- `core/threats.ts` works out which pieces can really be won, `core/explain.ts` puts moves into words, and `core/plan.ts` builds the training.
- `core/srs.ts` and `core/session.ts` schedule drills and build the daily session.
- `src/screens/` holds the Today, Drill, Play, Mistakes, Progress and Settings screens.

Pushes to `main` run lint, tests and build, then deploy to GitHub Pages.

## Credits

Uses [Stockfish](https://stockfishchess.org/) via [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0),
[chess.js](https://github.com/jhlywa/chess.js), [react-chessboard](https://github.com/Clariity/react-chessboard)
and [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs). Because Stockfish is GPL-3.0, distributing this app
with the engine means following that licence.
