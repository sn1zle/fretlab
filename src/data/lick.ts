// Lick tool (v45): find the same note constellation elsewhere on the neck, across octaves.
// Pure geometry on the instrument tuning; no scale / key theory involved.

/** One picked cell: string index (0 = highest string, app row order) and fret 0…24. */
export type LickCell = { str: number; fret: number };

export const LICK_MAX_FRET = 24;
/** A lick needs at least this many notes before matches are searched. */
export const LICK_MIN_NOTES = 2;

export const lickKey = (c: LickCell) => `${c.str}-${c.fret}`;

export function isLickCell(v: unknown): v is LickCell {
  const o = v as Partial<LickCell> | null;
  return !!o && typeof o === 'object' && Number.isInteger(o.str) && Number.isInteger(o.fret);
}

/** Keep only valid, on-board, unique cells (e.g. after switching guitar → bass). */
export function sanitizeLick(v: unknown, nStr: number, maxFret = LICK_MAX_FRET): LickCell[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: LickCell[] = [];
  for (const c of v) {
    if (!isLickCell(c) || c.str < 0 || c.str >= nStr || c.fret < 0 || c.fret > maxFret) continue;
    const k = lickKey(c);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ str: c.str, fret: c.fret });
  }
  return out;
}

/** Add the cell, or remove it when already picked. */
export function toggleLickCell(cells: LickCell[], c: LickCell): LickCell[] {
  const k = lickKey(c);
  return cells.some((x) => lickKey(x) === k) ? cells.filter((x) => lickKey(x) !== k) : [...cells, { str: c.str, fret: c.fret }];
}

/** One other place of the lick: moved by dStr strings and by `octaves` × 12 semitones. */
export type LickMatch = { dStr: number; octaves: number; cells: LickCell[] };

/**
 * Every other place where exactly the same constellation can be played.
 * Each note keeps its string offset to the others and its pitch class; the whole lick moves by dStr strings
 * and a whole number of octaves (0 = same pitches on other strings). Each target fret comes from that string's
 * open pitch, so a G→B major third inside the moved range shifts those notes by one fret (guitar) and nothing
 * else deforms; all-fourths tunings (bass) move as a rigid block. Placements off the board (fret < 0 or > 24,
 * strings past the edge) are dropped. The original placement is not included.
 */
export function findLickMatches(cells: LickCell[], tuning: { midi: number }[], maxFret = LICK_MAX_FRET): LickMatch[] {
  if (cells.length < LICK_MIN_NOTES) return [];
  const nStr = tuning.length;
  if (cells.some((c) => c.str < 0 || c.str >= nStr)) return [];
  const minS = Math.min(...cells.map((c) => c.str));
  const maxS = Math.max(...cells.map((c) => c.str));
  const pitches = tuning.map((t) => t.midi);
  const span = Math.max(...pitches) - Math.min(...pitches) + maxFret;
  const kMax = Math.ceil(span / 12) + 1;
  const out: LickMatch[] = [];
  for (let dStr = -minS; dStr <= nStr - 1 - maxS; dStr++) {
    for (let octaves = -kMax; octaves <= kMax; octaves++) {
      if (dStr === 0 && octaves === 0) continue;
      const moved = cells.map((c) => ({
        str: c.str + dStr,
        fret: pitches[c.str] + c.fret + 12 * octaves - pitches[c.str + dStr],
      }));
      if (moved.every((m) => m.fret >= 0 && m.fret <= maxFret)) out.push({ dStr, octaves, cells: moved });
    }
  }
  return out;
}

/** Cells to keep bright: the picked notes plus every match. */
export function lickKeepSet(cells: LickCell[], matches: LickMatch[]): Set<string> {
  const keep = new Set(cells.map(lickKey));
  for (const m of matches) for (const c of m.cells) keep.add(lickKey(c));
  return keep;
}
