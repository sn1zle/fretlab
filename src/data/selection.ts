// Selection tool (v43): a movable fret × string window on the neck. Pure UI geometry, no music theory.

/** First fret (0 = open), width in frets, top string index (0 = highest), number of strings. */
export type FretSelection = { fret: number; w: number; str: number; n: number };

/** Frets 0…24 = 25 columns. */
export const SELECTION_COLS = 25;

export function isFretSelection(v: unknown): v is FretSelection {
  const o = v as Partial<FretSelection> | null;
  return !!o && typeof o === 'object' && [o.fret, o.w, o.str, o.n].every((x) => Number.isInteger(x));
}

/** Keep size ≥ 1×1 and ≤ the board, and the whole window on the board. */
export function clampSelection(sel: FretSelection, nStr: number, cols = SELECTION_COLS): FretSelection {
  const w = Math.max(1, Math.min(cols, Math.round(sel.w)));
  const n = Math.max(1, Math.min(nStr, Math.round(sel.n)));
  return {
    w,
    n,
    fret: Math.max(0, Math.min(cols - w, Math.round(sel.fret))),
    str: Math.max(0, Math.min(nStr - n, Math.round(sel.str))),
  };
}

/** Window spanned by two cells (drag start and current cell), inclusive, clamped. */
export function selectionFromCells(
  a: { fret: number; str: number },
  b: { fret: number; str: number },
  nStr: number,
  cols = SELECTION_COLS
): FretSelection {
  return clampSelection(
    { fret: Math.min(a.fret, b.fret), w: Math.abs(a.fret - b.fret) + 1, str: Math.min(a.str, b.str), n: Math.abs(a.str - b.str) + 1 },
    nStr,
    cols
  );
}

/** Move by a drag of dx / dy SVG units: snaps to whole frets / strings, stays on the board, size kept. */
export function moveSelection(start: FretSelection, dx: number, dy: number, fretPx: number, stringPx: number, nStr: number, cols = SELECTION_COLS): FretSelection {
  return clampSelection({ ...start, fret: start.fret + Math.round(dx / fretPx), str: start.str + Math.round(dy / stringPx) }, nStr, cols);
}

/**
 * Resize from the bottom-right corner by a drag of dx / dy SVG units: the top-left corner stays anchored,
 * snaps to whole frets / strings, at least 1 × 1, never past the board's right / bottom edge.
 */
export function resizeSelection(start: FretSelection, dx: number, dy: number, fretPx: number, stringPx: number, nStr: number, cols = SELECTION_COLS): FretSelection {
  const a = clampSelection(start, nStr, cols);
  return {
    fret: a.fret,
    str: a.str,
    w: Math.max(1, Math.min(cols - a.fret, a.w + Math.round(dx / fretPx))),
    n: Math.max(1, Math.min(nStr - a.str, a.n + Math.round(dy / stringPx))),
  };
}

/** True when a cell (string index, fret) lies inside the window. */
export function selectionHas(sel: FretSelection, str: number, fret: number): boolean {
  return fret >= sel.fret && fret < sel.fret + sel.w && str >= sel.str && str < sel.str + sel.n;
}

/** Cell under an SVG point: fret column by x, nearest string by y (both clamped). */
export function cellAtPoint(
  x: number,
  y: number,
  g: { boardX: number; boardY: number; colW: number; rowH: number },
  nStr: number,
  cols = SELECTION_COLS
): { fret: number; str: number } {
  return {
    fret: Math.max(0, Math.min(cols - 1, Math.floor((x - g.boardX) / g.colW))),
    str: Math.max(0, Math.min(nStr - 1, Math.round((y - g.boardY) / g.rowH))),
  };
}
