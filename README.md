# My 2026 is a PC you can open

A personal archive of 2026, built as a 3D model of the PC I put together in November. Turn the year from January to
December and every month snaps in one part. Each part is something I made, learned or got wrong, and each one opens.

Status: started 2026-12-30 for the DEV New Year Challenge ("Build Your 2026 Archive"). In progress.

## What is new here and what is not
- New: all code in this repository. It was started on 2026-12-30, inside the entry period.
- Not new: the projects the archive shows. They were made during 2026 and are linked, not copied.
- If earlier code of mine or anyone else's is reused, it is listed in this file with its source.

## How it was made
Designed and directed by Robert McCullock. Written with Claude (Anthropic) as coding partner.

## Run it
Any static file server works, for example `npx serve .`, then open the address it prints. Nothing to install, no library.

After a change in `src/`, run `node tools/build.mjs`. It writes the list into `index.html` and packs the engine into `dist/machine.js`, the same file "Save as one file" puts into a visitor's own year.

## How the picture is made
- Plain WebGL2, about 26,000 triangles, 74 KB of script.
- `src/model.js` builds the PC from code, using photos and video of the real one.
- `src/shaders.js` keeps the soft shadows of eight lights in a small 3D volume. It is recomputed on the graphics chip when a part goes in.
- `src/lights.js` holds the light patterns. `src/year.json` holds the year.
- `src/page.js` runs the parts below the machine: the 130 class cells, "Ask the year" and "Build yours".
- Without WebGL2 the page shows 14 still pictures. Without scripts the whole list is still there.
- `tools/` are my own test scripts. They use paths of my PC and need changes to run elsewhere.
