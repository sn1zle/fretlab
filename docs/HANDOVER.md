# Fretboard app — handover

Self-contained notes for the next developer or AI agent. Verified against the codebase as of **v46** (2026-11-10). Companion doc for box names: [`docs/box-naming.md`](./box-naming.md).

---

## 1. Project overview

**What it is:** A minimal English-UI fretboard visualizer for **guitar** and **4-string bass**. It shows keys, diatonic degrees/modes, pentatonic boxes, triads, 7th arpeggios, chord grips, a progression builder, and **Solopath** (staircase solo regions across a progression). Owner: **David**.

**Stack**

| Layer | Choice |
|-------|--------|
| Build | Vite  + `@vitejs/plugin-react` |
| UI | React 19 + TypeScript |
| Style | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Fretboard | Inline SVG (`FretboardSVG.tsx`) |
| Theory helpers | Local `musicTheory.ts` (+ `tonal` in deps, used sparingly) |
| Lint | `oxlint` |

**Paths**

| Where | Path |
|-------|------|
| Agent box (canonical worktree) | `/workspace/guitar-fretboard-app` |
| David’s Mac | `/Users/david/guitar-fretboard-app` |
| Mac machineId | `7c88b373-37bb-4c48-b3ee-c63ff1dda52e` |
| Backups | `/workspace/solopath-backup/vNN` |

**Run (dev)**

```bash
cd /Users/david/guitar-fretboard-app   # or /workspace/guitar-fretboard-app
npm install
npm run dev
```

`vite.config.ts` already sets `server.host: '0.0.0.0'` and `port: 5173`. On David’s LAN, iPhone uses **`http://192.168.1.22:5173`**. Prefer not restarting `:5173` unless it is down (HMR is enough after Mac file sync).

**Build**

```bash
npm run build          # tsc -b && vite build → dist/
npm run preview        # optional local preview of dist
```

**Tests** (tsx scripts, not a Jest suite)

```bash
npx tsx scripts/solopathTest.ts      # Solopath, overlays, shapes, bass, remap, …
npx tsx scripts/boxNamingTest.ts     # finger+string box names (A minor reference, etc.)
npx tsx scripts/selectionTest.ts && npx tsx scripts/lickTest.ts && npx tsx scripts/noteStatesTest.ts
npx tsx scripts/songbookTest.ts      # Songbook engine
```

Both should print `ALL … PASSED` / `ALL BOX-NAMING CHECKS PASSED`.

---

## 2. Architecture

### Key files

| File | Role |
|------|------|
| `src/App.tsx` | Top-level UI + persistent state; wires Key/Degree/vis/instrument; computes overlay notes, shapes, Solopath props; progression UI. |
| `src/components/FretboardSVG.tsx` | SVG fretboard, note dots, shape frames, As-mode radio, shape buttons, Solopath drawing/DnD. |
| `src/components/ProgressionChips.tsx` | Draggable progression chord chips (`moveItem` / preview). |
| `src/data/musicTheory.ts` | All music theory + Solopath planning + grips + box naming (~2k lines). **Start here for behaviour changes.** |
| `src/data/reorder.ts` | Pure list helpers: `moveItem`, `remapIndexAfterMove`, `previewOrder`. |
| `src/data/highlightColors.ts` | Notes-field highlight styles (`HIGHLIGHT_WHITE`, 7-slot `HIGHLIGHT_PALETTE`); UI only, no theory (v42). |
| `src/data/selection.ts` | Selection tool geometry (v43): `FretSelection`, `clampSelection`, `selectionFromCells`, `moveSelection`, `resizeSelection` (v44), `selectionHas` (v44), `cellAtPoint`; UI only, no theory. Tests: `npx tsx scripts/selectionTest.ts`. |
| `src/data/lick.ts` | Lick tool (v45): `LickCell {str,fret}`, `sanitizeLick`, `toggleLickCell`, `findLickMatches(cells, tuning)` (same constellation elsewhere: string offset kept, whole-octave pitch shift, fret from each string's open pitch → G→B +1 automatically), `lickKeepSet`; pure geometry on the tuning, no theory. Tests: `npx tsx scripts/lickTest.ts` (David's C-D-F-G control example, bass, fret 0/24 clamps). |
| `src/main.tsx` / `index.css` | Boot + Tailwind entry. |
| `docs/box-naming.md` | Finger+string naming rules (authoritative). |
| `scripts/solopathTest.ts` | Regression suite for theory/Solopath/overlays. |
| `scripts/boxNamingTest.ts` | Box-name regression (A minor + more). |
| `src/data/songbook.ts` | Songbook engine (v47): storage (`songsponge:songbook:v1`), keys, diatonic chords, chord/structure transposition, structure parser, `simplifyStructure`, editor helpers. See `docs/songbook.md`. |
| `src/pages/SongbookPage.tsx` / `src/components/ChartView.tsx` / `src/pages/songbook.css` | Songbook UI, chart renderer (screen / A5 paper / print) and print CSS. |
| `scripts/songbookTest.ts` | Songbook regression (diatonic, transpose, parser, simplify, editor helpers, empty/multi-chord bars, beat hold, storage). |

### Important functions (`musicTheory.ts`)

| Function | Purpose |
|----------|---------|
| `getActiveFretboardView` | Title, focus root, interval map for Key+Degree+visType. |
| `getDegreeSpec` / `DIATONIC_DEGREES` | Per-degree scale, pent, triad, arp, characteristics. |
| `getShapeCells` | CAGED-style boxes (2 NPS pent / 3 NPS scale); octave instances. |
| `coalesceShapeRanges` / `mergeShapeResults` | Merge multi-select frames into continuous outlines. |
| `remapForParallelMode` / `PARALLEL_MODE_REMAP` | Option B: keep focus root, change parent key + degree for a mode. |
| `getDegreeModeColourNotes` | Mode − pent (= usually 2 colour tones). |
| `getPentaOverlayNotes` | Blues only: b3/b5 of focus if not already in pent. |
| `pickModeColourCellsForPentShape` | Colour frets per box (all strings, ≤4-fret rule, ±1 edge). |
| `expandPentRangeForModeShape` | Grow shape frame just enough to cover colour outreach frets. |
| `namePentatonicBox` / `getPentatonicBoxNames` | `<finger><string>` labels. |
| `computeSolopath` / `solopathWindows` / solo override helpers | Staircase regions, pins, drag snap, string sets. |
| `getChordGripCells` / `getExtGripCells` | Guitar voicings (disabled on bass). |

### State persistence

`usePersistentState` in `App.tsx` prefixes keys with **`fretboard:`** and stores JSON in `localStorage`.

| Storage key | Default | Meaning |
|-------------|---------|---------|
| `fretboard:key` | `C` | Parent major key |
| `fretboard:degree` | `I` | Roman degree |
| `fretboard:visType` | `scale` | `scale` \| `pentatonic` \| `triad` \| `arp7` |
| `fretboard:labelMode` | `note` | `note` \| `degree` |
| `fretboard:shapeOnly` | `false` | Plain white dots, no labels/colours |
| `fretboard:showCharacter` | `false`* | Ring character tones (scale view) |
| `fretboard:showAvoid` | `false`* | Dashed ring on avoid tones (scale view) |
| `fretboard:showRoot` | — | **Unused since v42** (Root toggle removed; the root is highlighted via `noteStatesDeg` degree 1) |
| `fretboard:showMode` | `false`† | Mode toggle: mode − pent tones in mode colour |
| `fretboard:showPenta` | `false` | Penta toggle: thin neutral ring on pent notes |
| `fretboard:noteStatesDeg` | `{}` | Notes field (v46): `{ "<degree number 1–7>": "hl" \| "hide" \| "normal" }`, regardless of alteration (3 = 3 or b3, 4 = 4 or #4, 5 = 5 or b5 …). Missing = normal, **except `1` (root): missing = highlight** (v42 seed); `"normal"` is only stored for `1` |
| `fretboard:noteStates` | — | **Removed in v46.** Old semitone-keyed map (v41–v45); if present at load it seeds `noteStatesDeg` once (only while the new key is absent) and is deleted after the new key is written. Mapping 0→1, 1/2→2, 3/4→3, 5/6→4 (6 = the Lydian #4, not b5), 7→5, 8/9→6, 10/11→7; two old keys on one degree: highlight > hide > normal |
| `fretboard:noteColors` | `false` | Notes-field Color toggle: each highlighted note gets its own colour (v42) |
| `fretboard:selection` | `{}` | Selection tool box per instrument: `{ guitar?: {fret,w,str,n} \| null, bass4?: … }` (first fret, width in frets, top string index 0 = highest, string count); clamped to the instrument's strings on read (v43) |
| `fretboard:lick` | `{}` | Lick tool cells per instrument: `{ guitar?: [{str,fret}], bass4?: … }`; off-board / duplicate cells dropped on read (`sanitizeLick`) (v45) |
| `fretboard:pentaOverlay` | `off` | Off / Blues / mode id |
| `fretboard:shapeSelection` | `[]` | Selected shape indices (empty = All) |
| `fretboard:shapeOctaves` | `true` | Show +12 instance of selected boxes |
| `fretboard:instrument` | `guitar` | `guitar` \| `bass4` |
| `fretboard:progression2` | `[]` | Progression chords |
| `fretboard:solopath` | `false` | Solopath toggle |
| `fretboard:solopathDir` | `up` | `up` \| `down` |
| `fretboard:solopathStartFret` | `{up:0,down:12}` | Per-direction start fret |
| `fretboard:solopathRegionOverrides` | guitar store | Manual Solopath box edits (guitar) |
| `fretboard:solopathRegionOverridesBass` | bass store | Same for bass |

Legacy `fretboard:solopathStart` is removed on mount (old index-based start).

\* v36: legacy `fretboard:showTension` (combined toggle) seeds both `showCharacter` and `showAvoid` (true → both on), then is removed on mount.

† v38: the v36/v37 `fretboard:pentaShape` (which showed the mode colour tones) seeds `showMode`, then is removed on mount.

### Instruments / tunings

- **Guitar** `STANDARD_STRINGS`: high→low labels `e B G D A E` (midi 64…40). Grips enabled.
- **Bass** `BASS4_STRINGS`: high→low `G D A E` (midi 43…28), one octave below guitar’s low four. No grips (chord click shows chord tones on the neck).

Add more instruments by extending `INSTRUMENTS` in `musicTheory.ts`.

---

## 3. Feature inventory (current behaviour)

### Layout (v39)

Top to bottom:

1. **Header:** title, mode subtitle + characteristics, Bright → Dark barometer.
2. **Top row (only these):** Instrument (Guitar | Bass) · Key · Degrees (`I … vii°`, moved up from the fretboard card in v39; clicking one clears the progression selection, as before).
3. **Fretboard card:** SVG fretboard (As-mode radio above it only in the Pentatonic view, which is unreachable while the dropdown is hidden), then a compact **tools row** of icon buttons with tooltips (`title` = full name + action, `aria-label` = name):
   - Layers: Mode (solid mode-colour dot) · Character (gold ring) · Avoid (dashed red ring) · Penta (thin zinc-400 ring). (Root button removed in v42.) On = `bg-zinc-800`, off = dimmed icon, unavailable = disabled and faint.
   - Labels: Notes (small eighth-note SVG icon, v41) · Intervals (`1`) · Shape only (three dots).
   - Octave (`8va`, v40): the old `shapeOctaves` toggle (+12 repeat of the selected shapes). Same logic as before: **disabled while no shape is selected** — and with the shape selector hidden (shapes forced to All) it is currently always disabled; it comes alive when the selector is rebuilt. Hidden for Triad / 7th (string-set views) as before.
   - **Select** (v43, dashed-rectangle icon, before Octave): click → drawing mode (pressed); press-drag on the neck draws a box snapped to whole frets × strings (min 1×1, frets 0–24), drawing mode ends on release. Outside the box the neck is dimmed exactly like Solopath (`#09090b` at 60 % through mask `sel-dim-mask`), the box gets a quiet `#a1a1aa` outline (rx 8, Solopath region geometry); notes inside keep all states/layers; **notes outside are not drawn at all** (v44, same as Solopath, which skips the regular note loop and draws only its region cells: the bare neck stays visible under the 60 % dim, no notes, rings, mode colours or highlights outside). **Move:** drag the box (snaps, stays on the board, size kept). **Resize** (v44): bottom-right handle, a small light-grey L corner (`#d4d4d8`, 3 px stroke) with an invisible 44 × 44 SVG-unit hit square (≈ 30 px on a phone) centred on the corner, drawn after the move area so it wins on tiny boxes; `nwse-resize` cursor; snaps to whole frets × strings, top-left corner anchored, min 1 × 1, clamped to fret 24 / last string (`resizeSelection`); handle hidden while drawing. **Clear:** click the Select button again (pressed while a box exists), or Escape. Click while drawing = cancel. Mouse, pen and touch via pointer events + pointer capture; `touch-action: none` on the box / draw layer and the existing non-passive `touchmove` guard stop page scroll while drawing, moving or resizing (on touch the box drags immediately, unlike Solopath's tap-first). **Solopath on:** button disabled ("not available with Solopath"), box not drawn, stored box returns afterwards. **Grips / progression chords:** box still applies (pure visual focus). Persisted per instrument in `fretboard:selection`. Pure maths in `src/data/selection.ts`.
   - **Lick** (v45, four-dot icon, right of Select; small hint text next to it while on): click → Lick mode (pressed). Click any drawn note to pick / unpick it (cell = string + fret); picked notes get a small white badge dot top-right of the dot. With **≥ 2 picked**, `findLickMatches` finds every other place of exactly the same constellation: each note keeps its string offset to the others and its pitch class, the whole lick moves by Δstrings and a whole number of octaves (0 = same pitches on other strings, ±12, ±24 …); each target fret is derived from that string's open pitch, so the G→B major third gives the +1 fret on the far side and nothing else deforms (bass: all fourths, rigid moves). Off-board placements (fret < 0 or > 24) are dropped. Picked notes + all matches stay bright; **all other notes are dimmed** to 20 % (not removed). Each place gets a quiet outline under the notes (picked: solid `#e4e4e7` 55 %; other places: dashed `#a1a1aa` 40 %). Hint text: "Pick 2+ notes" below 2, otherwise "N more places". Control example (C I, picked C A3, D A5, F D3, G D5): 9 other places (A15/17 D15/17, E8/10 A8/10, E20/22 A20/22, D10/12 G10/12, D22/24 G22/24, G5/7 B6/8, G17/19 B18/20, B1/3 e1/3, B13/15 e13/15); G on low E fret 3 stays dimmed. **Clear:** click Lick again or Escape (Escape clears the lick first when Lick is on, the box only when Lick is off). Unpicking the last note keeps Lick mode on. **Hidden notes** (Notes field) are not drawn → not clickable; highlight colours render normally on bright and dimmed notes. **Solopath on:** disabled ("not available with Solopath"); **grip / progression chord shown:** disabled (other pitches are drawn); stored cells return afterwards. **With a Select box:** matches are computed on the whole neck, but the box still hides notes outside it; outlines only for places reaching into the box. While Lick is on the box is passive (no move / resize, handle hidden) so clicks reach the notes; the Select button still draws / clears a box (its draw layer then takes the clicks, Lick button cancels drawing). Persisted per instrument in `fretboard:lick`.
   - **Side dots** (v40) under the SVG neck: small zinc dots (`#71717a`, r 2.5, 80 %) at `boardY + boardH + 25` (11 below the neck edge), at frets 3 5 7 9 15 17 19 21, pairs (±5) at 12 and 24, centred on `cx(fret)`. Always on, guitar and bass. Face inlays unchanged. With Solopath the fret numbers move below them (`boardY + boardH + 44`; SVG height `H` +10 in Solopath).
   - **Notes field** (v41, last item of the tools row; built in `App.tsx`, passed as `toolsExtra`): the current view's notes (names or intervals per `labelMode`; root bold, notes that differ from major on zinc-800 as before). Click cycles **Normal → Highlight → Hide → Normal**. Highlight = coloured dot (v42, see below; was a halo in v41); Hide = pitch not drawn at all, layers included (chip: struck through, dim). Applies in Shape only too. State persists per **degree number 1–7** (v46, `fretboard:noteStatesDeg`, logic in `src/data/noteStates.ts`; number = digits of the interval label, so it works for all seven modes): Key and Degree changes keep it, e.g. 1/3/5 highlighted in Ionian → 1/b3/5 in Dorian, 4 hidden → #4 hidden in Lydian, 5 → b5 in Locrian. Penta / Triad / 7th filters still use the current degree's offsets but set and compare (pressed state) per degree number; pressing an active filter again sets every degree to normal, root included, as before. Color palette slot = degree number − 1 (1 = white … 7). Tests: `npx tsx scripts/noteStatesTest.ts`.
     - **v42 highlight = coloured dot** (no halo): Color off → every highlighted note is drawn like the old Root dot (fill `#e4e4e7`, stroke `#ffffff` 2 px, label `#090a0f` bold). Color on (`fretboard:noteColors`, conic-gradient icon after the filters) → colour by **slot in the note list** (1st = root white, then red `#f87171`, amber `#fbbf24`, green `#4ade80`, sky `#38bdf8`, violet `#a78bfa`, fuchsia `#e879f9`; dark labels) — palette in `src/data/highlightColors.ts`, deliberately not `MODE_COLOUR_FILL`. Highlight fill wins over the Mode fill; Character / Avoid / Penta rings stay outside. Note buttons show the same fill when highlighted. Shape only: highlighted dots take their fill; a white highlight gets a dark centre dot so it stands out from the plain white dots. Under Solopath / grips / progression chords nothing is highlighted (so no white root there either).
     - Quick filters **Penta · Triad · 7th** (degree's `pentatonicOffsets` / `triadOffsets` / `arp7Offsets`): notes outside → Hide; notes inside that were hidden → Normal; highlighted notes inside stay highlighted. Button looks pressed when the hide pattern equals that filter; clicking it again sets all notes to Normal.
     - **Disabled and ignored** (field faded, buttons disabled, nothing hidden/highlighted on the board) while Solopath, a grip or a progression chord is shown — those views draw other pitches. Stored states come back afterwards.
4. **Quiet row under the card:** Chord card (grips) only (the Notes summary moved into the tools row in v41; its Pentatonic-view overlay chips went with the old chip — that view is hidden).
5. Progression + Solopath (unchanged).

### Commented-out UI (v39: hidden, will rebuild)

Commented out in `FretboardSVG.tsx` (one JSX block comment marked `v39: hidden, will rebuild`), **state and logic kept**:

- **Vis-type dropdown** (Major Scale / Modes, Pentatonic, Triad, 7th). `App.tsx` forces `const visType = 'scale' as VisualizationType` while it is hidden; the stored `fretboard:visType` is kept but ignored (`_storedVisType`). Pentatonic / Triad / 7th views, As-mode radio and their logic are still in the code.
- **Shape selector** (All, CAGED boxes / 3nps / string sets). (Octave was hidden with it in v39 and is back in the tools row since v40, still disabled without a selected shape.) `App.tsx` forces `selectedShapes = []` (All); stored `fretboard:shapeSelection` is kept but ignored; `fretboard:shapeOctaves` is still toggled by the Octave button once a shape can be selected.
- Props used only by the hidden UI are aliased with `_` in the `FretboardSVG` destructuring (`_shapeCount`, `_onChangeVisType`, …) and the `DIATONIC_DEGREES` / `VISUALIZATION_TYPES` imports are commented there, so `noUnusedLocals` passes.

Restore: uncomment the block, drop the `_` aliases / re-enable those imports, and undo the two `v39` lines in `App.tsx` (`visType`, `selectedShapes`).


### Keys, degrees, visualizations

- **Keys:** 12 chromatic parent major keys with enharmonic spellings (`KEY_CHROMATIC_SPELLINGS`).
- **Degrees:** `I ii iii IV V vi vii°` — each carries mode name, quality, characteristics, scale/pent/triad/arp7 offsets.
- **Vis types** (`VISUALIZATION_TYPES`): Major Scale / Modes (7), Pentatonic (5), Triad (3), 7th Arpeggio (4). (`scale3nps` exists in types for internal 3NPS shape generation; UI uses `scale`.)

### Display modes

- **Notes | Intervals** (`labelMode`): note names vs interval labels on dots.
- **No sound:** click-to-hear (Web Audio `src/audio/guitarSynth.ts`, click flash ring) was removed completely in v41; clicking a note does nothing.
- **Shape only:** equal plain white circles (no text / role colours) — useful for contour practice.
- **Guitar | Bass** instrument toggle.

### Shapes

- Multi-select CAGED (pent) / 3NPS / string-set buttons; **All** clears selection (full neck).
- **Octave** toggle: show/hide +12 repeat of each selected box.
- Overlapping/abutting frames **coalesce** into one outline (`coalesceShapeRanges`).
- Pentatonic buttons show **finger+string names** (tooltip keeps `Box N · name`). See § box naming.

### Chord card

- Cycles common **grips** on guitar (base 7th + extensions in `CHORD_GRIPS` / `EXTENSION_GRIPS`).
- On bass: shows chord tones (no grip diagrams).

### Progression + Solopath

- Build a progression from diatonic / borrowed / secondary chips; reorder via `ProgressionChips` + `reorder.ts`.
- **Solopath:** with ≥2 chords, plans a staircase of regions (string sets + fret windows) up or down the neck; equal-size notes coloured by role (primary / secondary / color / passing); DnD boxes and chips; per-region string/fret overrides persisted per instrument.

### Layer toggles (v38; since v39 icon buttons under the fretboard): Mode · Character · Avoid · Penta (Root removed v42)

Independent layers over the notes being shown. **All off** = every note of the current view as the same neutral dot (root not highlighted).

| Button | Available | Behaviour |
|--------|-----------|-----------|
| ~~Root~~ | — | **Removed in v42.** The white root is now a Notes-field highlight of interval 0 (seeded on by default). |
| **Mode** | Scale, Triad, 7th (disabled in Pentatonic view — use the As-mode radio there —, with Solopath on, and while a progression chord / grip is shown) | Tones the current degree's mode adds to its pentatonic (`getDegreeModeColourNotes` = mode − pent) as solid `MODE_COLOUR_FILL` dots — shared `renderModeColourDot`, same look as the Pentatonic As-mode overlay. No Key/Degree remap. Triad / 7th: only chord tones outside the pent (e.g. maj7's 7, dom7's b7). |
| **Character** | Scale view | Solid gold ring (`#c9a66b`, r 19.5) on `characterOffsets`. |
| **Avoid** | Scale view | Dashed red ring (`#b97c7c`, r 19.5) on `avoidOffsets`. Both on one tone → Character moves out to r 23. |
| **Penta** | Same as Mode | Thin neutral ring (`#a1a1aa`, 1.25 px, r 16.25, no fill) hugging the dot on pent notes (`pentatonicIntervals`) among the shown notes. Triad / 7th: no extra notes are added. |

Shape only: Mode = solid mode-colour dots, Penta ring still drawn; Character / Avoid hidden as before. 3nps dimming dims all layers with the note. The dashed gold “characteristic tone” ghosts in the 7th view are unchanged (not a toggle).

Avoid and character tones are David's agreed definitions in `DIATONIC_DEGREES` (`avoidOffsets`, `characterOffsets`): only Ionian has an avoid tone (4). Do not change them without David's OK.

### Pentatonic overlay radio (“As mode”)

Gated strictly by `pentaOverlay` (v33+):

| Selection | Behaviour |
|-----------|-----------|
| **Off** | Plain pentatonic only — no colour/blue dots. Radio can be selected. |
| **Blues** | Pent + blue notes only (`b3`/`b5` of focus if not already in pent). **No** Key/Degree remap. |
| **Mode** (Ionian…Locrian) | **Remaps** Key+Degree so the **focus root stays** the same pitch (`remapForParallelMode`, option B). Example: focus C + Dorian → Key `Bb`, Degree `ii`. Sets `pentaOverlay` to that mode id. Shows **mode − pent** colour tones. |

Colour placement rules (v30–v31):

- Solid fills from `MODE_COLOUR_FILL` (not dashed gold).
- **In-shape octave repeats:** every string may show a valid colour fret (not limited to one pick per degree).
- **≤4 frets:** 2 pent notes + 1 colour on a string must satisfy `max−min+1 ≤ 4` (`MAX_COLOUR_TRIPLET_SPAN`).
- Frame **edge expand** (`expandPentRangeForModeShape`) only pulls in colour frets within ±1 of the pent box (gapless outline). This is **not** full 3NPS; target feel is ~5 strings×3 + 1×2 notes when colours are on.
- Example constraint: open C Ionian putting **7 on G4** with pent G0+A2 would span **5** frets → rejected; 7 stays on B0 (etc.). A-box / G-box still get **G4** where the span is 4.

**Mode palette (dark-gray column reference)**

| Mode | Hex |
|------|-----|
| Lydian | `#7EB6F8` |
| Ionian | `#F5D76E` |
| Mixolydian | `#F0983D` |
| Dorian | `#3DD6C3` |
| Aeolian | `#7B9FE0` |
| Phrygian | `#E85A8A` |
| Locrian | `#C9A8F0` |

Also used on As-mode buttons, overlay chips, and Bright→Dark **dots**.

### Bright → Dark barometer

- Order: Lydian → Ionian → Mixo → Dorian → Aeolian → Phrygian → Locrian (`BRIGHTNESS_ORDER`: `IV I V ii vi iii vii°`).
- **Dots** use mode palette fills; **connecting line stays neutral zinc** (`from-zinc-400/60` → `zinc-800`). Clicking a dot sets `activeDegree` only (does not by itself set `pentaOverlay`).

### Box naming (`<finger><string>`)

Full rules: [`docs/box-naming.md`](./box-naming.md).

- Name = finger (1–4) + string letter of the **first focus root** in the box, scanning low→high strings.
- Hand = 4-fret window; choose start position that **minimises shifts** on a low→high→back pass; **tie-break = lower finger**.
- Verified: for major & minor pentatonics across all 12 roots × 5 boxes, the tie-break **never changes the chosen finger** (unique best finger at min shifts).
- **A minor** (C / vi): `1E, 1D, 4A, 1A, 4E`.
- **C major** (C / I): `2E, 2D, 4A, 2A, 4E`.

---

## 4. David’s working preferences

- Speaks **German**; product UI stays **minimal English**.
- Tests himself on **Mac + iPhone**; **do not** send screenshots unless he asks.
- Music-theory taste often comes from **John** (separate advisor/agent); implement what David confirms.
- Prefer **Mac file sync + Vite HMR**; don’t restart `:5173` unless needed.
- CET / Europe/Berlin times when reporting.
- Live deploys go via GitHub Pages (`sn1zle/fretlab`); Netlify is retired.

---

## 5. Deployment

**Live site:** [https://songsponge.com](https://songsponge.com) is served by **GitHub Pages** from `sn1zle/fretlab` (`main`). Netlify is no longer used (free-tier limits used up).

- Workflow `.github/workflows/pages.yml` ("Deploy to GitHub Pages") builds and deploys on every push to `main`. `public/CNAME` = `songsponge.com` (exists only in the repo, not in the box copy).
- The repo lives only on GitHub; push from David's Mac (machineId `7c88b373-37bb-4c48-b3ee-c63ff1dda52e`, `gh` is logged in as `sn1zle`): clone to a temp dir, rsync the sources from `/Users/david/guitar-fretboard-app` (exclude `node_modules`, `dist`, `.netlify`), commit, `git push origin main` (fast-forward only, never force). Then `gh run list --workflow pages.yml` until `success`.
- Routing uses hash URLs so reloads work on Pages.

**DNS (Strato):**

- Apex `A` → `75.2.60.5`
- `www` `CNAME` → `songsponge.netlify.app`

**Mac sync pattern**

1. Edit in `/workspace/guitar-fretboard-app` (or copy back from Mac if he edited there).
2. `CopyFromBox` (or equivalent) → `/Users/david/guitar-fretboard-app/src/...` on machineId `7c88b373-37bb-4c48-b3ee-c63ff1dda52e`.
3. Confirm Vite HMR log + matching `shasum`.
4. Snapshot sources under `/workspace/solopath-backup/vNN`.

**Re-enable Netlify when allowed** (token must already be in the environment as `NETLIFY_AUTH_TOKEN` — **never** paste the token into docs or commits):

```bash
cd /workspace/guitar-fretboard-app
npm run build
~/.local/bin/netlify22 deploy --prod --dir dist --no-build
```

The Netlify identity badge may still appear during local/dev; leave it.

---

## 6. Version history (backups)

Snapshots live in `/workspace/solopath-backup/vNN`. Early folders often contain full `src/` (+ `scripts/`); later ones are lean file copies.

| Ver | Notable change (reconstructed) |
|-----|--------------------------------|
| v11–v19 | Incremental Solopath / progression / UI hardening (see folder contents). |
| v20–v24 | Bass instrument path, grip/string-set work, Netlify era features. |
| v25–v27 | Shape multi-select / octave filtering refinements. |
| v28 | One-pick mode colours with CAGED preferred strings (John slots). |
| v29 | Gapless edge expand + solid mode palette fills. |
| v30 | ≤4-fret colour rule; Bright→Dark palette (initially also coloured the line). |
| v31 | In-shape **octave repeats** of mode colours restored under the 4-fret rule. |
| v32 | Barometer: **dots only** coloured; line back to neutral zinc. **Last Netlify prod.** |
| v33 | Overlay radio gate: **Off** = plain pent; **Blues** = blues only; modes remap + colours. |
| v34 | Pentatonic **finger+string** box names + `docs/box-naming.md` + tests. |
| v35 | This handover document. |
| v36 | Character / Avoid split into two toggles + Penta overlay toggle (theory data unchanged). |
| v37 | Penta toggle: mode − pent tones in mode colour (As-mode style) instead of mode-tinted pent notes. |
| v38 | Layer toggles Root · Mode · Character · Avoid · Penta; Penta = plain ring; Root toggle (default on). |
| v39 | Layout: top row = Instrument · Key · Degrees; icon tools row under the fretboard; Notes/Chord row below it; vis dropdown, shape selector + Octave commented out (view forced to scale, shapes to All). |
| v40 | Side dots under the neck (Solopath fret numbers moved below them); Octave (`8va`) back in the tools row (disabled while shapes are forced to All). |
| v41 | Click-to-play removed (`src/audio/guitarSynth.ts` deleted); Notes icon = note SVG; Notes field in the tools row with Normal/Highlight/Hide per note + Penta/Triad/7th quick filters (`fretboard:noteStates`). |
| v42 | Highlight colours the dot (old Root look) instead of a halo; Root toggle removed, root seeded as highlight; Color toggle with a 7-slot palette (`fretboard:noteColors`, `src/data/highlightColors.ts`). |
| v43 | Selection tool: draw / move / clear a fret × string focus box, Solopath-style dimming (`fretboard:selection`, `src/data/selection.ts`). |
| v44 | Selection like Solopath: notes outside the box are no longer drawn (neck stays, dimmed); bottom-right resize handle (snap, min 1×1, clamp, anchored); `resizeSelection` / `selectionHas` + `scripts/selectionTest.ts`. |
| v45 | Lick tool: pick ≥ 2 notes, same constellation elsewhere across octaves (G→B +1 shift only), rest dimmed (`fretboard:lick`, `src/data/lick.ts`, `scripts/lickTest.ts`). |
| v46 | Notes field states keyed by degree number 1–7 (`fretboard:noteStatesDeg`, one-time migration from `fretboard:noteStates`), `src/data/noteStates.ts` + `scripts/noteStatesTest.ts`. |
| v47 | Toolbox home (`#/`, `#/fretboard`, `#/songbook`, hash routing for GitHub Pages) + full **Songbook**: songs in localStorage, Key/BPM, diatonic chord chips, transpose, section/chord dynamics, Simplify with undo, A5 preview/print. Docs `docs/songbook.md`, tests `scripts/songbookTest.ts`. Backup folder `/workspace/solopath-backup/v37` (named by request). |
| v48 | Songbook: empty bars (`| |`, `| - |`; toolbar **Empty bar**) and 2–4 chords per bar (`| C G | Am F |`, per-chord dynamics, Shift+click chip = new bar). Rest tokens `kind: 'rest'`, `isEmptyBar`, `insertEmptyBar`. Backup `/workspace/solopath-backup/v38`. |
| v49 | Songbook: standalone `/` = beat hold (`kind: 'hold'`, toolbar **/ hold**, legend), no font shrinking for multi-chord bars. Backup `/workspace/solopath-backup/v39`. |
| v50 | Songbook chart: `/` is no longer drawn; `groupBarBeats` turns holds into beat spans (`grid-column: span n`) so the held chord just gets wider. Editor syntax, toolbar, transpose, simplify unchanged. Backup `/workspace/solopath-backup/v40`. |
| v51 | Songbook dynamics redesign: Ring / Soft / Hard / Stop as colour + typography (no `◇ p !!` in the chart), section inheritance, styled legend + toolbar, colour A5 print; Build removed (legacy syntax ignored). Example song gets `[Intro · ring]`. Backup `/workspace/solopath-backup/v41`. |
| v52 | Songbook keys use common names: major `C C# D Eb E F F# G Ab A Bb B`, minor `Cm C#m Dm D#m Em Fm F#m Gm G#m Am Bbm Bm`; `normalizeKey` for legacy `Db`/`Ebm` etc.; readable diatonic spelling (no E#/B#/Cb/Fb); transposition spells diatonic notes from the target key. Fretboard key list (`musicTheory.ts`) unchanged. Backup `/workspace/solopath-backup/v42`. |
| v53 | Songbook keys per John's rules: major `C Db D Eb E F F# G Ab A Bb B`, minor `Cm C#m Dm Ebm Em Fm F#m Gm G#m Am Bbm Bm` (v52 `C#`/`D#m` normalized on load); strict diatonic spelling + cleanup (no E#/B#/Cb/Fb/##/bb); context-aware transposition via 12-slot table per target key (`spellInKey`, root + slash bass, dim exceptions #I°/#V°). 357 songbook tests. Backup `/workspace/solopath-backup/v43`. |
| v54 | Songbook ♭/♯ toggle next to Key (`songsponge:songbook:enharmonic`): 5 enharmonic pairs as first-class keys (Db/C#, Gb/F#, Ebm/D#m, Abm/G#m, Bbm/A#m); switching sides respells the song (`respellToTwin`); ±1 and to… follow the side. Strict diatonic spelling with single E#/B#/Cb/Fb, only ##/bb simplified. 403 songbook tests. Backup `/workspace/solopath-backup/v44`. |
| v55 | Songbook chart + A5 print: one-line strip with the 7 diatonic chords and degrees under the header (`.sb-keychords` in ChartView/songbook.css), hidden without a key. Backup `/workspace/solopath-backup/v45`. |
| v56 | Songbook: Ring just blue (no italic/frame); Band only `(Bm)` / `[Solo · band]` (muted, parentheses, dashed section line, toolbar Band + (C), legend); section notes `> cue` / `[Name — cue]` (+ Note button), untouched by Transpose, kept by Simplify. 456 songbook tests. Backup `/workspace/solopath-backup/v46`. |
| v57 | Songbook section notes: no caps, subtler style; inline notes also via `|`, extra `·` part, spaced `-`/`–`. 461 songbook tests. Backup `/workspace/solopath-backup/v47`. |
| v58 | Songbook Print set: A4 landscape 2-up (dialog with selection, order, density, cut line, page count; dynamic `@page`; auto-shrink of long songs). PDF verified (3→2, 4→2, 5→3 pages). 469 songbook tests. Backup `/workspace/solopath-backup/v48`. |

---

## 7. Known issues / compromises / open ideas

- **Open C Ionian 7 on G4** vs ≤4-fret rule: G0+A2+B4 spans 5 frets → colour 7 stays on **B0** (and similar). Mid-neck boxes still show **G4** where legal.
- Stale comments: keep JSDoc in sync with `pickModeColourCellsForPentShape` (all-string repeats, not one-pick).
- **Brightness bar** changes degree only; it does not set `pentaOverlay`. After Off, changing the barometer does not turn colours back on until a mode radio is clicked.
- **Bass:** only standard EADG 4-string; 5/6-string or alternate tunings = new `INSTRUMENTS` entries.
- **Netlify frozen** at ~v32; Mac may be ahead (v33+). Don’t assume songsponge.com matches Mac.
- Solopath overrides are keyed by progression signature + instrument; changing key/progression signature clears applicability of old pins.
- `scale3nps` is in the type union for shape math; the main vis toggle does not expose it as its own tab.
- Possible future: more instruments, richer blues UI colour distinct from mode palette, optional one-pick-vs-repeats toggle if David wants both pedagogies.

---

## Quick checklist for the next worker

1. Read this file + `docs/box-naming.md`.
2. Run `npx tsx scripts/solopathTest.ts` and `npx tsx scripts/boxNamingTest.ts`.
3. Sync to Mac; confirm HMR; **skip Netlify** unless David explicitly lifts the limit.
4. For pent colour bugs: check `pentaOverlay` gating in `App.tsx`, then `pickModeColourCellsForPentShape` / `MAX_COLOUR_TRIPLET_SPAN`.
5. For naming bugs: `namePentatonicBox` + `boxNamingTest.ts`.
6. Prefer small backups (`vNN`) after each accepted change set.
