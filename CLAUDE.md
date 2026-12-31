# House Divided: notes for Claude

A Civil War strategy game (war room style) played in mobile Safari. Static site: vanilla JS ES modules, no build step, no dependencies. Served by GitHub Pages from `main` (root).

## Layout
- `js/data/`: regions and map links (`regions.js`), real generals and starting armies (`generals.js`), real events by season (`events.js`), the land behind the map (`basemap.js`, made by `tools/basemap.mjs`)
- `js/engine/`: all game rules, no DOM, testable in Node. `rules.js` holds every number. Turn flow in `turn.js` (`createGame`, `endTurn`), player actions in `actions.js`, battles in `battle.js`, computer opponent in `ai.js`.
- `js/ui/`: phone screens (`app.js`), map (`map.js`), How to Play guide (`guide.js`)
- `tests/`: `npm test`. `balance.test.js` runs computer-vs-computer wars.
- `tools/sim.mjs`: `node tools/sim.mjs 300` plays 300 computer-vs-computer wars and prints who wins and when.

## Rules for every change
1. Run `npm test` before every commit; keep it green.
2. Keep How to Play current: any gameplay change updates `js/ui/guide.js` in the same change. Numbers in the guide come from `RULES`; add any new one to `tests/guide.test.js`.
3. Version every release: bump `VERSION` in `js/version.js` and `version.json` (Check for updates reads it), add a `CHANGELOG` line at the top, and update the `?v=` numbers in `index.html` (a test checks they match).
4. New state fields go in `newGame()` in `js/engine/state.js`; `save.js` fills them into old saves.
5. History must be accurate. Anything invented (an outcome that didn't happen) is labeled "What-if". Generals' ratings are the game's judgment.
6. Balance: after changing rules or the AI, run `node tools/sim.mjs 300`. Target: the Union wins most computer-vs-computer wars (about 75 to 90%) and wars last to about season 13 or later. The system has strong feedback loops: change one number at a time.
7. Phone first: check screens at 390px wide.
