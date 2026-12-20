// Selection tool maths (v43/v44). Run: npx tsx scripts/selectionTest.ts
import { clampSelection, selectionFromCells, moveSelection, resizeSelection, selectionHas, cellAtPoint, isFretSelection } from '../src/data/selection';

let fail = 0;
const norm = (v: unknown): unknown =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]))
    : Array.isArray(v) ? v.map(norm) : v;
const eq = (name: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  if (!ok) fail++;
  console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(a));
};

const geo = { boardX: 64, boardY: 48, colW: 1592 / 25, rowH: 42 };
const C = geo.colW;
const R = geo.rowH;

// cells
eq('cell fret 0', cellAtPoint(64 + 10, 48, geo, 6), { fret: 0, str: 0 });
eq('cell fret 5 str 3', cellAtPoint(64 + 5.5 * C, 48 + 3 * R + 10, geo, 6), { fret: 5, str: 3 });
eq('cell clamp right/bottom', cellAtPoint(5000, 5000, geo, 6), { fret: 24, str: 5 });
eq('cell clamp bass', cellAtPoint(100, 5000, geo, 4), { fret: 0, str: 3 });
eq('cell clamp left/top', cellAtPoint(-50, -50, geo, 6), { fret: 0, str: 0 });
// draw
eq('from cells reversed', selectionFromCells({ fret: 7, str: 4 }, { fret: 3, str: 1 }, 6), { fret: 3, w: 5, str: 1, n: 4 });
eq('from same cell = 1x1', selectionFromCells({ fret: 9, str: 2 }, { fret: 9, str: 2 }, 6), { fret: 9, w: 1, str: 2, n: 1 });
// move
eq('move snaps', moveSelection({ fret: 3, w: 4, str: 1, n: 3 }, 2.4 * C, 0.6 * R, C, R, 6), { fret: 5, w: 4, str: 2, n: 3 });
eq('move clamps right/bottom', moveSelection({ fret: 20, w: 4, str: 2, n: 3 }, 10 * C, 9 * R, C, R, 6), { fret: 21, w: 4, str: 3, n: 3 });
eq('move clamps left/top', moveSelection({ fret: 2, w: 2, str: 1, n: 2 }, -9 * C, -9 * R, C, R, 6), { fret: 0, w: 2, str: 0, n: 2 });
// clamp per instrument
eq('guitar sel on bass: shift up', clampSelection({ fret: 5, w: 3, str: 3, n: 3 }, 4), { fret: 5, w: 3, str: 1, n: 3 });
eq('6-string sel on bass: shrink', clampSelection({ fret: 5, w: 3, str: 0, n: 6 }, 4), { fret: 5, w: 3, str: 0, n: 4 });
// resize (bottom-right handle, top-left anchored)
const s0 = { fret: 5, w: 3, str: 1, n: 2 };
eq('resize grow snaps (+2.4 frets, +1.6 strings)', resizeSelection(s0, 2.4 * C, 1.6 * R, C, R, 6), { fret: 5, w: 5, str: 1, n: 4 });
eq('resize under half a step = no change', resizeSelection(s0, 0.4 * C, 0.4 * R, C, R, 6), s0);
eq('resize shrink to min 1x1', resizeSelection(s0, -9 * C, -9 * R, C, R, 6), { fret: 5, w: 1, str: 1, n: 1 });
eq('resize clamp right/bottom (guitar)', resizeSelection(s0, 99 * C, 99 * R, C, R, 6), { fret: 5, w: 20, str: 1, n: 5 });
eq('resize clamp bottom (bass)', resizeSelection({ fret: 0, w: 2, str: 2, n: 1 }, 0, 9 * R, C, R, 4), { fret: 0, w: 2, str: 2, n: 2 });
eq('resize keeps top-left anchor', (() => { const r = resizeSelection(s0, -1 * C, 3 * R, C, R, 6); return [r.fret, r.str]; })(), [5, 1]);
eq('resize at right edge stays 1 wide', resizeSelection({ fret: 24, w: 1, str: 0, n: 1 }, 5 * C, 0, C, R, 6), { fret: 24, w: 1, str: 0, n: 1 });
// membership + validation
eq('has inside / edges / outside', [selectionHas(s0, 1, 5), selectionHas(s0, 2, 7), selectionHas(s0, 3, 7), selectionHas(s0, 1, 8), selectionHas(s0, 0, 5), selectionHas(s0, 1, 4)], [true, true, false, false, false, false]);
eq('valid', [isFretSelection({ fret: 1, w: 2, str: 0, n: 1 }), isFretSelection({ fret: 1 }), isFretSelection(null)], [true, false, false]);

console.log(fail ? `${fail} FAILED` : 'ALL SELECTION CHECKS PASSED');
if (fail) process.exit(1);
