/**
 * Pentatonic box naming: <finger><string> (see docs/box-naming.md).
 */
import {
  getActiveFretboardView,
  getDegreeSpec,
  getPentatonicBoxNames,
  getShapeCells,
  namePentatonicBox,
  STANDARD_STRINGS,
  BASS4_STRINGS,
} from '../src/data/musicTheory.ts';

let fails = 0;
function check(cond: boolean, msg: string) {
  if (!cond) {
    console.log('FAIL', msg);
    fails++;
  } else {
    console.log('OK  ', msg);
  }
}

console.log('=== A minor pentatonic (C / vi) — David reference ===');
{
  const view = getActiveFretboardView('C', 'vi', 'pentatonic');
  const spec = getDegreeSpec('vi');
  const names = getPentatonicBoxNames(view.focusRootChroma, spec.pentatonicOffsets, STANDARD_STRINGS);
  check(names.join(',') === '1E,1D,4A,1A,4E', `A minor boxes: ${names.join(', ')}`);
  // Higher octave of boxes 4 & 5 share names
  for (const [k, expect, hiMin] of [
    [3, '1A', 12],
    [4, '4E', 14],
  ] as const) {
    const shape = getShapeCells(view.focusRootChroma, spec.pentatonicOffsets, 2, k, 24, STANDARD_STRINGS, true);
    const hi = shape.ranges.find((r) => r.min === hiMin) ?? shape.ranges[shape.ranges.length - 1];
    const n = namePentatonicBox(view.focusRootChroma, shape.cells, hi, STANDARD_STRINGS);
    check(n === expect, `A minor box${k + 1} octave @${hi.min}-${hi.max} → ${n} (want ${expect})`);
  }
}

console.log('\n=== C major pentatonic (C / I) ===');
{
  const view = getActiveFretboardView('C', 'I', 'pentatonic');
  const spec = getDegreeSpec('I');
  const names = getPentatonicBoxNames(view.focusRootChroma, spec.pentatonicOffsets, STANDARD_STRINGS);
  console.log('  names:', names.join(', '));
  check(names.length === 5 && names.every((n) => /^[1-4][EADGBe]$/.test(n)), `C major well-formed: ${names.join(', ')}`);
  check(names[0] === '2E', `C major box1 = 2E (got ${names[0]})`);
  check(names[4] === '4E', `C major box5 = 4E (got ${names[4]})`);
}

console.log('\n=== G major pentatonic (G / I) — transposition sanity ===');
{
  const view = getActiveFretboardView('G', 'I', 'pentatonic');
  const spec = getDegreeSpec('I');
  const names = getPentatonicBoxNames(view.focusRootChroma, spec.pentatonicOffsets, STANDARD_STRINGS);
  console.log('  names:', names.join(', '));
  // Same finger-string pattern as C major (shapes transpose)
  const cNames = getPentatonicBoxNames(
    getActiveFretboardView('C', 'I', 'pentatonic').focusRootChroma,
    getDegreeSpec('I').pentatonicOffsets,
    STANDARD_STRINGS
  );
  check(names.join(',') === cNames.join(','), `G major same pattern as C: ${names.join(', ')}`);
}

console.log('\n=== Dorian parallel (C as Dorian) ===');
{
  // Remap: C dorian → Bb / ii
  const view = getActiveFretboardView('Bb', 'ii', 'pentatonic');
  const spec = getDegreeSpec('ii');
  check(view.focusRootChroma === 0, `C dorian focus is C (${view.focusRootChroma})`);
  const names = getPentatonicBoxNames(view.focusRootChroma, spec.pentatonicOffsets, STANDARD_STRINGS);
  console.log('  names:', names.join(', '));
  // Minor pent on C → same as A minor shapes transposed → same finger-string names as A min
  check(names.join(',') === '1E,1D,4A,1A,4E', `C dorian (= C minor pent) names: ${names.join(', ')}`);
}

console.log('\n=== Bass 4-string (C / vi) ===');
{
  const view = getActiveFretboardView('C', 'vi', 'pentatonic');
  const spec = getDegreeSpec('vi');
  const names = getPentatonicBoxNames(view.focusRootChroma, spec.pentatonicOffsets, BASS4_STRINGS);
  console.log('  names:', names.join(', '));
  check(names.length === 5 && names.every((n) => /^[1-4][EADG]$/.test(n)), `Bass names well-formed: ${names.join(', ')}`);
  check(names[0].endsWith('E') || names[0].endsWith('A'), `Bass box1 starts on low string family: ${names[0]}`);
}

console.log(fails ? `\n${fails} FAILED` : '\nALL BOX-NAMING CHECKS PASSED');
process.exit(fails ? 1 : 0);
