# BAIRD Christmas Pictionary

A Christmas drawing game with a separate word picker for your phone.

## Play online

Open [the drawing page](https://pbaird00.github.io/christmas-pictionary/) on your shared screen and [the word picker](https://pbaird00.github.io/christmas-pictionary/words.html) on your phone. You don't need a local server.

GitHub Actions publishes both pages to GitHub Pages when you push to `main`. The deployment builds with the `/christmas-pictionary/` base path so assets load from the repository's site.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open the local URL shown by Vite. Choose **Pick a word** to open the word picker in a separate tab.

To let phones on the same Wi-Fi open the game:

```sh
npm run dev:network
```

Open the Network URL shown by Vite on your phone, ending in `/words.html` to pick words without showing them on the drawing screen. Keep the dev server running while you play.

## Features

- Draw with a marker, textured crayon, Christmas pattern brush, or eraser.
- Adjust stroke size, color, and opacity.
- Undo, redo, erase the page, or download your drawing as a PNG.
- Start, pause, resume, and reset the drawing timer.
- Spin for a Christmas word on a separate, phone-friendly page.

When you switch tools, the marker starts at 90% opacity and the crayon starts at 80%. You can adjust opacity while you draw.

The word picker includes 540 unique terms. Edit `src/christmas-words.js` to update the list. Each device picks its own words; the pages do not share game state.

## Check changes

Install the test browser once:

```sh
npx playwright install chromium
```

Then run:

```sh
npm run lint
npm run build
npm test
```

The build produces both `dist/index.html` and `dist/words.html`.

## Fonts

Fredoka and Mountains of Christmas are included with their license files in `public/fonts/`.
