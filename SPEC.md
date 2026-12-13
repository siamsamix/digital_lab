# Digital Lab Simulator: Spec and First Prompt

12 December 2026

## Goal

A desktop web app, similar to Tinkercad in 2D, for building digital logic lab circuits. It is for the author and classmates. Lab experiments 02–08 must work within one week. MUX experiments follow if time allows. Experiment 01 is out of scope.

## Stack and structure

TypeScript, React, Vite, SVG for drawing, Zustand for state, Vitest for tests. No backend. Hosted on GitHub Pages or Netlify.

```
src/
  core/    circuit model, nets, simulator (no React)
  ics/     types, helpers, registry, one file and one test per chip
  ui/      breadboard, wires, parts, inventory
```

## Features

- **Boards:** 830-point breadboards with continuous power rails. Students can add copies, stacked vertically, and wire between them.
- **Parts:** ICs, LEDs, resistors (any value, with quick picks of 220 Ω, 330 Ω, 1 kΩ, 10 kΩ), capacitors, push buttons, switches, DIP switches and a 5 V supply.
- **Wires:** click a start hole, click to add bends, click an end hole. Choice of colour, delete and undo.
- **Buttons:** one clean change per press and release, with no bounce.
- **Simulation:** pause and resume.
- **Saving:** automatic in the browser, plus export and import of a file.

## Chips

| Chip | Function |
| --- | --- |
| 7400, 7402 | NAND, NOR |
| 7404 | NOT |
| 7408, 7432, 7486 | AND, OR, XOR |
| 74283 | 4-bit adder |
| 7485 | 4-bit comparator |
| 7474 | Dual D flip-flop, rising edge |
| 74112 | Dual JK flip-flop, falling edge, active-low preset and clear |
| 74151 | 8-to-1 multiplexer |
| 555 | Timer, astable wiring only |

Take every pinout and truth table from the manufacturer's datasheet.

## Simulation rules

- Connected holes, wires and closed switches form one net.
- The simulator is event-driven with a small delay per gate, so latches and counters work. If a circuit never settles, stop and show a warning.
- Resistors act only as LED limiters, pull-ups, pull-downs or 555 timing parts. Capacitors act only as 555 timing parts or decoupling.
- The 555 works when pin 8 is at 5 V, pin 1 at ground, pin 4 at 5 V, pins 2 and 6 are joined, one resistor runs from 5 V to pin 7, one from pin 7 to pins 2 and 6, and a capacitor from pins 2 and 6 to ground. Frequency is about 1.44 / ((R1 + 2 × R2) × C). Any other wiring shows a clear message.
- The 555 needs information about connected parts, so it has its own definition type. The core must not check for chip numbers.

## Mistakes to show

| Mistake | Response |
| --- | --- |
| IC without power | Chip does nothing and is marked |
| Floating TTL input | Reads HIGH and the pin is highlighted |
| Two outputs, or 5 V and ground, shorted | Error on the affected net |
| LED without a resistor | Warning icon on the LED |

## Schedule

| Day | Finish |
| --- | --- |
| 1 | Breadboards and wires |
| 2 | Nets, power, switches, buttons, LEDs, resistors |
| 3 | Gate chips, then check experiments 02–04 |
| 4 | 74283, 7485, 7474, 74112 |
| 5 | 555 and capacitors, then check experiments 05–08 |
| 6 | Saving, warnings, hosting |
| 7 | Bug fixes, then 74151 |

If behind, cut DIP switches, multiple boards and 7485 first, unless an experiment needs them.

## Done when

One known-correct circuit for each experiment from 02 to 08 can be built in the app and behaves as it does on the real bench. Collect these circuits before day 3.

## First prompt for the coding agent

Save this document as SPEC.md in an empty project folder, then give the agent this prompt.

```
Read SPEC.md. I don't know TypeScript, so explain what you did in plain language and tell me how to check it in the browser.

Set up the project and complete Day 1 only: an SVG 830-point breadboard with snapping holes, the ability to add more boards, and click-to-route wires with colours, delete and undo.

Keep the circuit model in src/core with no React. Write tests for which holes are connected. Run the tests and the build before saying you are done. Commit to git when I confirm it works.

Add these rules to the agent instructions file: adding a chip means adding only its definition and test in src/ics. The UI and core never check for a specific chip number. If either rule cannot be followed, stop and explain why.
```

For each later day, start with: "Read SPEC.md and complete Day N only."
