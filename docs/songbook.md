# Songbook (v47)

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

## Dynamics

| Meaning | Section (inside `[...]`) | Chord (suffix) | Rendered |
|---|---|---|---|
| Hit beat 1, let ring | `ring` / `◇` | `◇` `*` `(ring)` | ◇ |
| Soft / light / muted | `soft` / `p` | `(p)` `(soft)` | italic + p |
| Build up | `build` / `↗` | `↗` `(build)` | ↗ |
| Play hard | `hard` / `!!` | `!!` (`!` = accent) `(hard)` | bold + !! |
| Stop / break | `stop` / `✕` | `✕` (or a bare `✕` / `STOP` / `NC` token) | ✕ |

Section form: `[Refrain · hard]` (also `[Refrain !!]`, `[Intro - ring]`). Aliases: heavy/loud/f → hard, quiet/pp/leise → soft, cresc → build, break → stop.
Chart: section dynamic = pill next to the name + left border (dashed thin = ring/soft, medium = build, thick solid = hard, double = stop). The legend at the bottom lists only the symbols the song uses.
Toolbar: "Section" buttons toggle the dynamic on the section header at/above the cursor; "Chord" buttons toggle the suffix on the chord at the cursor.

## Transpose

- `−1` / `+1` and "to…" (same mode) change the Key **and** every chord. Headers, notes, repeat counts and dynamics suffixes stay.
- With a key, spelling keeps the letter distance between the two tonics (D/F# in D → E/G# in E; bVII stays bVII). Double accidentals and Cb/Fb/E#/B# outside the target scale fall back to the target key's preference (flat keys: F Bb Eb Ab Db Gb Dm Gm Cm Fm Bbm Ebm; the others sharp).
- Without a key: chords move, flats stay flats, naturals go sharp upwards / flat downwards.
- The Key dropdown in the meta row only relabels (chords stay).

## Diatonic chords

Major: I ii iii IV V vi vii°. Minor (natural): i ii° III iv v VI VII. One letter per degree (F# major → E#°). Clicking a chip inserts the chord at the cursor (appends `Chord |` at the end of a bar line, starts `| Chord |` on an empty line, new line below a header or a line with a repeat).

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
