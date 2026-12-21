# Songbook (v47–v58)

Route: `#/songbook`. Rough song-structure cheat sheets for gigs and rehearsals.
Code: `src/data/songbook.ts` (pure engine), `src/pages/SongbookPage.tsx` (UI), `src/components/ChartView.tsx` (chart renderer for screen, A5 preview and print), `src/pages/songbook.css` (chart + print CSS).
Tests: `npx tsx scripts/songbookTest.ts`.

## Storage

- `songsponge:songbook:v1`: array of songs `{ id, title, bpm|null, key ('' = none), structure, createdAt, updatedAt }`.
- Seeded with one "Example Song" (David's example structure + dynamics + a repeated Strophe/Refrain) **only when the key is absent** (first visit). Deleting every song leaves an empty list.
- `songsponge:songbook:selected`: selected song id. `songsponge:songbook:density`: `compact | ultra` (print density).

## Structure syntax (plain text)

```
[Strophe · soft]
| Bm | D | A | E |
| Am | G | C | F |

[Refrain · hard]
| C | G | Am | F | 2x
```

- `[Name]` starts a section. After the brackets: `2x` (section repeat) and/or `(as above)` (same bars as the first section with this name).
- A line containing `|` is a bar line. Several chords in one bar: `| C G | Am |`. Trailing `2x` / `x2` / `(2x)` = repeat this line. Other trailing text = small note.
- `{` ... `} 2x` = a repeated block of lines inside a section (written by Simplify).
- Any other line = note (rendered small italic). Lines made only of chords (no bars) are transposed too.
- Non-chords kept as-is: `%` `x` `-` `/`, stop words `✕` `STOP` `NC` `N.C.`.

## Empty bars & several chords per bar (v48)

- **Empty bar (Leertakt):** blank pipes `| |` / `|   |` or a rest marker alone in a bar (`-`, `–`, `_`): `| Bm | | A | E |`, `| Bm | - | A | E |`. It still counts as a bar in the grid and renders as a muted centered `–` (screen + A5), clearly different from the bold `✕` stop. Toolbar **Empty bar** inserts `-` as a new bar after the current bar (or `| - |` on an empty line / below a header / below a line with a repeat).
- **Several chords in one bar:** 2–4 space-separated tokens: `| C G | Am F |`, `| C◇ G!! | Am(p) F |`, `| D/F# G | A |` (slash chords are one token), `| C - | G |` = chord + rest beat. Each chord keeps its own dynamic. Rendered as evenly spaced columns inside the one bar cell, slightly smaller for 3 and 4 chords (columns never shrink below the chord width), so the bar grid stays aligned.
- Parser: `isEmptyBar(bar)` (no tokens or only rest tokens); rest tokens have `kind: 'rest'`. Simplify treats `| |`, `|   |` and `| - |` as the same bar; split bars compare token by token (spacing ignored, dynamics count). Transpose moves every chord in a split bar and leaves rests, `NC`, `✕` untouched.
- **Chord chips (insert rules):** caret right after a chord inside a bar → same bar (`| C G |`); caret right after `|` or at the end of the line → new bar; caret inside an empty bar → fills it; **Shift+click** → always a new bar after the current one.

## Beat hold `/` (v49, rendering v50)

- A standalone `/` (spaces around it) inside a bar = hold the previous chord for one beat (lead-sheet slash notation): `| Bm / D C |` = Bm on 1+2, D on 3, C on 4; `| C / / G |`. Slash chords (`D/F#`, no spaces) are never affected.
- Token `kind: 'hold'` (distinct from rest `-` = silence and stop `✕`). Not shown in the chart (v50): the bar is a beat grid with one column per token, and each `/` widens the previous chord by one column (`groupBarBeats(tokens)`): `| Bm / D C |` → Bm over 2 columns, D 1, C 1; `| C / / G |` → C 3, G 1; a leading `/` (`| / G |`) becomes an invisible spacer. Transpose leaves it untouched; Simplify compares it by position (`| Bm / D C |` ≠ `| Bm D / C |` ≠ `| Bm - D C |`).
- Toolbar **/ hold** inserts `/` with the chord-chip rules (right after a chord → same bar).
- Since v49 all chords in a bar render at the same normal size (no shrinking for 2–4 chords). Holds give long chords room (`| Em7 / A7sus4 / |` fits on A5).

## Dynamics (v51: colour + typography)

Four markings, for a whole section or a single chord. The chart (screen and colour A5 print) shows **no symbols** on chords; colour + bold/italic carry the meaning.

| Marking | Section (inside `[...]`) | Chord (suffix) | Chart (screen / A5 paper) |
|---|---|---|---|
| Normal | (none) | (none) | zinc-100 / `#111`, weight 600 |
| Ring (hit beat 1, let ring) | `ring` / `◇` | `◇` `*` `(ring)` | italic, cyan `#38bdf8` / `#0284c7`, thin rounded cyan border |
| Soft | `soft` / `p` | `(p)` `(soft)` | italic, slate `#94a3b8` / `#475569` |
| Hard | `hard` / `!!` | `!!` `(hard)` (`!` accent = same style) | weight 800, red `#f87171` / `#dc2626` |
| Stop / break | `stop` / `✕` | `✕` suffix, or a bare `✕` / `STOP` / `NC` token | muted grey `✕` / `N.C.` |

- Section form: `[Refrain · hard]` (also `[Refrain !!]`, `[Intro - ring]`). Aliases: heavy/loud/f → hard, quiet/pp/leise → soft, break → stop.
- Section: coloured left border (thin cyan ring, thin slate soft, thick red hard, grey double stop), a coloured word label next to the name, and the section's style is inherited by every chord in it that has no own marking (CSS `.sb-sec--X .sb-chord--plain`). A chord's own marking wins (precedence hard > ring > soft).
- Legend at the bottom (only if used) shows the styled words: *Ring* (cyan box), *Soft*, **Hard**, ✕ Stop.
- Print keeps colours (`print-color-adjust: exact`).
- Toolbar: "Section" buttons Ring / Soft / Hard / ✕ Stop toggle the header at/above the cursor; "Chord" buttons toggle `◇` / `(p)` / `!!` / `✕` on the chord at the cursor. Buttons are styled like the chart.
- **Build was removed in v51.** Legacy `↗` / `(build)` suffixes and `[X · build]` headers still parse (stripped, no styling) so old songs don't break.

## Keys, ♭/♯ toggle & chord spelling (v53–v54)

- Standard list (no preference, v53 with John): major `C Db D Eb E F F# G Ab A Bb B`, minor `Cm C#m Dm Ebm Em Fm F#m Gm G#m Am Bbm Bm`. International B/Bb, never H.
- v54: the 5 enharmonic pairs are first-class keys: `Db/C#`, `Gb/F#`, `Ebm/D#m`, `Abm/G#m`, `Bbm/A#m` (29 keys in total). Helpers: `getMajorKeys(pref)`, `getMinorKeys(pref)`, `getKeysForMode(pref)`, `getEnharmonicTwin(key)`, `getKeyEnharmonicSide(key)`, `respellToTwin(song)`.
  - sharp: `C C# D Eb E F F# G Ab A Bb B` / `Cm C#m Dm D#m Em Fm F#m Gm G#m Am A#m Bm`
  - flat: `C Db D Eb E F Gb G Ab A Bb B` / `Cm C#m Dm Ebm Em Fm F#m Gm Abm Am Bbm Bm`
- UI: segmented `♭ | ♯` toggle next to the Key select; stored in `localStorage['songsponge:songbook:enharmonic']` (default flat). A song in an enharmonic key always shows its own side. Clicking the other side switches the key to its twin and respells every chord (0-semitone contextual transpose). The Key list, the "to…" list and ±1 transpose follow the active side.
- Diatonic chords: strict one letter per degree, single E#/B#/Cb/Fb kept (C#: `C# D#m E#m F# G# A#m B#°`; Abm: `Abm Bb° Cb Dbm Ebm Fb Gb`). Only double accidentals are simplified.
- Transposition (`spellInKey`): each chord root and slash bass is placed by its semitone offset from the target tonic; diatonic offsets use the scale spelling, chromatic offsets a fixed slot:
  - Major: +1 bII (flat; dim → #I°), +3 bIII, +6 #IV, +8 bVI (flat; dim → #V°), +10 bVII.
  - Minor: +1 bII (Neapolitan), +4 raised III (V/iv), +6 #iv in sharp minors (Em Bm F#m C#m G#m D#m A#m) / bv in the others (Am: dim → D#, else Eb), +9 raised VI (Dorian), +11 raised VII (leading tone).
  - Dim = `dim`, `°`, `ø`, `m7b5`. Single E#/B#/Cb/Fb stay; `##`/`bb` become the natural or single-accidental note (D#m leading tone C## → D). Without a key, chords keep their own accidental style.

## Transpose

- `−1` / `+1` and "to…" (same mode) change the Key **and** every chord. Headers, notes, repeat counts and dynamics suffixes stay.
- With a key, spelling keeps the letter distance between the two tonics (D/F# in D → E/G# in E; bVII stays bVII). Chords whose root belongs to the target key use the key's readable scale spelling; others keep the letter distance, and double accidentals or Cb/Fb/E#/B# fall back to the target key's preference (flat keys: F Bb Eb Ab Db Gb Dm Gm Cm Fm Bbm Ebm; the others sharp).
- Without a key: chords move, flats stay flats, naturals go sharp upwards / flat downwards.
- The Key dropdown in the meta row only relabels (chords stay).

## Diatonic chords

Major: I ii iii IV V vi vii°. Minor (natural): i ii° III iv v VI VII. One letter per degree (F# major → E#°). Clicking a chip inserts the chord at the cursor (see the insert rules above; empty line → `| Chord |`, header or repeated line → new bar line below).

## Simplify (`simplifyStructure`)

1. Consecutive identical bar lines in a section → one line, repeats summed (`| C | G | 2x` + `| C | G |` → `3x`). Whitespace ignored; different dynamics count as different lines.
2. A 2–4 line block repeated back-to-back → `{ ... } Nx` (largest coverage wins, tie → shorter block). An existing block absorbs a following copy. If the block is the whole section it becomes a section repeat `[Name] Nx`.
3. Back-to-back identical sections (same name, dynamic, bars) → `[Name] Nx`.
4. A later section with the same name and identical bars as an earlier full one → `[Name] (as above)`; its own dynamic stays (`[Refrain · hard] (as above)`). Different bars are kept.
5. Idempotent: a second run reports "Already as simple as possible" and leaves the text untouched. When nothing is found the original text is returned unchanged (no reformatting).

UI: one-click **Undo** right after Simplify (until the text is edited).

## A5 print

- **Print A5** prints the current song. **A5 Preview** shows real-size A5 pages (scaled to fit), page count, Compact / Ultra-compact, Current song / All songs (1 song per page), Print.
- `@page { size: A5 portrait; margin: 7mm 8mm }`; in print only `.sb-print-root` is shown (app + modal hidden), black on white, sections `break-inside: avoid`, sheets `break-after: page`.

## Key chords strip (v55)

- When the song has a key, the chart (screen, A5 preview, print) shows the 7 diatonic chords with their degree in one compact line directly under the header: `I C#  ii D#m  iii E#m  IV F#  V G#  vi A#m  vii° B#°`.
- `ChartView` → `.sb-keychords` / `.sb-kc-deg` / `.sb-kc-name` (degree small and faint, chord mono semi-bold, no colours). It tucks into the header gap (negative top margin), so it adds only one small text line. Hidden without a key.
- Checked in headless Chrome for C#: no overflow on screen, A5 compact and A5 ultra (one line).

## Ring, Band only & section notes (v56)

- **Ring** is just blue now (screen `#38bdf8`, paper `#0284c7`): no italic, no frame; section pill too.
- **Band only** (only the band plays, I sit out; chords stay visible, never an empty bar):
  - Chord: wrap it in parentheses `(Bm)`, also `(Am/G#)`, `(C7(b9))`, with marks `(Bm)◇` / `(Bm◇)`, in beat bars `| (Bm) / (D) (C) |`.
  - Section: `[Solo · band]` (aliases: `band only`, `band-only`, `tacet`, `nur band`) applies to every chord in the section.
  - Look: muted grey, regular weight, upright, light parentheses; section with a dashed left line and a dashed `band only` pill. Wins over soft/ring/hard. Legend shows `(Band only)` when used.
  - Editor: Section **Band** button, chord **(C)** button (wraps/unwraps the chord at the cursor). Engine: `Dyn`/`ChordMark` include `'band'`, `splitBand()`; transpose keeps the parentheses; Simplify keeps `(Bm)` and `Bm` distinct.
- **Section notes**:
  - `> cue text` lines under a `[Section]` (one or more), or inline `[Refrain · hard — all in]` (em dash with spaces). Shown muted italic next to the section title (wraps below when long), screen and A5.
  - Never transposed; Simplify keeps them, merges equal sections only with equal notes, and an as-above section keeps its own note (`[R] (as above)` + `> last time`).
  - Editor **Note** button adds `> ` under the current section header (after existing notes). Engine: `Section.notes`, `Section.headerNote`, `sectionNotes()`, `insertSectionNote()`.
- v57: notes never in caps and subtler (smaller, weight 400, italic, `#71717a` screen / `#777` paper). Inline header notes also accept `[Strophe | note]`, `[Strophe · soft · note]` and spaced `-` / `–` (parts that are no dynamic become the note instead of ending up in the uppercase section name).

## Print set: A4 landscape, 2 songs per page (v58)

- Header button **Print A4 (2-up)** opens the Print set dialog: all songs with checkboxes (All / None), up/down order (pairs 1+2, 3+4, … with `p1 L` / `p1 R` labels), Compact / Ultra, **Cut line** (default on, stored in `songsponge:songbook:cutline`), live count `4 songs · 2 A4 pages`, primary **Print A4 (2-up)**.
- Print mode state `printMode` ('a5' | 'a4'): the page `<style>` switches to `@page { size: A4 landscape; margin: 0 }` only while printing the set; `afterprint` resets to A5, and Print A5 always forces 'a5' first, so single-song A5 printing stays as before.
- Layout: `.sb-a4-sheet` 297 × 209.5 mm grid of two `.sb-a4-slot` halves (148.5 mm, padding 7 × 8 mm = the A5 margins), page break after every sheet but the last; cut line = 0.4pt dashed `#d4d4d8` on the left half. Odd count: last sheet right half empty.
- Long songs: `FitMeasure` measures each song off-screen at the slot width; when taller than one half it is shrunk with CSS `zoom` (dialog shows e.g. `67%`).
- Helpers: `pairTwoUp`, `twoUpPageCount`, `moveInList` (tested).
- Verified with headless Chrome printToPDF: 3 songs = 2 A4 landscape pages, 4 = 2, 5 = 3, no blank trailing page; A5 single print afterwards still 1 A5 page.

