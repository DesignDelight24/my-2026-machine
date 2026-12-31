# My 2026 is a PC you can open

![The year in a few seconds: every month adds one part to the PC, until its lights come on in December](media/year.gif)

A personal archive of 2026, built as a 3D model of the PC I put together in November. Turn the year from January to December and every month snaps in one part. Each part is something I made, learned or got wrong, and each one opens.

**Open it:** https://ddsboston.com/pages/dva-my-2026-machine

Made for the DEV New Year Challenge, "Build Your 2026 Archive". The months are a picture of the year, not the days when the parts went in.

## What to try
1. Press *Power on*, then use the slider or the arrow keys.
2. Stop in October. The machine goes dark, like it did for 34 hours. Wake it up.
3. In November, turn the cooler. The AI photo checks had passed it.
4. In December, change the light pattern. SOP, the program that runs my studio, plays the same ones on the real PC.
5. *Build yours*: put your own year in and save it as one file. Nothing leaves your browser.

## Run it
Any static file server works, for example `npx serve .`. The page has nothing to install and uses no library.

After a change in `src/`, run `npm run build`. It writes the list into `index.html` and packs the engine into `dist/machine.js`, the same file that goes into a visitor's saved year.

## Test it
```
npm install
npx playwright install chromium firefox webkit
npm test
```
The tests play the page with real clicks, open a saved year without internet, and run axe on it. `npm run test:others` opens it in Firefox and WebKit.

## How it works
| File | What it does |
|---|---|
| `src/year.json` | the year: month, part, words, links. Everything reads this one file |
| `src/classes.json` | 130 classes with their dates, one light cell each |
| `src/model.js`, `src/geo.js` | build the PC from code, measured from photos and video of the real one |
| `src/engine.js`, `src/shaders.js` | plain WebGL2, about 26,000 triangles. The soft shadows of eight lights sit in a small 3D volume that is worked out again when a part goes in |
| `src/lights.js` | the light patterns |
| `src/page.js` | the class cells, "Ask the year", "Build yours" |
| `snowflake/` | three answers of "Ask the year" come from Snowflake: the query, the result and [how it was checked](snowflake/README.md) |

The picture is drawn only when something changes or moves. Without WebGL2 there are 14 still pictures. Without scripts the whole year is still there as a list. With "reduce motion" on, nothing flies in.

## Not tested, not solved
- Played on five real phones on December 31, 2026: iPhone 17, iPhone 13, Galaxy S25, Pixel 7 and Moto G71. "Save as one file" was not tried on a phone. No real Mac yet, and no iPad.
- A browser tab crashed once during testing. It did not happen again in 60 fresh starts, and the cause is unknown.

## What is new here and what is not
All code in this repository is new. It was started on 2026-12-30, after the challenge opened. The projects the archive shows were made during 2026. They are linked, not copied. No code from other projects is used.

## How it was made
The year, the PC, the film and the final say are Robert McCullock's. Claude Code (Claude Opus 5.6) suggested the idea, wrote the code and ran the tests.
