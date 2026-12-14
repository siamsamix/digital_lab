# Digital Lab Simulator

A 2D breadboard for building digital logic lab circuits in the browser. No server and no account.

## Try it on your computer

You need Node.js 22 (from nodejs.org).

    npm install
    npm run dev        # open the address it prints
    npm test           # runs every check
    npm run build      # makes the finished site in the dist folder

## Saving

The circuit saves itself in this browser a moment after every change, so reloading the page brings it back.
For a copy you can keep or share, open **File**, then **Export file**: you get `circuit.json`. **Import file** loads one back.
If your browser blocks downloads, copy the text in the File box and paste it back later.
Loading a file, or starting a new circuit, can be undone.

**Reset** (next to File) starts everything again from scratch: the circuit, the undo history, the copy saved in the browser and every setting. It asks first, and it cannot be undone.
**New circuit**, in the File box, only clears the board, and that can be undone.

## Putting it online

The site is plain files in `dist`, so any static host works.

**Netlify** (easiest): run `npm run build`, open app.netlify.com/drop, and drag the `dist` folder onto the page.
Or connect the GitHub repository: `netlify.toml` already says what to build.

**GitHub Pages**: push the project to a GitHub repository (branch `main`), then go to
Settings > Pages > Build and deployment > Source: GitHub Actions.
Every push to `main` then runs the tests and publishes the site (`.github/workflows/pages.yml`).
The address is `https://<your-name>.github.io/<repository>/`.

## For the coding agent

Read `SPEC.md` and `AGENTS.md`. Saved files are described in `src/core/save.ts`.

## Zoom

Use the − and + buttons by the toolbar, the `-`, `+` and `0` keys, or hold Ctrl (Cmd on a Mac) and scroll or pinch. Scroll to move around.
