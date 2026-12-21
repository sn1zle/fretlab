// Songbook engine tests. Run: npx tsx scripts/songbookTest.ts
import {
  diatonicChords,
  scaleNotes,
  transposeChord,
  transposeKey,
  transposeSong,
  transposeSongToKey,
  transposeStructure,
  parseStructure,
  parseToken,
  parseHeaderInner,
  parseBarLine,
  simplifyStructure,
  serializeStructure,
  insertChord,
  insertSection,
  insertEmptyBar,
  isEmptyBar,
  groupBarBeats,
  setSectionDynamic,
  toggleChordMark,
  setLineRepeat,
  usedDynamics,
  loadSongs,
  SONGBOOK_STORAGE_KEY,
  EXAMPLE_STRUCTURE,
  MAJOR_KEYS,
  MINOR_KEYS,
  normalizeKey,
  pairTwoUp,
  twoUpPageCount,
  moveInList,
  splitBand,
  sectionNotes,
  insertSectionNote,
  getKeysForMode,
  getMajorKeys,
  getMinorKeys,
  getEnharmonicTwin,
  getKeyEnharmonicSide,
  respellToTwin,
  ENHARMONIC_PAIRS,
  ALL_KEYS,
  DYN_ORDER,
  semitonesBetween,
  type BarLine,
} from '../src/data/songbook.ts';

const ALL_KEYS_LIST = [...ALL_KEYS];
let fail = 0;
let total = 0;
const check = (name: string, ok: boolean, info?: unknown) => {
  total++;
  if (!ok) fail++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok || info === undefined ? '' : JSON.stringify(info));
};
const eq = (name: string, got: unknown, want: unknown) =>
  check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
const chords = (k: string) => diatonicChords(k).map((c) => c.roman + ' ' + c.name).join(', ');

console.log('=== Diatonic chords ===');
eq('G major', chords('G'), 'I G, ii Am, iii Bm, IV C, V D, vi Em, vii° F#°');
eq('Bm minor', chords('Bm'), 'i Bm, ii° C#°, III D, iv Em, v F#m, VI G, VII A');
eq('C major', chords('C'), 'I C, ii Dm, iii Em, IV F, V G, vi Am, vii° B°');
eq('F major (flat)', chords('F'), 'I F, ii Gm, iii Am, IV Bb, V C, vi Dm, vii° E°');
eq('Eb major', chords('Eb'), 'I Eb, ii Fm, iii Gm, IV Ab, V Bb, vi Cm, vii° D°');
eq('Db major', chords('Db'), 'I Db, ii Ebm, iii Fm, IV Gb, V Ab, vi Bbm, vii° C°');
eq('C# major (7 sharps, strict)', chords('C#'), 'I C#, ii D#m, iii E#m, IV F#, V G#, vi A#m, vii° B#°');
eq('Ebm minor (strict Cb)', chords('Ebm'), 'i Ebm, ii° F°, III Gb, iv Abm, v Bbm, VI Cb, VII Db');
eq('C#m minor', chords('C#m'), 'i C#m, ii° D#°, III E, iv F#m, v G#m, VI A, VII B');
eq('F# major (strict E#°)', chords('F#'), 'I F#, ii G#m, iii A#m, IV B, V C#, vi D#m, vii° E#°');
eq('Am', chords('Am'), 'i Am, ii° B°, III C, iv Dm, v Em, VI F, VII G');
eq('Cm (flats)', chords('Cm'), 'i Cm, ii° D°, III Eb, iv Fm, v Gm, VI Ab, VII Bb');
eq('F#m', chords('F#m'), 'i F#m, ii° G#°, III A, iv Bm, v C#m, VI D, VII E');
eq('G#m', chords('G#m'), 'i G#m, ii° A#°, III B, iv C#m, v D#m, VI E, VII F#');
eq('Bbm', chords('Bbm'), 'i Bbm, ii° C°, III Db, iv Ebm, v Fm, VI Gb, VII Ab');
eq('no key -> empty', diatonicChords(''), []);
eq('scale E', scaleNotes('E').join(' '), 'E F# G# A B C# D#');
check('all 24 keys give 7 chords with 7 distinct letters', ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B','Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','G#m','Am','Bbm','Bm']
  .every((k) => new Set(scaleNotes(k).map((n) => n[0])).size === 7 && diatonicChords(k).length === 7));

console.log('=== Key transposition ===');
eq('G +1 -> Ab', transposeKey('G', 1), 'Ab');
eq('G -1 -> F#', transposeKey('G', -1), 'F#');
eq('Bm +2 -> C#m', transposeKey('Bm', 2), 'C#m');
eq('Am +1 -> Bbm', transposeKey('Am', 1), 'Bbm');
eq('Em +4 -> G#m', transposeKey('Em', 4), 'G#m');
eq('C +12 -> C', transposeKey('C', 12), 'C');
eq('semitones G->E', semitonesBetween('G', 'E'), -3);
eq('semitones C->F#', semitonesBetween('C', 'F#'), 6);

console.log('=== Chord transposition ===');
eq('D/F# +2 (D->E)', transposeChord('D/F#', 2, 'D', 'E'), 'E/G#');
eq('D/F# +2 no key', transposeChord('D/F#', 2), 'E/G#');
eq('Am7 G->A', transposeChord('Am7', 2, 'G', 'A'), 'Bm7');
eq('Cmaj7 C->Eb', transposeChord('Cmaj7', 3, 'C', 'Eb'), 'Ebmaj7');
eq('F#° G->F', transposeChord('F#°', -2, 'G', 'F'), 'E°');
eq('Bdim G->Bb (flats)', transposeChord('Bdim', 3, 'G', 'Bb'), 'Ddim');
eq('Csus4 +5 C->F', transposeChord('Csus4', 5, 'C', 'F'), 'Fsus4');
eq('Gsus2 G->Ab', transposeChord('Gsus2', 1, 'G', 'Ab'), 'Absus2');
eq('Cadd9 C->D', transposeChord('Cadd9', 2, 'C', 'D'), 'Dadd9');
eq('Eaug E->F', transposeChord('Eaug', 1, 'E', 'F'), 'Faug');
eq('C+ C->Db', transposeChord('C+', 1, 'C', 'Db'), 'Db+');
eq('E5 E->F#', transposeChord('E5', 2, 'E', 'F#'), 'F#5');
eq('A6 A->Bb', transposeChord('A6', 1, 'A', 'Bb'), 'Bb6');
eq('D9 D->Eb', transposeChord('D9', 1, 'D', 'Eb'), 'Eb9');
eq('C6/9 C->D', transposeChord('C6/9', 2, 'C', 'D'), 'D6/9');
eq('G7b9 G->A', transposeChord('G7b9', 2, 'G', 'A'), 'A7b9');
eq('Bm7b5 C->F', transposeChord('Bm7b5', 5, 'C', 'F'), 'Em7b5');
eq('Bbm7 F->G', transposeChord('Bbm7', 2, 'F', 'G'), 'Cm7');
eq('bVII C in D -> D in E (interval spelling)', transposeChord('C', 2, 'D', 'E'), 'D');
eq('Bb in C -> Db (C->Eb)', transposeChord('Bb', 3, 'C', 'Eb'), 'Db');
eq('E in C -> G# in E (sharps)', transposeChord('E', 4, 'C', 'E'), 'G#');
eq('bVII Bb in C -> Cb in Db (strict)', transposeChord('Bb', 1, 'C', 'Db'), 'Cb');
eq('Ab in Cm -> Cb in Ebm (strict VI)', transposeChord('Ab', 3, 'Cm', 'Ebm'), 'Cb');
eq('Em in C -> Fm in Db', transposeChord('Em', 1, 'C', 'Db'), 'Fm');
eq('B° in C -> C° in Db', transposeChord('B°', 1, 'C', 'Db'), 'C°');
eq('C# in D -> C in Db', transposeChord('C#', -1, 'D', 'Db'), 'C');
eq('sharp key spelling: F -> F# for Bb', transposeChord('Bb', 1, 'F', 'F#'), 'B');
eq('flat key spelling: G -> F, F#m -> Em', transposeChord('F#m', -2, 'G', 'F'), 'Em');
eq('C#m in A -> F: Am', transposeChord('C#m', -4, 'A', 'F'), 'Am');
eq('dynamics kept: Bm◇', transposeChord('Bm◇', 2, 'D', 'E'), 'C#m◇');
eq('dynamics kept: C!!', transposeChord('C!!', 2, 'C', 'D'), 'D!!');
eq('dynamics kept: Am(p)', transposeChord('Am(p)', 2, 'C', 'D'), 'Bm(p)');
eq('legacy build suffix still transposes: G↗', transposeChord('G↗', 2, 'G', 'A'), 'A↗');
eq('dynamics kept: D/F#*', transposeChord('D/F#*', 2, 'D', 'E'), 'E/G#*');
eq('dynamics kept: F✕', transposeChord('F✕', 2, 'C', 'D'), 'G✕');
for (const t of ['NC', 'N.C.', 'x', '%', '-', '✕', 'STOP', '2x', 'Bridge', 'Coda', '(p)', '!!', '◇']) {
  eq('non-chord untouched: ' + t, transposeChord(t, 3, 'C', 'Eb'), t);
}
eq('no key flat chord stays flat', transposeChord('Bb', 2), 'C');
eq('no key: Eb +1 -> E', transposeChord('Eb', 1), 'E');
eq('no key: F -1 -> E', transposeChord('F', -1), 'E');
eq('no key: G +1 -> G#', transposeChord('G', 1), 'G#');
eq('no key: G -1 -> Gb', transposeChord('G', -1), 'Gb');

console.log('=== Structure transposition ===');
{
  const src = '[Strophe · soft]\n| Bm | D/F# | A | E | 2x\n\n[Refrain] 2x\n| C!! | G | Am(p) | F |\nG D Em C\nNote: all stop on F';
  const out = transposeStructure(src, { semis: 2, fromKey: 'G', toKey: 'A' });
  eq('structure +2 G->A', out, '[Strophe · soft]\n| C#m | E/G# | B | F# | 2x\n\n[Refrain] 2x\n| D!! | A | Bm(p) | G |\nA E F#m D\nNote: all stop on F');
  const song = transposeSong({ key: 'G', structure: src }, -2);
  eq('song key G -2 -> F', song.key, 'F');
  check('song chords G -2 use flats (Bb)', song.structure.includes('| Am | C/E | G | D | 2x') && song.structure.includes('| Bb!! | F | Gm(p) | Eb |'), song.structure);
  const back = transposeSong(song, 2);
  eq('round trip -2 then +2 restores', back.structure, src);
  const toE = transposeSongToKey({ key: 'G', structure: '| G | Em | C | D |' }, 'E');
  eq('to key E', toE, { key: 'E', structure: '| E | C#m | A | B |' });
  const noKey = transposeSong({ key: '', structure: '| C | G |' }, 2);
  eq('no key: chords only', noKey, { key: '', structure: '| D | A |' });
  eq('song +12 unchanged', transposeSong({ key: 'G', structure: '| G |' }, 12), { key: 'G', structure: '| G |' });
}

console.log('=== Parser ===');
{
  eq('header dyn ·', parseHeaderInner('Strophe · soft'), { name: 'Strophe', dynamic: 'soft', note: '' });
  eq('header dyn !!', parseHeaderInner('Refrain !!'), { name: 'Refrain', dynamic: 'hard', note: '' });
  eq('header dyn ◇', parseHeaderInner('Intro ◇'), { name: 'Intro', dynamic: 'ring', note: '' });
  eq('header dyn p', parseHeaderInner('Strophe · p'), { name: 'Strophe', dynamic: 'soft', note: '' });
  eq('legacy header ↗ -> no dynamic, name clean', parseHeaderInner('Pre-Chorus ↗'), { name: 'Pre-Chorus', dynamic: null, note: '' });
  eq('legacy header · build -> no dynamic', parseHeaderInner('Pre-Chorus · build'), { name: 'Pre-Chorus', dynamic: null, note: '' });
  eq('build is no longer a dynamic', parseHeaderInner('Bridge build').dynamic, null);
  eq('header dyn ✕', parseHeaderInner('Bridge · ✕'), { name: 'Bridge', dynamic: 'stop', note: '' });
  eq('header without dyn', parseHeaderInner('Pre-Chorus'), { name: 'Pre-Chorus', dynamic: null, note: '' });
  eq('header "Strophe 2" keeps name', parseHeaderInner('Strophe 2'), { name: 'Strophe 2', dynamic: null, note: '' });
  const p = parseStructure(EXAMPLE_STRUCTURE);
  eq('example: 5 sections', p.sections.length, 5);
  eq('example: names', p.sections.map((s) => s.name + '/' + s.dynamic), ['Intro/ring', 'Strophe/soft', 'Refrain/hard', 'Strophe/soft', 'Refrain/hard']);
  const l = p.sections[2].items[0] as BarLine;
  eq('refrain line repeat 2', l.repeat, 2);
  eq('refrain line bars', l.bars.map((b) => b.raw), ['C', 'G', 'Am', 'F']);
  const last = p.sections[4].items[2] as BarLine;
  eq('chord marks parsed', last.bars.map((b) => b.tokens[0].kind === 'chord' ? b.tokens[0].marks : []), [['ring'], ['ring'], ['ring'], ['stop']]);
  eq('token C!!', parseToken('C!!'), { kind: 'chord', raw: 'C!!', chord: 'C', marks: ['hard'] });
  eq('token C!', parseToken('C!').kind === 'chord' && parseToken('C!'), { kind: 'chord', raw: 'C!', chord: 'C', marks: ['accent'] });
  eq('token Am(soft)', (parseToken('Am(soft)') as { marks: string[] }).marks, ['soft']);
  eq('token G(ring)', (parseToken('G(ring)') as { marks: string[] }).marks, ['ring']);
  eq('token STOP', parseToken('STOP').kind, 'stop');
  eq('token NC', parseToken('NC').kind, 'stop');
  eq('token ✕', parseToken('✕').kind, 'stop');
  eq('token %', parseToken('%').kind, 'symbol');
  eq('token Bridge = text', parseToken('Bridge').kind, 'text');
  eq('bar line w/o closing pipe', parseBarLine('| C | G')!.bars.map((b) => b.raw), ['C', 'G']);
  eq('bar line x3 form', parseBarLine('| C | G | x3')!.repeat, 3);
  eq('bar line (4x) form', parseBarLine('| C | G | (4x)')!.repeat, 4);
  eq('bar line note kept', parseBarLine('| C | G | 2x last time slow')!.note, 'last time slow');
  eq('two chords in one bar', parseBarLine('| C G | Am |')!.bars[0].tokens.length, 2);
  const h = parseStructure('[Refrain · hard] (as above) 2x\n[Solo] 4x\n| Em |');
  eq('as above + repeat parsed', [h.sections[0].asAbove, h.sections[0].repeat, h.sections[0].dynamic], [true, 2, 'hard']);
  eq('section repeat 4x', h.sections[1].repeat, 4);
  const b = parseStructure('[Strophe]\n{\n| A | B |\n| C | D |\n} 2x\n| E |');
  eq('block parsed', b.sections[0].items[0].kind === 'block' && b.sections[0].items[0].repeat, 2);
  eq('block lines', b.sections[0].items[0].kind === 'block' && b.sections[0].items[0].lines.length, 2);
  eq('lines before first header -> unnamed section', parseStructure('| C |\n[Intro]\n| D |').sections[0].header, null);
  eq('serialize round trip example', serializeStructure(parseStructure(EXAMPLE_STRUCTURE)), EXAMPLE_STRUCTURE);
  eq('used dynamics example', [...usedDynamics(p)].sort(), ['hard', 'ring', 'soft', 'stop']);
}

console.log('=== Simplify ===');
{
  const s1 = simplifyStructure('[Refrain]\n| C | G | Am | F |\n| C | G | Am | F |');
  eq('two identical lines -> 2x', s1.text, '[Refrain]\n| C | G | Am | F | 2x');
  eq('stats lines 1', s1.stats.lines, 1);
  eq('message', s1.message, 'Collapsed 1 repeated line');
  eq('existing repeat summed', simplifyStructure('[A]\n| C | G | 2x\n| C | G |').text, '[A]\n| C | G | 3x');
  eq('whitespace ignored', simplifyStructure('[A]\n|C|G|\n|  C  |   G |').text, '[A]\n| C | G | 2x');
  eq('different dynamics not merged', simplifyStructure('[A]\n| C | G |\n| C!! | G |').changed, false);
  const blk = simplifyStructure('[Strophe]\n| Bm | D | A | E |\n| Am | G | C | F |\n| Bm | D | A | E |\n| Am | G | C | F |\n| Em | Em | D | D |');
  eq('2-line block repeated', blk.text, '[Strophe]\n{\n| Bm | D | A | E |\n| Am | G | C | F |\n} 2x\n| Em | Em | D | D |');
  const whole = simplifyStructure('[Strophe]\n| Bm | D |\n| Am | G |\n| Bm | D |\n| Am | G |');
  eq('block = whole section -> section 2x', whole.text, '[Strophe] 2x\n| Bm | D |\n| Am | G |');
  const three = simplifyStructure('[S]\n| A |\n| B |\n| C |\n| A |\n| B |\n| C |\n| A |\n| B |\n| C |\n| D |');
  eq('3-line block x3', three.text, '[S]\n{\n| A |\n| B |\n| C |\n} 3x\n| D |');
  const absorb = simplifyStructure('[S]\n{\n| A |\n| B |\n} 2x\n| A |\n| B |\n| C |');
  eq('block absorbs following copy', absorb.text, '[S]\n{\n| A |\n| B |\n} 3x\n| C |');
  const secs = simplifyStructure('[Refrain]\n| C | G |\n\n[Refrain]\n| C | G |');
  eq('consecutive identical sections -> 2x', secs.text, '[Refrain] 2x\n| C | G |');
  const sum = simplifyStructure('[Refrain] 2x\n| C | G |\n\n[Refrain]\n| C | G |');
  eq('section repeats summed', sum.text, '[Refrain] 3x\n| C | G |');
  const above = simplifyStructure('[Strophe]\n| Bm | D |\n\n[Refrain]\n| C | G |\n\n[Strophe]\n| Bm | D |\n\n[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain]\n| C | G |');
  eq('later identical sections -> as above', above.text, '[Strophe]\n| Bm | D |\n\n[Refrain]\n| C | G |\n\n[Strophe] (as above)\n\n[Refrain] (as above)\n\n[Bridge]\n| Em |\n\n[Refrain] (as above)');
  eq('as above stats', above.stats.asAbove, 3);
  const hard = simplifyStructure('[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain · hard]\n| C | G |');
  eq('different intensity keeps its dynamic', hard.text, '[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain · hard] (as above)');
  const diff = simplifyStructure('[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain]\n| C | G | Am |');
  eq('different bars kept', diff.changed, false);
  const consecAbove = simplifyStructure('[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain]\n| C | G |\n\n[Refrain]\n| C | G |');
  eq('consecutive later copies -> as above 2x', consecAbove.text, '[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain] (as above) 2x');
  const ex = simplifyStructure(EXAMPLE_STRUCTURE);
  eq('example song simplify', ex.text, '[Intro · ring]\n| Bm | G | D | A |\n\n[Strophe · soft]\n| Bm | D | A | E |\n| Am | G | C | F |\n\n[Refrain · hard]\n| C | G | Am | F | 2x\n\n[Strophe · soft] (as above)\n\n[Refrain · hard]\n| C | G | Am | F | 2x\n| C◇ | G◇ | Am◇ | F✕ |');
  eq('example message', ex.message, 'Collapsed 1 repeated line, 1 section → as above');
  const david = '[Strophe]\n| Bm | D | A | E |\n| Am | G | C | F |\n\n[Refrain]\n| C | G | Am | F | 2x';
  const dv = simplifyStructure(david);
  eq('David example already simple', [dv.changed, dv.text, dv.message], [false, david, 'Already as simple as possible']);
  for (const [name, src] of [
    ['lines', '[A]\n| C | G |\n| C | G |\n| C | G |'],
    ['blocks', blk.text],
    ['whole', '[Strophe]\n| Bm | D |\n| Am | G |\n| Bm | D |\n| Am | G |'],
    ['above', '[Strophe]\n| Bm | D |\n\n[Refrain]\n| C | G |\n\n[Strophe]\n| Bm | D |\n\n[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain]\n| C | G |'],
    ['hard', '[Refrain]\n| C | G |\n\n[Bridge]\n| Em |\n\n[Refrain · hard]\n| C | G |'],
    ['example', EXAMPLE_STRUCTURE],
    ['mixed', '| C |\n| C |\n[Intro · ring]\n| G◇ | G◇ |\n| G◇ | G◇ |\n[Strophe]\n| A | B |\n| C | D |\n| A | B |\n| C | D |\n[Strophe]\n| A | B |\n| C | D |\n| A | B |\n| C | D |\nlast time: stop\n[Refrain] 2x\n| C | G |'],
  ] as const) {
    const once = simplifyStructure(src);
    const twice = simplifyStructure(once.text);
    check('idempotent: ' + name, twice.text === once.text && twice.changed === false && twice.message === 'Already as simple as possible', { once: once.text, twice: twice.text });
  }
  const mixed = simplifyStructure('[Intro · ring]\n| G◇ | G◇ |\n| G◇ | G◇ |\n[Strophe]\n| A | B |\n| C | D |\n| A | B |\n| C | D |\n[Strophe]\n| A | B |\n| C | D |\n| A | B |\n| C | D |');
  eq('mixed: whole-section blocks + merge sections', mixed.text, '[Intro · ring]\n| G◇ | G◇ | 2x\n\n[Strophe] 4x\n| A | B |\n| C | D |');
}

console.log('=== Editor helpers ===');
{
  let r = insertChord('[Strophe]\n| ', 12, 'Bm');
  eq('insert into empty bar line', r.text, '[Strophe]\n| Bm |');
  r = insertChord(r.text, r.caret, 'D');
  eq('append next chord', r.text, '[Strophe]\n| Bm | D |');
  r = insertChord('[Strophe]\n', 10, 'G');
  eq('empty line starts bar line', r.text, '[Strophe]\n| G |');
  r = insertChord('[Strophe]', 3, 'G');
  eq('on header -> new bar line below', r.text, '[Strophe]\n| G |');
  r = insertChord('| C | G | 2x', 12, 'Am');
  eq('line with repeat -> new line', r.text, '| C | G | 2x\n| Am |');
  r = insertSection('| C |', 5, 'Refrain');
  eq('insert section', [r.text, r.caret], ['| C |\n\n[Refrain]\n| ', 19]);
  let d = setSectionDynamic('[Refrain]\n| C | G |', 14, 'hard');
  eq('section dyn set', d?.text, '[Refrain · hard]\n| C | G |');
  d = setSectionDynamic(d!.text, 3, 'hard');
  eq('section dyn toggled off', d?.text, '[Refrain]\n| C | G |');
  d = setSectionDynamic('[Refrain · soft] 2x\n| C |', 20, 'ring');
  eq('section dyn replaced, repeat kept', d?.text, '[Refrain · ring] 2x\n| C |');
  eq('no header -> null', setSectionDynamic('| C |', 2, 'hard'), null);
  let m = toggleChordMark('| C | G |', 3, 'ring');
  eq('chord ring', m.text, '| C◇ | G |');
  m = toggleChordMark(m.text, 3, 'ring');
  eq('chord ring toggled off', m.text, '| C | G |');
  m = toggleChordMark('| Am | G |', 4, 'soft');
  eq('chord soft (caret after token)', m.text, '| Am(p) | G |');
  m = toggleChordMark('| C! |', 3, 'hard');
  eq('hard replaces single accent toggle', m.text, '| C |');
  m = toggleChordMark('| C◇ |', 3, 'hard');
  eq('marks combine', m.text, '| C◇!! |');
  m = toggleChordMark('|  |', 2, 'stop');
  eq('stop symbol inserted', m.text, '| ✕ |');
  let rp = setLineRepeat('| C | G |', 3, 2);
  eq('line repeat set', rp?.text, '| C | G | 2x');
  rp = setLineRepeat(rp!.text, 3, 4);
  eq('line repeat replaced', rp?.text, '| C | G | 4x');
  rp = setLineRepeat(rp!.text, 3, 4);
  eq('line repeat toggled off', rp?.text, '| C | G |');
  rp = setLineRepeat('[Refrain]\n| C |', 3, 2);
  eq('section repeat set', rp?.text, '[Refrain] 2x\n| C |');
  eq('text line -> null', setLineRepeat('hello', 2, 2), null);
}

console.log('=== Empty bars & multi-chord bars ===');
{
  const kinds = (line: string) => parseBarLine(line)!.bars.map((b) => (isEmptyBar(b) ? '∅' : b.tokens.map((x) => x.kind).join('+')));
  eq('blank bar between pipes', kinds('| Bm | | A | E |'), ['chord', '∅', 'chord', 'chord']);
  eq('wide blank bar', kinds('| Bm |    | A |'), ['chord', '∅', 'chord']);
  eq('only blank bar', kinds('|   |'), ['∅']);
  eq('rest - = empty bar', kinds('| Bm | - | A | E |'), ['chord', '∅', 'chord', 'chord']);
  eq('rest – and _ = empty bar', kinds('| – | _ |'), ['∅', '∅']);
  eq('chord + rest beat in one bar', kinds('| C - | G |'), ['chord+rest', 'chord']);
  eq('rest token kind', parseToken('-').kind, 'rest');
  eq('empty bar keeps repeat', parseBarLine('| Bm | | 2x')!.repeat, 2);
  eq('two chords per bar', kinds('| C G | Am F |'), ['chord+chord', 'chord+chord']);
  eq('three and four chords per bar', kinds('| C G Am | F G Am C |'), ['chord+chord+chord', 'chord+chord+chord+chord']);
  const slash = parseBarLine('| D/F# G | A |')!.bars[0].tokens;
  eq('slash chord not split', slash.map((x) => (x.kind === 'chord' ? x.chord : x.raw)), ['D/F#', 'G']);
  const dyn = parseBarLine('| C◇ G!! | Am(p) F |')!.bars.map((b) => b.tokens.map((x) => (x.kind === 'chord' ? x.marks : [])));
  eq('individual dynamics per chord', dyn, [[['ring'], ['hard']], [['soft'], []]]);
  eq('serialize empty bar', serializeStructure(parseStructure('[A]\n| Bm | | A | E |')), '[A]\n| Bm | | A | E |');
  eq('serialize normalizes spacing', serializeStructure(parseStructure('[A]\n|Bm||A|   |')), '[A]\n| Bm | | A | |');
  eq('serialize split bar', serializeStructure(parseStructure('[A]\n|C   G|Am F|')), '[A]\n| C G | Am F |');
  eq('rest not a dynamic', [...usedDynamics(parseStructure('| C - | - | |'))], []);

  const ctx = { semis: 2, fromKey: 'C', toKey: 'D' };
  eq('transpose keeps empty bars', transposeStructure('| Bm | | A | - |\n| – | _ |', { semis: 2, fromKey: 'D', toKey: 'E' }), '| C#m | | B | - |\n| – | _ |');
  eq('transpose split bars', transposeStructure('| C G | Am F |', ctx), '| D A | Bm G |');
  eq('transpose split bars w/ dynamics', transposeStructure('| C◇ G!! | Am(p) F✕ |', ctx), '| D◇ A!! | Bm(p) G✕ |');
  eq('transpose 4 chords in a bar', transposeStructure('| C G Am F |', ctx), '| D A Bm G |');
  eq('transpose slash + non-chords', transposeStructure('| D/F# G | NC | C - | ✕ |', { semis: 2, fromKey: 'D', toKey: 'E' }), '| E/G# A | NC | D - | ✕ |');
  eq('transpose split bar to flats', transposeStructure('| G D/F# | Em |', { semis: -2, fromKey: 'G', toKey: 'F' }), '| F C/E | Dm |');

  eq('simplify: | | and |   | match', simplifyStructure('[A]\n| Bm | | A |\n| Bm |   | A |').text, '[A]\n| Bm | | A | 2x');
  eq('simplify: | | and | - | match', simplifyStructure('[A]\n| Bm | | A |\n| Bm | - | A |').text, '[A]\n| Bm | | A | 2x');
  eq('simplify: split bars, spacing ignored', simplifyStructure('[A]\n| C G | Am F |\n| C  G | Am   F |').text, '[A]\n| C G | Am F | 2x');
  eq('simplify: different split not merged', simplifyStructure('[A]\n| C G | Am |\n| C | G Am |').changed, false);
  eq('simplify: split dynamics differ', simplifyStructure('[A]\n| C◇ G | Am |\n| C G | Am |').changed, false);
  eq('simplify: empty bar vs chord not merged', simplifyStructure('[A]\n| C | |\n| C | C |').changed, false);
  const sb = simplifyStructure('[A]\n| C G | Am |\n| F | |\n| C G | Am |\n| F | |');
  eq('simplify: block with split + empty bars -> section 2x', sb.text, '[A] 2x\n| C G | Am |\n| F | |');
  check('simplify idempotent (split/empty)', simplifyStructure(sb.text).changed === false);

  let r = insertChord('| C | G |', 3, 'D');
  eq('chip after chord -> same bar', [r.text, r.caret], ['| C D | G |', 5]);
  r = insertChord(r.text, r.caret, 'Em');
  eq('third chord same bar', r.text, '| C D Em | G |');
  r = insertChord('| C | G |', 5, 'D');
  eq('chip right after | -> new bar', [r.text, r.caret], ['| C | D | G |', 9]);
  eq('chip before next chord (after "| ") -> new bar', insertChord('| C | G |', 6, 'D').text, '| C | D | G |');
  eq('chip at line end -> new bar', insertChord('| C | G |', 9, 'D').text, '| C | G | D |');
  r = insertChord('| C |  | G |', 6, 'D');
  eq('chip in empty bar -> fills it', [r.text, r.caret], ['| C | D | G |', 7]);
  eq('shift: always new bar', insertChord('| C | G |', 3, 'D', 'bar').text, '| C | D | G |');
  eq('chip after chord in unclosed line -> same bar', insertChord('| C', 3, 'G').text, '| C G |');
  eq('shift at end of unclosed line -> new bar', insertChord('| C', 3, 'G', 'bar').text, '| C | G |');
  eq('empty bar at line end', insertEmptyBar('| C | G |', 9).text, '| C | G | - |');
  eq('empty bar after current bar', insertEmptyBar('| C | G |', 3).text, '| C | - | G |');
  eq('empty bar on empty line', insertEmptyBar('', 0).text, '| - |');
  eq('empty bar on header', insertEmptyBar('[A]', 3).text, '[A]\n| - |');
  eq('empty bar on repeated line -> new line', insertEmptyBar('| C | 2x', 8).text, '| C | 2x\n| - |');
  eq('mark on 2nd chord of split bar', toggleChordMark('| C G |', 5, 'ring').text, '| C G◇ |');
  eq('mark on 1st chord of split bar', toggleChordMark('| C G |', 3, 'hard').text, '| C!! G |');
}

console.log('=== Beat hold / ===');
{
  const toks = (line: string) => parseBarLine(line)!.bars.map((b) => b.tokens.map((x) => x.kind + ':' + x.raw).join(' '));
  eq('hold token kind', parseToken('/').kind, 'hold');
  eq('| Bm / D C |', toks('| Bm / D C |'), ['chord:Bm hold:/ chord:D chord:C']);
  eq('| C / / G |', toks('| C / / G |'), ['chord:C hold:/ hold:/ chord:G']);
  eq('slash chord stays one chord', toks('| D/F# / G |'), ['chord:D/F# hold:/ chord:G']);
  eq('hold vs rest vs stop distinct', toks('| C / - ✕ |'), ['chord:C hold:/ rest:- stop:✕']);
  check('bar with hold is not an empty bar', !isEmptyBar(parseBarLine('| / |')!.bars[0]));
  eq('hold not a dynamic', [...usedDynamics(parseStructure('| Bm / D C |'))], []);
  eq('transpose | Bm / D C |', transposeStructure('| Bm / D C |', { semis: 2, fromKey: 'D', toKey: 'E' }), '| C#m / E D |');
  eq('transpose | D/F# / G |', transposeStructure('| D/F# / G |', { semis: 2, fromKey: 'D', toKey: 'E' }), '| E/G# / A |');
  eq('transpose holds + dynamics', transposeStructure('| C!! / / G◇ |', { semis: -2, fromKey: 'C', toKey: 'Bb' }), '| Bb!! / / F◇ |');
  eq('transpose chord-only line with holds', transposeStructure('C / G /', { semis: 2, fromKey: 'C', toKey: 'D' }), 'D / A /');
  eq('simplify merges identical hold lines', simplifyStructure('[A]\n| Bm / D C |\n| Bm  /  D C |').text, '[A]\n| Bm / D C | 2x');
  eq('simplify keeps hold position', simplifyStructure('[A]\n| Bm / D C |\n| Bm D / C |').changed, false);
  eq('simplify hold vs rest differ', simplifyStructure('[A]\n| Bm / D C |\n| Bm - D C |').changed, false);
  eq('serialize keeps holds', serializeStructure(parseStructure('[A]\n|Bm / D C|')), '[A]\n| Bm / D C |');
  eq('hold button after chord -> same bar', insertChord('| Bm | A |', 4, '/').text, '| Bm / | A |');
  check('idempotent with holds', simplifyStructure(simplifyStructure('[A]\n| C / / G |\n| C / / G |').text).changed === false);
}

console.log('=== Beat groups (render) ===');
{
  const g = (line: string) => groupBarBeats(parseBarLine(line)!.bars[0].tokens).map((x) => (x.token ? x.token.raw : '·') + '×' + x.span);
  eq('| Bm / D C |', g('| Bm / D C |'), ['Bm×2', 'D×1', 'C×1']);
  eq('| C / / G |', g('| C / / G |'), ['C×3', 'G×1']);
  eq('| Em7 / A7sus4 / |', g('| Em7 / A7sus4 / |'), ['Em7×2', 'A7sus4×2']);
  eq('leading hold -> spacer', g('| / G |'), ['·×1', 'G×1']);
  eq('two leading holds -> one spacer', g('| / / G C |'), ['·×2', 'G×1', 'C×1']);
  eq('slash chord + hold', g('| D/F# / G |'), ['D/F#×2', 'G×1']);
  eq('rest extended by hold', g('| C - / G |'), ['C×1', '-×2', 'G×1']);
  eq('no holds unchanged', g('| C G Am F |'), ['C×1', 'G×1', 'Am×1', 'F×1']);
  check('spans sum to token count', [ '| Bm / D C |', '| / / G C |', '| C / / / |' ].every((l) => {
    const toks = parseBarLine(l)!.bars[0].tokens;
    return groupBarBeats(toks).reduce((a, x) => a + x.span, 0) === toks.length;
  }));
}

console.log('=== Dynamics set (v51) ===');
{
  eq('DYN_ORDER is ring/soft/hard/stop/band', DYN_ORDER, ['ring', 'soft', 'hard', 'stop', 'band']);
  eq('section aliases', ['ring', '◇', 'soft', 'p', 'hard', '!!', 'heavy', 'stop', '✕', 'break'].map((x) => parseHeaderInner('Refrain · ' + x).dynamic), ['ring', 'ring', 'soft', 'soft', 'hard', 'hard', 'hard', 'stop', 'stop', 'stop']);
  const marks = (tok: string) => { const x = parseToken(tok); return x.kind === 'chord' ? x.marks : x.kind; };
  eq('Bm◇ / Bm(ring)', [marks('Bm◇'), marks('Bm(ring)')], [['ring'], ['ring']]);
  eq('Am(p) / Am(soft)', [marks('Am(p)'), marks('Am(soft)')], [['soft'], ['soft']]);
  eq('C!! / C(hard) / C!', [marks('C!!'), marks('C(hard)'), marks('C!')], [['hard'], ['hard'], ['accent']]);
  eq('F✕', marks('F✕'), ['stop']);
  eq('legacy G↗ = plain chord', marks('G↗'), []);
  eq('legacy G(build) = plain chord', marks('G(build)'), []);
  eq('STOP / NC = stop', [parseToken('STOP').kind, parseToken('NC').kind], ['stop', 'stop']);
  eq('used dynamics: accent counts as hard', [...usedDynamics(parseStructure('| C! | G↗ |'))], ['hard']);
  eq('toggle hard on C(hard) removes it', toggleChordMark('| C(hard) |', 3, 'hard').text, '| C |');
  eq('toggle ring adds ◇', toggleChordMark('| Am |', 3, 'ring').text, '| Am◇ |');
  eq('toggle soft adds (p)', toggleChordMark('| Am |', 3, 'soft').text, '| Am(p) |');
  check('example has no build', !/build|↗/.test(EXAMPLE_STRUCTURE));
}

console.log('=== Standard keys (v53) ===');
{
  eq('MAJOR_KEYS', [...MAJOR_KEYS], ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
  eq('MINOR_KEYS', [...MINOR_KEYS], ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']);
  eq('C +1 -> Db', transposeKey('C', 1), 'Db');
  eq('D -1 -> Db', transposeKey('D', -1), 'Db');
  eq('Dm +1 -> Ebm', transposeKey('Dm', 1), 'Ebm');
  eq('Em -1 -> Ebm', transposeKey('Em', -1), 'Ebm');
  eq('F +1 -> F#', transposeKey('F', 1), 'F#');
  eq('enharmonic keys are first-class', ['C#', 'D#m', 'Gb', 'A#m', 'Abm', 'Db', 'Ebm', 'Bbm', 'D#', 'Dbm', 'H', ''].map(normalizeKey), ['C#', 'D#m', 'Gb', 'A#m', 'Abm', 'Db', 'Ebm', 'Bbm', 'Eb', 'C#m', '', '']);
  const legacy = loadSongs({ getItem: () => '[{"id":"a","title":"Old","key":"C#","structure":"| C# | F# |"},{"id":"b","title":"Old2","key":"D#m","structure":"| D#m |"}]' });
  eq('saved C# / D#m songs keep their key', legacy.map((x) => [x.key, x.structure]), [['C#', '| C# | F# |'], ['D#m', '| D#m |']]);
  eq('legacy C# song transposes', transposeSong({ key: 'C#', structure: '| C# | Fm | F# | G# |' }, 1), { key: 'D', structure: '| D | F#m | G | A |' });
  eq('C -> Db song', transposeSong({ key: 'C', structure: '| C | Em | G | Am | Bdim |' }, 1), { key: 'Db', structure: '| Db | Fm | Ab | Bbm | Cdim |' });
  eq('Db -> D song', transposeSong({ key: 'Db', structure: '| Db | Fm | Ab | Bbm |' }, 1), { key: 'D', structure: '| D | F#m | A | Bm |' });
  eq('Ebm -> Em song', transposeSongToKey({ key: 'Ebm', structure: '| Ebm | B | Gb | Db |' }, 'Em'), { key: 'Em', structure: '| Em | C | G | D |' });
  check('diatonic chords transpose to the target key\'s diatonic chords, never ##/bb', ALL_KEYS_LIST.every((from) => ALL_KEYS_LIST.filter((k) => k.endsWith('m') === from.endsWith('m')).every((to) => {
    const out = transposeSongToKey({ key: from, structure: diatonicChords(from).map((c) => '| ' + c.name + ' |').join('\n') }, to).structure;
    return !/(##|bb)/.test(out) && out === diatonicChords(to).map((c) => '| ' + c.name + ' |').join('\n');
  })));
  check('no chromatic chord in any key uses ##/bb', ALL_KEYS_LIST.every((k) => [...Array(12).keys()].every((c) => ['', 'm', '°', '7'].every((q) => {
    const out = transposeChord(['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][c] + q, 0, 'C', k);
    return !/(##|bb)/.test(out);
  }))));
}

console.log('=== Diatonic chords, all 24 keys (v53) ===');
{
  const want: Record<string, string> = {
    C: 'C Dm Em F G Am B°', Db: 'Db Ebm Fm Gb Ab Bbm C°', D: 'D Em F#m G A Bm C#°', Eb: 'Eb Fm Gm Ab Bb Cm D°',
    E: 'E F#m G#m A B C#m D#°', F: 'F Gm Am Bb C Dm E°', 'F#': 'F# G#m A#m B C# D#m E#°', G: 'G Am Bm C D Em F#°',
    Ab: 'Ab Bbm Cm Db Eb Fm G°', A: 'A Bm C#m D E F#m G#°', Bb: 'Bb Cm Dm Eb F Gm A°', B: 'B C#m D#m E F# G#m A#°',
    Cm: 'Cm D° Eb Fm Gm Ab Bb', 'C#m': 'C#m D#° E F#m G#m A B', Dm: 'Dm E° F Gm Am Bb C', Ebm: 'Ebm F° Gb Abm Bbm Cb Db',
    'C#': 'C# D#m E#m F# G# A#m B#°', Gb: 'Gb Abm Bbm Cb Db Ebm F°', 'D#m': 'D#m E#° F# G#m A#m B C#',
    Abm: 'Abm Bb° Cb Dbm Ebm Fb Gb', 'A#m': 'A#m B#° C# D#m E#m F# G#',
    Em: 'Em F#° G Am Bm C D', Fm: 'Fm G° Ab Bbm Cm Db Eb', 'F#m': 'F#m G#° A Bm C#m D E', Gm: 'Gm A° Bb Cm Dm Eb F',
    'G#m': 'G#m A#° B C#m D#m E F#', Am: 'Am B° C Dm Em F G', Bbm: 'Bbm C° Db Ebm Fm Gb Ab', Bm: 'Bm C#° D Em F#m G A',
  };
  for (const k of ALL_KEYS_LIST) eq('diatonic ' + k, diatonicChords(k).map((c) => c.name).join(' '), want[k]);
}

console.log('=== Contextual chromatic spelling (v53) ===');
{
  // Chords written in C (from) moved to a target key: semitone offset from the target tonic picks the slot.
  const inKey = (chord: string, key: string) => {
    const semis = semitonesBetween('C', key);
    return transposeChord(chord, semis, 'C', key);
  };
  const inMinor = (chord: string, key: string) => transposeChord(chord, semitonesBetween('Am', key), 'Am', key);
  // Major: bII / #I°
  eq('bII Db in C', inKey('Db', 'C'), 'Db');
  eq('bII Eb in D', inKey('Db', 'D'), 'Eb');
  eq('bII Ab in G', inKey('Db', 'G'), 'Ab');
  eq('#I° C#° in C', inKey('C#°', 'C'), 'C#°');
  eq('#I° D#° in D', inKey('C#°', 'D'), 'D#°');
  eq('#I° G#dim in G', inKey('C#dim', 'G'), 'G#dim');
  eq('#I° C#m7b5 in C', inKey('Dbm7b5', 'C'), 'C#m7b5');
  // bIII
  eq('bIII Eb in C', inKey('Eb', 'C'), 'Eb');
  eq('bIII Bb in G', inKey('Eb', 'G'), 'Bb');
  eq('bIII F in D', inKey('Eb', 'D'), 'F');
  // #IV / V/V
  eq('#IV F# in C', inKey('F#', 'C'), 'F#');
  eq('#IV C# in G', inKey('F#', 'G'), 'C#');
  eq('#IV B in F', inKey('F#', 'F'), 'B');
  eq('#IV E#° in B (strict)', inKey('F#°', 'B'), 'E#°');
  // bVI / #V°
  eq('bVI Ab in C', inKey('Ab', 'C'), 'Ab');
  eq('bVI Eb in G', inKey('Ab', 'G'), 'Eb');
  eq('bVI Bb in D', inKey('Ab', 'D'), 'Bb');
  eq('#V° G#° in C', inKey('G#°', 'C'), 'G#°');
  eq('#V° D#° in G', inKey('G#°', 'G'), 'D#°');
  eq('#V° A#dim in D', inKey('Abdim', 'D'), 'A#dim');
  // bVII
  eq('bVII Bb in C', inKey('Bb', 'C'), 'Bb');
  eq('bVII F in G', inKey('Bb', 'G'), 'F');
  eq('bVII C in D', inKey('Bb', 'D'), 'C');
  eq('bVII Eb in F', inKey('Bb', 'F'), 'Eb');
  eq('bVII E in F# (no Fb)', inKey('Bb', 'F#'), 'E');
  // Minor: bII Neapolitan
  eq('min bII Bb in Am', inMinor('Bb', 'Am'), 'Bb');
  eq('min bII Eb in Dm', inMinor('Bb', 'Dm'), 'Eb');
  // V/iv (major III#)
  eq('V/iv C# in Am', inMinor('C#', 'Am'), 'C#');
  eq('V/iv F# in Dm', inMinor('C#', 'Dm'), 'F#');
  eq('V/iv G# in Em', inMinor('C#', 'Em'), 'G#');
  eq('V/iv E in Cm', inMinor('C#', 'Cm'), 'E');
  eq('V/iv G in Ebm', inMinor('C#', 'Ebm'), 'G');
  // #iv / bv (bias)
  eq('#iv D# in Em', inMinor('D#°', 'Em'), 'A#°');
  eq('#iv in Bm: E#', inMinor('D#', 'Bm'), 'E#');
  eq('#iv F#m: B#°', inMinor('D#°', 'F#m'), 'B#°');
  eq('bv Ab in Dm', inMinor('Eb', 'Dm'), 'Ab');
  eq('bv Db in Gm', inMinor('Eb', 'Gm'), 'Db');
  eq('Am bv non-dim -> Eb', inMinor('Eb', 'Am'), 'Eb');
  eq('Am #iv dim -> D#°', inMinor('D#°', 'Am'), 'D#°');
  eq('Am #iv dim from flat -> D#dim', inMinor('Ebdim', 'Am'), 'D#dim');
  // Dorian VI
  eq('Dorian VI F# in Am', inMinor('F#', 'Am'), 'F#');
  eq('Dorian VI C# in Em', inMinor('F#', 'Em'), 'C#');
  eq('Dorian VI B in Dm', inMinor('F#', 'Dm'), 'B');
  eq('Dorian VI A in Cm', inMinor('F#', 'Cm'), 'A');
  // Harmonic minor leading tone
  eq('vii° G#° in Am', inMinor('G#°', 'Am'), 'G#°');
  eq('V E -> leading tone D# in Em (B7 bass)', inMinor('G#', 'Em'), 'D#');
  eq('leading tone C# in Dm', inMinor('G#', 'Dm'), 'C#');
  eq('leading tone F# in Gm', inMinor('G#', 'Gm'), 'F#');
  eq('leading tone D in Ebm', inMinor('G#°', 'Ebm'), 'D°');
  eq('leading tone G (not F##) in G#m', inMinor('G#°', 'G#m'), 'G°');
  // Slash chords: root and bass both follow the table
  eq('slash D/F# G->A', transposeChord('D/F#', 2, 'G', 'A'), 'E/G#');
  eq('slash Am/G# (leading tone bass) Am->Dm', transposeChord('Am/G#', 5, 'Am', 'Dm'), 'Dm/C#');
  eq('slash C/Bb (bVII bass) C->D', transposeChord('C/Bb', 2, 'C', 'D'), 'D/C');
  eq('slash C/Bb C->Db', transposeChord('C/Bb', 1, 'C', 'Db'), 'Db/Cb');
  eq('slash E/G# in Am -> Ebm', transposeChord('E/G#', 6, 'Am', 'Ebm'), 'Bb/D');
  eq('slash G/B G->F#', transposeChord('G/B', -1, 'G', 'F#'), 'F#/A#');
  // Songs
  eq('Am song with Dorian/harmonic -> Em', transposeSongToKey({ key: 'Am', structure: '| Am | D | E7 | G#° | F | Bb |' }, 'Em'), { key: 'Em', structure: '| Em | A | B7 | D#° | C | F |' });
  eq('C song with borrowed chords -> D', transposeSongToKey({ key: 'C', structure: '| C | Bb | Ab | Eb | F#° | D7 |' }, 'D'), { key: 'D', structure: '| D | C | Bb | F | G#° | E7 |' });
}

console.log('=== Enharmonic ♭/♯ keys (v54) ===');
{
  eq('sharp majors', getMajorKeys('sharp'), ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
  eq('flat majors', getMajorKeys('flat'), ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']);
  eq('sharp minors', getMinorKeys('sharp'), ['Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm']);
  eq('flat minors', getMinorKeys('flat'), ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'Abm', 'Am', 'Bbm', 'Bm']);
  eq('getKeysForMode', getKeysForMode('sharp').major[1] + getKeysForMode('flat').minor[8], 'C#Abm');
  eq('29 supported keys', ALL_KEYS_LIST.length, 29);
  const ten = ENHARMONIC_PAIRS.flat();
  eq('twins', ten.map(getEnharmonicTwin), ['C#', 'Db', 'F#', 'Gb', 'D#m', 'Ebm', 'G#m', 'Abm', 'A#m', 'Bbm']);
  eq('sides', ten.map(getKeyEnharmonicSide), ['flat', 'sharp', 'flat', 'sharp', 'flat', 'sharp', 'flat', 'sharp', 'flat', 'sharp']);
  eq('non-enharmonic -> null', [getEnharmonicTwin('C'), getEnharmonicTwin('Am'), getKeyEnharmonicSide('Eb'), getKeyEnharmonicSide('C#m')], [null, null, null, null]);
  check('every key in both modes is supported', [...getMajorKeys('flat'), ...getMajorKeys('sharp'), ...getMinorKeys('flat'), ...getMinorKeys('sharp')].every((k) => ALL_KEYS_LIST.includes(k)));
  // Parsing of E#/B#/Cb/Fb roots and bass notes
  for (const c of ['E#m', 'B#°', 'Cb', 'Fb', 'E#m7/B#', 'Cbmaj7/Eb', 'Gb/Fb']) eq('parses ' + c, parseToken(c).kind, 'chord');
  eq('E#m Db->C# respell', transposeChord('Fm', 0, 'Db', 'C#'), 'E#m');
  eq('E#m C#->Db respell', transposeChord('E#m', 0, 'C#', 'Db'), 'Fm');
  eq('B#° C#->D', transposeChord('B#°', 1, 'C#', 'D'), 'C#°');
  eq('Cb in Gb -> B in F#', transposeChord('Cb', 0, 'Gb', 'F#'), 'B');
  eq('Fb in Abm -> E in G#m', transposeChord('Fb', 0, 'Abm', 'G#m'), 'E');
  eq('slash E#m/G# -> Fm/Ab', transposeChord('E#m/G#', 0, 'C#', 'Db'), 'Fm/Ab');
  eq('slash Gb/Bb Db->C#', transposeChord('Gb/Bb', 0, 'Db', 'C#'), 'F#/A#');
  // Respelling the whole song into the twin key
  const db = { key: 'Db', structure: '[Verse]\n| Db | Gb | Ab | Bbm |\n| Fm/C | Ebm7 | C° | Cb |' };
  const cs = respellToTwin(db);
  eq('Db -> C# respell', cs, { key: 'C#', structure: '[Verse]\n| C# | F# | G# | A#m |\n| E#m/B# | D#m7 | B#° | B |' });
  eq('C# -> Db respell back', respellToTwin(cs), db);
  eq('Ebm -> D#m respell', respellToTwin({ key: 'Ebm', structure: '| Ebm | Cb | Gb | Bb7 | D° |' }), { key: 'D#m', structure: '| D#m | B | F# | A#7 | D° |' });
  eq('F# -> Gb respell', respellToTwin({ key: 'F#', structure: '| F# | B | C# | D#m | E#° |' }), { key: 'Gb', structure: '| Gb | Cb | Db | Ebm | F° |' });
  eq('G#m -> Abm respell', respellToTwin({ key: 'G#m', structure: '| G#m | E | B | D#7 |' }), { key: 'Abm', structure: '| Abm | Fb | Cb | Eb7 |' });
  eq('Bbm -> A#m respell', respellToTwin({ key: 'Bbm', structure: '| Bbm | Gb | Db | F7 |' }), { key: 'A#m', structure: '| A#m | F# | C# | E#7 |' });
  eq('non-enharmonic key: respell is a no-op', respellToTwin({ key: 'G', structure: '| G |' }), { key: 'G', structure: '| G |' });
  check('every pair round-trips its diatonic chords', ENHARMONIC_PAIRS.every(([f, sh]) => {
    const st = diatonicChords(f).map((c) => '| ' + c.name + ' |').join('\n');
    const there = respellToTwin({ key: f, structure: st });
    return there.structure === diatonicChords(sh).map((c) => '| ' + c.name + ' |').join('\n') && respellToTwin(there).structure === st;
  }));
  // ±1 with preference
  eq('C +1 sharp -> C#', transposeSong({ key: 'C', structure: '| C | F | G |' }, 1, 'sharp'), { key: 'C#', structure: '| C# | F# | G# |' });
  eq('C +1 flat -> Db', transposeSong({ key: 'C', structure: '| C | F | G |' }, 1, 'flat'), { key: 'Db', structure: '| Db | Gb | Ab |' });
  eq('G -1 flat -> Gb', transposeSong({ key: 'G', structure: '| G | C | D | Em |' }, -1, 'flat'), { key: 'Gb', structure: '| Gb | Cb | Db | Ebm |' });
  eq('Am +1 sharp -> A#m', transposeSong({ key: 'Am', structure: '| Am | Dm | E |' }, 1, 'sharp'), { key: 'A#m', structure: '| A#m | D#m | E# |' });
  eq('Am -1 flat -> Abm', transposeSong({ key: 'Am', structure: '| Am | F | G |' }, -1, 'flat'), { key: 'Abm', structure: '| Abm | Fb | Gb |' });
  eq('Em -1 sharp -> D#m', transposeKey('Em', -1, 'sharp'), 'D#m');
  eq('non-enharmonic target ignores pref', transposeKey('C', 2, 'flat'), 'D');
  eq('no pref -> standard (Db)', transposeKey('C', 1), 'Db');
  check('no double accidentals anywhere (all 29 keys x 12 roots x 4 qualities)', ALL_KEYS_LIST.every((k) => [...Array(12).keys()].every((c) => ['', 'm', '°', '7'].every((q) => {
    const out = transposeChord(['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][c] + q + '/' + ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][(c + 4) % 12], 0, 'C', k);
    return !/(##|bb)/.test(out);
  }))));
}

console.log('=== Band only (v56) ===');
{
  const tok = (r: string) => { const x = parseToken(r); return x.kind === 'chord' ? [x.kind, x.chord, x.marks] : [x.kind]; };
  eq('(Bm) = band chord', tok('(Bm)'), ['chord', 'Bm', ['band']]);
  eq('(Am/G#) slash', tok('(Am/G#)'), ['chord', 'Am/G#', ['band']]);
  eq('(C7(b9)) nested parens', tok('(C7(b9))'), ['chord', 'C7(b9)', ['band']]);
  eq('(Bm)◇ band + ring', tok('(Bm)◇'), ['chord', 'Bm', ['band', 'ring']]);
  eq('(Bm◇) band + ring inside', tok('(Bm◇)'), ['chord', 'Bm', ['band', 'ring']]);
  eq('(E#m) strict spelling', tok('(E#m)'), ['chord', 'E#m', ['band']]);
  eq('(p) is still the soft marker', tok('(p)'), ['mark']);
  eq('(ring) still a marker', tok('(ring)'), ['mark']);
  eq('(NC) is not a band chord', tok('(NC)'), ['text']);
  eq('(2x) is not a chord', tok('(2x)'), ['text']);
  eq('C7(b9) without wrapper unchanged', tok('C7(b9)'), ['chord', 'C7(b9)', []]);
  eq('splitBand', splitBand('(Bm)!!'), { inner: 'Bm', after: '!!' });
  eq('splitBand none', splitBand('Bm'), null);
  const bl = parseBarLine('| (Bm) / (D) (C) | (Am/G#) | G |')!;
  eq('beat-hold bar with band chords', groupBarBeats(bl.bars[0].tokens).map((g) => [g.token && g.token.kind === 'chord' ? g.token.chord : null, g.span]), [['Bm', 2], ['D', 1], ['C', 1]]);
  check('band chords are not empty bars', !isEmptyBar(bl.bars[0]) && !isEmptyBar(bl.bars[1]));
  eq('transpose keeps parens', transposeChord('(Bm)', 2, 'D', 'E'), '(C#m)');
  eq('transpose slash band', transposeChord('(Am/G#)', 5, 'Am', 'Dm'), '(Dm/C#)');
  eq('transpose band + mark', transposeChord('(Bm)◇', 2, 'D', 'E'), '(C#m)◇');
  eq('transpose band + inner mark', transposeChord('(D!!)', 2, 'D', 'E'), '(E!!)');
  eq('transpose structure with band + hold', transposeStructure('| (Bm) / (D) (C) | G |', { semis: 2, fromKey: 'D', toKey: 'E' }), '| (C#m) / (E) (D) | A |');
  eq('no-key transpose keeps parens', transposeChord('(Bb)', 2), '(C)');
  eq('section · band', parseHeaderInner('Strophe · band'), { name: 'Strophe', dynamic: 'band', note: '' });
  eq('section band only', parseHeaderInner('Solo · band only').dynamic, 'band');
  eq('section tacet', parseHeaderInner('Solo tacet').dynamic, 'band');
  eq('used dynamics: band from chord', [...usedDynamics(parseStructure('| (Bm) | G |'))], ['band']);
  eq('used dynamics: band from section', [...usedDynamics(parseStructure('[Solo · band]\n| Bm |'))], ['band']);
  const simp = simplifyStructure('[Solo · band]\n| (Bm) | G |\n| (Bm) | G |\n| Bm | G |');
  eq('simplify keeps band chords distinct', simp.text, '[Solo · band]\n| (Bm) | G | 2x\n| Bm | G |');
  eq('simplify idempotent with band', simplifyStructure(simp.text).changed, false);
  eq('toggle band wraps chord', toggleChordMark('| Bm | G |', 3, 'band').text, '| (Bm) | G |');
  eq('toggle band unwraps', toggleChordMark('| (Bm) | G |', 4, 'band').text, '| Bm | G |');
  eq('toggle band keeps marks', toggleChordMark('| Bm◇ |', 3, 'band').text, '| (Bm◇) |');
  eq('toggle band without chord: no change', toggleChordMark('| | G |', 1, 'band').text, '| | G |');
  eq('section toolbar band', setSectionDynamic('[Solo]\n| Bm |', 2, 'band')!.text, '[Solo · band]\n| Bm |');
}

console.log('=== Section notes (v56) ===');
{
  const src = '[Strophe · soft]\n> Count in 4, quiet\n> watch drummer | then build\n| Bm | D | A | E |';
  const ps = parseStructure(src);
  eq('notes parsed', ps.sections[0].notes, ['Count in 4, quiet', 'watch drummer | then build']);
  eq('notes are not bar lines', ps.sections[0].items.length, 1);
  eq('sectionNotes', sectionNotes(ps.sections[0]), ['Count in 4, quiet', 'watch drummer | then build']);
  eq('round trip', serializeStructure(ps), src);
  const inl = parseStructure('[Refrain · hard — all in, big] 2x\n| C | G |').sections[0];
  eq('inline header note', [inl.name, inl.dynamic, inl.headerNote, inl.repeat], ['Refrain', 'hard', 'all in, big', 2]);
  eq('inline + lines', sectionNotes(parseStructure('[Bridge — slow]\n> eyes on Tom\n| Em |').sections[0]), ['slow', 'eyes on Tom']);
  eq('hyphen in name is not a note', parseHeaderInner('Pre-Chorus').note, '');
  eq('notes before first header', parseStructure('> Capo 2\n| G |').sections[0].notes, ['Capo 2']);
  eq('empty > ignored', parseStructure('[A]\n>\n| G |').sections[0].notes, []);
  eq('transpose leaves notes untouched', transposeStructure('[Strophe — on Am go soft]\n> A | E | Bb in the lyric\n| Am | E |', { semis: 2, fromKey: 'Am', toKey: 'Bm' }), '[Strophe — on Am go soft]\n> A | E | Bb in the lyric\n| Bm | F# |');
  eq('transposeSong keeps notes', transposeSong({ key: 'C', structure: '[Intro]\n> C G Am F\n| C | G |' }, 2).structure, '[Intro]\n> C G Am F\n| D | A |');
  eq('simplify keeps notes', simplifyStructure('[Strophe]\n> quiet\n| Bm | D |\n| Bm | D |').text, '[Strophe]\n> quiet\n| Bm | D | 2x');
  eq('simplify: same section + same note merges', simplifyStructure('[R]\n> big\n| C |\n\n[R]\n> big\n| C |').text, '[R] 2x\n> big\n| C |');
  eq('simplify: different notes do not merge', simplifyStructure('[R]\n> big\n| C |\n\n[R]\n> last time\n| C |').text, '[R]\n> big\n| C |\n\n[R] (as above)\n> last time');
  eq('simplify idempotent with notes', simplifyStructure('[R]\n> big\n| C |\n\n[R] (as above)\n> last time').changed, false);
  eq('setSectionDynamic keeps inline note', setSectionDynamic('[Solo — Tom]\n| Bm |', 2, 'band')!.text, '[Solo · band — Tom]\n| Bm |');
  const n1 = insertSectionNote('[Strophe]\n| Bm | D |', 14);
  eq('note button under header', n1, { text: '[Strophe]\n> \n| Bm | D |', caret: 12 });
  const n2 = insertSectionNote('[Strophe]\n> a\n| Bm |', 16);
  eq('note button after existing notes', n2.text, '[Strophe]\n> a\n> \n| Bm |');
  eq('note button without header', insertSectionNote('| G |', 2).text, '| G |\n> ');
  eq('note via |', parseHeaderInner('Strophe | leise, Drummer'), { name: 'Strophe', dynamic: null, note: 'leise, Drummer' });
  eq('dyn + note via ·', parseHeaderInner('Strophe · soft · Tom zählt ein'), { name: 'Strophe', dynamic: 'soft', note: 'Tom zählt ein' });
  eq('note via spaced hyphen', parseHeaderInner('Bridge - slow down'), { name: 'Bridge', dynamic: null, note: 'slow down' });
  eq('note via en dash + dyn', parseHeaderInner('Solo · band – Tom spielt'), { name: 'Solo', dynamic: 'band', note: 'Tom spielt' });
  eq('Pre-Chorus · hard stays a name', parseHeaderInner('Pre-Chorus · hard'), { name: 'Pre-Chorus', dynamic: 'hard', note: '' });
  eq('used dynamics ignore notes', [...usedDynamics(parseStructure('[A]\n> hard stop!!\n| G |'))], []);
}

console.log('=== A4 2-up print set (v58) ===');
{
  eq('pair 4', pairTwoUp(['a', 'b', 'c', 'd']), [['a', 'b'], ['c', 'd']]);
  eq('pair 3 (odd: right empty)', pairTwoUp(['a', 'b', 'c']), [['a', 'b'], ['c', null]]);
  eq('pair 1', pairTwoUp(['a']), [['a', null]]);
  eq('pair 0', pairTwoUp([]), []);
  eq('pages', [0, 1, 2, 3, 4, 5, 9].map(twoUpPageCount), [0, 1, 1, 2, 2, 3, 5]);
  eq('move up', moveInList(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  eq('move down', moveInList(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  eq('move at ends is a no-op', [moveInList(['a', 'b'], 0, -1), moveInList(['a', 'b'], 1, 1)], [['a', 'b'], ['a', 'b']]);
}

console.log('=== Storage ===');
{
  const empty = loadSongs({ getItem: () => null });
  eq('first visit seeds 1 example', [empty.length, empty[0].structure === EXAMPLE_STRUCTURE], [1, true]);
  const none = loadSongs({ getItem: (k: string) => (k === SONGBOOK_STORAGE_KEY ? '[]' : null) });
  eq('empty saved list stays empty (no re-seed)', none.length, 0);
  const bad = loadSongs({ getItem: () => '[{"id":"a","title":"X","bpm":"fast","key":"H"},{"nope":1}]' });
  eq('sanitizes', bad.map((s) => [s.title, s.bpm, s.key]), [['X', null, '']]);
}

console.log('\n' + (total - fail) + '/' + total + ' passed');
if (fail) {
  console.log(fail + ' FAILED');
  process.exit(1);
}
