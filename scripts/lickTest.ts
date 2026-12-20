// Lick tool maths (v45). Run: npx tsx scripts/lickTest.ts
import { STANDARD_STRINGS, BASS4_STRINGS } from '../src/data/musicTheory';
import { findLickMatches, lickKeepSet, lickKey, sanitizeLick, toggleLickCell, type LickCell } from '../src/data/lick';

let fail = 0;
const check = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fail++;
  console.log(ok ? 'ok  ' : 'FAIL', name, info === undefined ? '' : JSON.stringify(info));
};
const setKey = (cells: LickCell[]) => cells.map(lickKey).sort().join(',');

// Guitar rows: 0 e, 1 B, 2 G, 3 D, 4 A, 5 E
const S = { e: 0, B: 1, G: 2, D: 3, A: 4, E: 5 } as const;
const c = (s: keyof typeof S, fret: number): LickCell => ({ str: S[s], fret });
const pc = (cell: LickCell, t = STANDARD_STRINGS) => (t[cell.str].midi + cell.fret) % 12;

// David's control example: Key C, Degree I: C, D on the A string; F, G on the D string
const lick = [c('A', 3), c('A', 5), c('D', 3), c('D', 5)];
check('control: pitch classes are C D F G', lick.map((x) => pc(x)).join() === '0,2,5,7');
const matches = findLickMatches(lick, STANDARD_STRINGS);
const has = (cells: LickCell[]) => matches.some((m) => setKey(m.cells) === setKey(cells));
const keep = lickKeepSet(lick, matches);
console.log('     matches:', matches.map((m) => `${m.dStr >= 0 ? '+' : ''}${m.dStr}str ${m.octaves >= 0 ? '+' : ''}${m.octaves}oct [${m.cells.map((x) => `${STANDARD_STRINGS[x.str].label}${x.fret}`).join(' ')}]`).join(' | '));
check('control: G on low E fret 3 is NOT shown', !keep.has(lickKey(c('E', 3))));
check('control: 12 frets higher (A15 A17 D15 D17) matches', has([c('A', 15), c('A', 17), c('D', 15), c('D', 17)]));
check('control: onto D/G (D10 D12 G10 G12) matches', has([c('D', 10), c('D', 12), c('G', 10), c('G', 12)]));
check('control: onto G/B with B +1 (G5 G7 B6 B8) matches', has([c('G', 5), c('G', 7), c('B', 6), c('B', 8)]));
check('control: G/B without B shift (G5 G7 B5 B7) does NOT match', !has([c('G', 5), c('G', 7), c('B', 5), c('B', 7)]));
check('control: original is not listed as a match', !has(lick));
check('control: original stays in the keep set', lick.every((x) => keep.has(lickKey(x))));
check('control: every match keeps pitch classes in order', matches.every((m) => m.cells.every((x, i) => pc(x) === pc(lick[i]))));
check('control: every match keeps string offsets', matches.every((m) => m.cells.every((x, i) => x.str - lick[i].str === m.dStr)));
check('control: only octave shifts', matches.every((m) => m.cells.every((x, i) => STANDARD_STRINGS[x.str].midi + x.fret - (STANDARD_STRINGS[lick[i].str].midi + lick[i].fret) === 12 * m.octaves)));
check('control: matches never deform except across G→B', matches.every((m) => {
  // fret offset of each note relative to the first must equal the original's, corrected only by the B string
  const corr = (s: number) => (s <= S.B ? 1 : 0); // B and e sit one fret further after the G→B third
  return m.cells.every((x, i) => (x.fret - m.cells[0].fret) - (lick[i].fret - lick[0].fret) === corr(x.str) - corr(m.cells[0].str));
}));
check('control: all matches on the board', matches.every((m) => m.cells.every((x) => x.fret >= 0 && x.fret <= 24 && x.str >= 0 && x.str < 6)));
check('control: E/A same octave (E8 E10 A8 A10) matches', has([c('E', 8), c('E', 10), c('A', 8), c('A', 10)]));
check('control: B/e (B1 B3 e1 e3) matches', has([c('B', 1), c('B', 3), c('e', 1), c('e', 3)]));
check('control: nothing else (exact list)', setKey(matches.flatMap((m) => m.cells)) === setKey([
  c('A', 15), c('A', 17), c('D', 15), c('D', 17),
  c('E', 8), c('E', 10), c('A', 8), c('A', 10),
  c('E', 20), c('E', 22), c('A', 20), c('A', 22),
  c('D', 10), c('D', 12), c('G', 10), c('G', 12),
  c('D', 22), c('D', 24), c('G', 22), c('G', 24),
  c('G', 5), c('G', 7), c('B', 6), c('B', 8),
  c('G', 17), c('G', 19), c('B', 18), c('B', 20),
  c('B', 1), c('B', 3), c('e', 1), c('e', 3),
  c('B', 13), c('B', 15), c('e', 13), c('e', 15),
]), matches.length);

// a pattern that already spans the G→B third: G string + B string, moved down onto D/G → B note comes back one fret
const gb = [c('G', 5), c('B', 6)]; // C, F
const gbm = findLickMatches(gb, STANDARD_STRINGS);
check('G/B pair moved to D/G loses the +1 (D10 G10)', gbm.some((m) => setKey(m.cells) === setKey([c('D', 10), c('G', 10)])));
check('G/B pair moved to D/G not D10 G11', !gbm.some((m) => setKey(m.cells) === setKey([c('D', 10), c('G', 11)])));

// fewer than 2 notes → no search
check('one note → no matches', findLickMatches([c('A', 3)], STANDARD_STRINGS).length === 0);

// bass: all fourths, rigid moves only
const B = { G: 0, D: 1, A: 2, E: 3 } as const;
const b = (s: keyof typeof B, fret: number): LickCell => ({ str: B[s], fret });
const blick = [b('E', 3), b('E', 5), b('A', 3), b('A', 5)];
const bm = findLickMatches(blick, BASS4_STRINGS);
const bhas = (cells: LickCell[]) => bm.some((m) => setKey(m.cells) === setKey(cells));
check('bass: onto D/G one octave up (D5 D7 G5 G7) matches', bhas([b('D', 5), b('D', 7), b('G', 5), b('G', 7)]));
check('bass: 12 frets higher (E15 E17 A15 A17) matches', bhas([b('E', 15), b('E', 17), b('A', 15), b('A', 17)]));
check('bass: every match is a rigid shift (no exception)', bm.every((m) => m.cells.every((x, i) => x.fret - blick[i].fret === m.cells[0].fret - blick[0].fret)));
check('bass: pitch classes kept', bm.every((m) => m.cells.every((x, i) => pc(x, BASS4_STRINGS) === pc(blick[i], BASS4_STRINGS))));

// clamping at frets 0 / 24
const hi = [c('A', 12), c('A', 14)];
const hm = findLickMatches(hi, STANDARD_STRINGS);
check('clamp: octave down to A0 A2 is kept', hm.some((m) => setKey(m.cells) === setKey([c('A', 0), c('A', 2)])));
check('clamp: octave up (A24 A26) is dropped', !hm.some((m) => m.cells.some((x) => x.fret > 24)));
check('clamp: no negative frets', hm.every((m) => m.cells.every((x) => x.fret >= 0)));
const top = [c('e', 22), c('e', 24)];
check('clamp: e22 e24 has no octave-up match', !findLickMatches(top, STANDARD_STRINGS).some((m) => m.octaves > 0 && m.dStr === 0));
const open = [c('E', 0), c('A', 0)];
check('clamp: E0 A0 has no octave-down match', !findLickMatches(open, STANDARD_STRINGS).some((m) => m.octaves < 0));

// storage helpers
check('sanitize: drops off-board / duplicates on bass', setKey(sanitizeLick([{ str: 5, fret: 3 }, { str: 1, fret: 3 }, { str: 1, fret: 3 }, { str: 0, fret: 25 }, { str: 2, fret: -1 }, 'x'], 4)) === '1-3');
check('sanitize: non-array → []', sanitizeLick({}, 6).length === 0);
check('toggle add / remove', setKey(toggleLickCell(toggleLickCell([c('A', 3)], c('D', 3)), c('A', 3))) === lickKey(c('D', 3)));

console.log(fail ? `${fail} FAILED` : 'ALL LICK CHECKS PASSED');
if (fail) process.exit(1);
