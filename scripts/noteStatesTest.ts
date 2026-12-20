// Notes field states by degree number (v46). Run: npx tsx scripts/noteStatesTest.ts
import { getActiveFretboardView, getDegreeSpec, type RomanDegree, type NoteName } from '../src/data/musicTheory';
import { applyNoteFilter, cycleNoteState, filterMatches, migrateSemitoneStates, noteSlots, noteStateOf, type NoteStates } from '../src/data/noteStates';

let fail = 0;
const check = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fail++;
  console.log(ok ? 'ok  ' : 'FAIL', name, info === undefined ? '' : JSON.stringify(info));
};
/** What the Notes field / fretboard show for a key + degree: label → state. */
const shown = (key: NoteName, roman: RomanDegree, st: NoteStates) =>
  Object.fromEntries(noteSlots(getActiveFretboardView(key, roman, 'scale').semitones).map((n) => [n.label, noteStateOf(st, n.deg)]));
const labelsWith = (m: Record<string, string>, s: string) => Object.keys(m).filter((k) => m[k] === s).sort().join(' ');

// all seven modes give degree numbers 1..7 exactly once
for (const r of ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as RomanDegree[]) {
  const degs = noteSlots(getActiveFretboardView('C', r, 'scale').semitones).map((n) => n.deg).join('');
  check(`${r}: degree numbers 1–7 once each`, degs === '1234567', degs);
}

// Ionian 1 / 3 / 5 highlighted (1 by default) → Dorian / Phrygian / Aeolian show 1 b3 5
const hl135: NoteStates = { 3: 'hl', 5: 'hl' };
check('Ionian: 1 3 5 highlighted', labelsWith(shown('C', 'I', hl135), 'hl') === '1 3 5', shown('C', 'I', hl135));
check('Dorian: 1 b3 5 highlighted', labelsWith(shown('C', 'ii', hl135), 'hl') === '1 5 b3', shown('C', 'ii', hl135));
check('Phrygian: 1 b3 5 highlighted', labelsWith(shown('C', 'iii', hl135), 'hl') === '1 5 b3');
check('Aeolian: 1 b3 5 highlighted', labelsWith(shown('C', 'vi', hl135), 'hl') === '1 5 b3');
// Lydian #4 with 4 hidden
check('Lydian: 4 hidden → #4 hidden', labelsWith(shown('C', 'IV', { 4: 'hide' }), 'hide') === '#4', shown('C', 'IV', { 4: 'hide' }));
// Locrian b5 with 5 highlighted
check('Locrian: 5 highlighted → b5 highlighted', labelsWith(shown('C', 'vii°', { 5: 'hl' }), 'hl') === '1 b5', shown('C', 'vii°', { 5: 'hl' }));
check('Mixolydian: 7 hidden → b7 hidden', labelsWith(shown('C', 'V', { 7: 'hide' }), 'hide') === 'b7');
check('Phrygian: 2 and 6 highlighted → b2 b6', labelsWith(shown('C', 'iii', { 2: 'hl', 6: 'hl' }), 'hl') === '1 b2 b6');
// key change keeps states
check('key change keeps states (C, F#, Bb Dorian)', ['C', 'F#', 'Bb'].every((k) => labelsWith(shown(k as NoteName, 'ii', hl135), 'hl') === '1 5 b3'));
// root seed + explicit normal
check('root default highlight', noteStateOf({}, 1) === 'hl' && noteStateOf({}, 3) === 'normal');
check('root explicit normal sticks across modes', labelsWith(shown('C', 'vi', { 1: 'normal' }), 'hl') === '');
// cycling
const c1 = cycleNoteState({}, 3), c2 = cycleNoteState(c1, 3), c3 = cycleNoteState(c2, 3);
check('cycle 3: normal → hl → hide → normal', c1[3] === 'hl' && c2[3] === 'hide' && !(3 in c3));
check('cycle 1: hl → hide → normal (explicit) → hl', (() => { const a = cycleNoteState({}, 1), b = cycleNoteState(a, 1), c = cycleNoteState(b, 1); return a[1] === 'hide' && b[1] === 'normal' && c[1] === 'hl'; })());

// filters set states by degree number
const ion = noteSlots(getActiveFretboardView('C', 'I', 'scale').semitones);
const dor = noteSlots(getActiveFretboardView('C', 'ii', 'scale').semitones);
const pentI = getDegreeSpec('I').pentatonicOffsets; // 0 2 4 7 9
const f1 = applyNoteFilter({}, ion, pentI);
check('Ionian Penta filter hides degrees 4 and 7', Object.keys(f1).filter((k) => f1[k] === 'hide').sort().join() === '4,7', f1);
check('Ionian Penta filter pressed', filterMatches(f1, ion, pentI));
const pentII = getDegreeSpec('ii').pentatonicOffsets; // 0 3 5 7 10 (minor pent)
check('Dorian: Penta not pressed with Ionian pent states', !filterMatches(f1, dor, pentII));
const f2 = applyNoteFilter(f1, dor, pentII);
check('Dorian Penta filter hides degrees 2 and 6 (4, 7 shown again)', Object.keys(f2).filter((k) => f2[k] === 'hide').sort().join() === '2,6', f2);
check('Dorian Penta pressed by degree number', filterMatches(f2, dor, pentII));
check('same filter again → all normal (as before v46: root too)', (() => { const f3 = applyNoteFilter(f2, dor, pentII); return dor.every((x) => noteStateOf(f3, x.deg) === 'normal'); })());
const triadI = getDegreeSpec('I').triadOffsets;
const ft = applyNoteFilter({ 3: 'hl' }, ion, triadI);
check('Triad filter keeps highlight on 3, hides 2 4 6 7', Object.keys(ft).filter((k) => ft[k] === 'hide').sort().join() === '2,4,6,7' && ft[3] === 'hl', ft);
check('Triad filter carries over: Aeolian triad pressed', filterMatches(ft, noteSlots(getActiveFretboardView('A', 'vi', 'scale').semitones), getDegreeSpec('vi').triadOffsets));

// migration from the old semitone-keyed format
check('migrate: 4 hl + 7 hl → 3 hl, 5 hl', JSON.stringify(migrateSemitoneStates({ 4: 'hl', 7: 'hl' })) === JSON.stringify({ 3: 'hl', 5: 'hl' }));
check('migrate: 0 normal → 1 normal', migrateSemitoneStates({ 0: 'normal' })[1] === 'normal');
check('migrate: 6 → 4 (#4), 10/11 → 7, 1/2 → 2, 8/9 → 6', JSON.stringify(migrateSemitoneStates({ 6: 'hide', 10: 'hide', 1: 'hl', 8: 'hide' })) === JSON.stringify({ 4: 'hide', 7: 'hide', 2: 'hl', 6: 'hide' }));
check('migrate: conflict 3 hide + 4 hl → 3 hl', migrateSemitoneStates({ 3: 'hide', 4: 'hl' })[3] === 'hl');
check('migrate: conflict 5 normal + 6 hide → 4 hide', migrateSemitoneStates({ 5: 'normal', 6: 'hide' })[4] === 'hide');
check('migrate: junk ignored', JSON.stringify(migrateSemitoneStates({ 12: 'hl', x: 'hl', 3: 'bad' })) === '{}' && JSON.stringify(migrateSemitoneStates(null)) === '{}');

console.log(fail ? `${fail} FAILED` : 'ALL NOTE STATE CHECKS PASSED');
if (fail) process.exit(1);
