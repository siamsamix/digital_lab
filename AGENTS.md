# Agent instructions

Read SPEC.md first. Work on one day at a time ("Read SPEC.md and complete Day N only").
The owner does not know TypeScript: explain what you did in plain language and say how to check it in the browser.
Run `npm test` and `npm run build` before saying you are done. Commit to git only after the owner confirms it works.

## Rules
- Adding a chip means adding only its definition and test in `src/ics/`.
- The UI and core never check for a specific chip number.
- If either rule cannot be followed, stop and explain why.
- `src/core` has no React and no browser code.

Chips in `src/ics` are found automatically (files named like `7400.ts`, one exported ChipDef each), so a new chip needs only its file and test there.

A chip that runs by itself over time (the 555) is a `TimerDef` in `src/ics/types.ts`: it reads its own wiring through `analyze`. The rule still holds: core and ui never check a chip number.

Saved circuits are versioned (`VERSION` in `src/core/save.ts`). Change the format only by adding fields, or bump the version and convert old files in `parseSave`.
