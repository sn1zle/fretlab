import {
  computeSolopath, solopathStartRange, solopathWindows, soloGroupSequence, PROG_ALL_DEFS, type ProgChord, type SoloDirection, type NoteName,
  STANDARD_STRINGS, sanitizeSoloOverrides, soloOverrideStrings, type SoloRegionOverride, type SolopathChord,
  clampSoloPin, soloDragSnap, soloIsDrag, soloPinOverrides, soloIsPinned, soloResize, soloGrowDir, SOLO_MAX_BOX_FRETS,
  BASS4_STRINGS, stringSetsFor, TRIAD_STRING_SETS, ARP7_STRING_SETS, getShapeCells, getStringSetCells, getShapeCount, getShapeLabels, getInstrument,
  CHROMATIC_NOTES,
  getDegreeSpec,
  getPentaOverlayNotes,
  getDegreeModeColourNotes,
  mergeOverlayNotes,
  pickModeColourCellsForPentShape,
  remapForParallelMode,
  modeIdForDegree,
  mergeShapeResults,
  coalesceShapeRanges,
} from '../src/data/musicTheory';
import { moveItem, remapIndexAfterMove, previewOrder } from '../src/data/reorder';
import { computeSolopath as computeSolopathRound7 } from '../../solopath-backup/v6/musicTheory';

const pick = (roman: string, suffix?: string, kind?: string): ProgChord => {
  const d = PROG_ALL_DEFS.find((x) => x.roman === roman && (!kind || x.kind === kind))!;
  return { roman: d.roman, degreeNum: d.degreeNum, semi: d.semi, suffix: suffix ?? d.suffix, kind: d.kind, degree: d.degree };
};
const strName = (s: number) => STANDARD_STRINGS[s].label;
const key: NoteName = 'C';
let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failures++;
    console.log('  FAIL: ' + msg);
  }
};

const progs: [string, ProgChord[]][] = [
  ['C Am F G7', [pick('I'), pick('vi'), pick('IV'), pick('V', '7')]],
  ['Dm7 G7 Cmaj7', [pick('ii', 'm7'), pick('V', '7'), pick('I', 'maj7')]],
  ['C F Fm C', [pick('I'), pick('IV'), pick('iv', undefined, 'borrowed'), pick('I')]],
  ['C Bb F C', [pick('I'), pick('bVII'), pick('IV'), pick('I')]],
  ['E7 Am', [pick('III7'), pick('vi')]],
  ['C7 F', [pick('I7'), pick('IV')]],
  ['F G', [pick('IV'), pick('V')]],
  ['C G (2 steps)', [pick('I'), pick('V')]],
  ['C F G7 (3 steps)', [pick('I'), pick('IV'), pick('V', '7')]],
  ['C Am Dm7 G7 C (5 steps)', [pick('I'), pick('vi'), pick('ii', 'm7'), pick('V', '7'), pick('I')]],
  ['8 chords (zigzag)', [pick('I'), pick('vi'), pick('IV'), pick('V', '7'), pick('iii'), pick('vi'), pick('ii', 'm7'), pick('V', '7')]],
];

let moves = 0;
let holds = 0;
let leaps = 0;
let guideSteps = 0;
let noShared = 0;
let crossSteps = 0;
const kinds: Record<string, number> = {};
const backList: string[] = [];
const weakList: string[] = [];
const leapList: string[] = [];
const expectedGroups: Record<number, string[]> = {
  2: ['E–A–D', 'G–B–e'],
  3: ['E–A–D', 'D–G', 'G–B–e'],
  4: ['E–A', 'A–D', 'D–G', 'G–B–e'],
  5: ['E–A', 'A–D', 'D–G', 'G–B', 'B–e'],
};
const run = (title: string, prog: ProgChord[], dir: SoloDirection, startFret?: number) => {
  console.log(`\n=== ${title} (${dir}${startFret !== undefined ? ', start fr ' + startFret : ''}) ===`);
  const path = computeSolopath(key, prog, dir, startFret !== undefined ? { startFret } : {});
  path.forEach((c, i) => {
    const spans = c.strings.map((s) => `${strName(s)}${c.spans[s]!.min}-${c.spans[s]!.max}`).join(' ');
    const prim = [...new Set(c.cells.filter((x) => x.role === 'primary').map((x) => x.name))].join(' ');
    console.log(
      `${c.name.padEnd(6)} ${c.groupLabel}  ${(c.shapeLabel || '—').padEnd(16)} frets ${c.region.min}-${c.region.max}  [${spans}]${c.jump ? ' JUMP' : ''}  step ${c.stepDir}  primary: ${prim || '—'}`
    );
    const nxt = path[c.nextIndex];
    const tr = c.transitions
      .map((t) => `${t.fromName}(${strName(t.from.s)}${t.from.f}) ${t.type === 'hold' ? '=' : '→'} ${t.toName}(${strName(t.to.s)}${t.to.f}) [${t.kind}]`)
      .join(', ');
    console.log(`       → ${nxt.name}${c.wrap ? ' (loop)' : ''}${c.jumpToNext ? ' [jump]' : ''}: ${tr || '—'}`);
    // rule checks
    const width = c.region.max - c.region.min + 1;
    const exp = expectedGroups[path.length];
    if (exp) {
      const want = dir === 'up' ? exp[i] : [...exp[i]].reverse().map((x) => x).join('');
      const wantLabel = dir === 'up' ? exp[i] : null;
      if (wantLabel) check(c.groupLabel === wantLabel, `${c.name}: group ${c.groupLabel}, table says ${wantLabel}`);
      else check(c.strings.length === exp[i].split('–').length, `${c.name}: group size (down) ${c.groupLabel} vs ${want}`);
    }
    check(c.strings.every((s) => c.spans[s]) && c.spans.filter(Boolean).length === c.strings.length, `${c.name}: spans only on its strings`);
    check(c.strings.every((st) => c.spans[st]!.min === c.region.min && c.spans[st]!.max === c.region.max), `${c.name}: region is not a rectangle`);
    if (!c.wrap) {
      for (const t of c.transitions) {
        const nd = nxt.stepDir === 'up' ? 1 : -1;
        const back = (t.to.f - t.from.f) * nd;
        check(Math.abs(t.to.f - t.from.f) <= 4 && Math.abs(t.to.s - t.from.s) <= 1, `${c.name}→${nxt.name}: step ${t.fromName}→${t.toName} spans more than 4 frets / one string`);
        if (t.to.s !== t.from.s) crossSteps++;
        if (back < -2 && t.to.s === t.from.s) backList.push(`${path.map((x) => x.name).join(' ')} (${dir}) ${c.name}→${nxt.name}: ${t.fromName}(${t.from.f})→${t.toName}(${t.to.f})`);
      }
      // 2-chord progressions: the two string groups share no string, so no step fits inside
      // rectangles that move forward and overlap by at most 2 frets (reported, not counted)
      const k = c.transitions[0]?.kind ?? 'leap';
      if (path.length === 2) noShared++;
      else kinds[k] = (kinds[k] ?? 0) + 1;
      if (path.length > 2 && c.transitions.some((t) => t.kind === 'guide')) guideSteps++;
      if (path.length > 2 && k !== 'guide' && k !== 'third' && k !== 'chord') weakList.push(`${path.map((x) => x.name).join(' ')} (${dir}) ${c.name}→${nxt.name}: ${c.transitions.map((t) => `${t.fromName}→${t.toName} [${t.kind}]`).join(', ')}`);
    }
    if (!c.wrap && c.transitions.length) {
      // classify each chord-to-chord step by its best step point: arrow (1–2 semitones), hold, or leap (fallback)
      const ds = c.transitions.map((t) => Math.abs(STANDARD_STRINGS[t.to.s].midi + t.to.f - STANDARD_STRINGS[t.from.s].midi - t.from.f));
      if (ds.some((d) => d >= 1 && d <= 2)) moves++;
      else if (ds.some((d) => d === 0)) holds++;
      else { leaps++; leapList.push(`${path.map((x) => x.name).join(' ')} (${dir}) ${c.name}→${nxt.name}: ${c.transitions.map((t) => t.fromName + '→' + t.toName).join(', ')}`); }
    }
    check(width <= 8, `${c.name}: region too wide (${width})`);
    check(c.cells.every((x) => c.strings.includes(x.s)), `${c.name}: cell outside its strings`);
    if (i > 0 && !c.jump && c.stepDir === path[i - 1].stepDir) {
      const p = path[i - 1];
      const shared = c.strings.filter((s) => p.strings.includes(s)).length;
      check(shared <= 1, `${p.name}→${c.name}: share more than one string`);
      const ov = Math.min(p.region.max, c.region.max) - Math.max(p.region.min, c.region.min) + 1;
      check(ov <= 2, `${p.name}→${c.name}: fret overlap ${ov} (max 2)`);
      const sign = c.stepDir === 'up' ? 1 : -1;
      check(((c.region.min + c.region.max) / 2 - (p.region.min + p.region.max) / 2) * sign > 0, `${p.name}→${c.name}: not moving ${c.stepDir}`);
    }
    if (!c.wrap) check(c.transitions.length > 0, `${c.name}: no step into next chord`);
  });
  return path;
};

for (const [title, prog] of progs) for (const dir of ['up', 'down'] as SoloDirection[]) run(title, prog, dir);

console.log('\n=== group sequence (10 chords, up) ===');
for (const n of [6, 8, 10, 12]) console.log(n, soloGroupSequence(n, 'up').map((g) => `${g.label}${g.stepDir === 'up' ? '↗' : '↘'}`).join(' '));
console.log('4 down', soloGroupSequence(4, 'down').map((g) => g.label).join(' '));

const cam = progs[0][1];
run('C Am F G7', cam, 'up', 5);
run('C Am F G7', cam, 'down', 9);

// Start walk: every 1-fret change moves the whole staircase by about the same amount
console.log('\n=== Start walk: C Am F G7 ===');
const center = (r: { min: number; max: number }) => (r.min + r.max) / 2;
for (const dir of ['up', 'down'] as SoloDirection[]) {
  const range = solopathStartRange(cam.length, dir);
  console.log(`${dir}: start fr ${range.min}–${range.max} (default ${range.defaultFret})`);
  let prevCenters: number[] | null = null;
  let firstCenters: number[] = [];
  let arrows = 0;
  let steps = 0;
  for (let st = range.min; st <= range.max; st++) {
    const path = computeSolopath(key, cam, dir, { startFret: st });
    const wins = solopathWindows(cam.length, dir, st);
    const centers = path.map((c) => center(c.region));
    if (st === range.min) firstCenters = centers;
    path.forEach((c, i) => {
      check(c.region.min >= wins[i].lo - 2 && c.region.max <= wins[i].hi + 2, `${dir} fr ${st} ${c.name}: region ${c.region.min}-${c.region.max} outside window ${wins[i].lo}-${wins[i].hi}`);
      if (prevCenters) check(centers[i] >= prevCenters[i], `${dir} fr ${st} ${c.name}: moved back (${prevCenters[i]} → ${centers[i]})`);
      const drift = centers[i] - firstCenters[i] - (st - range.min);
      check(Math.abs(drift) <= 2.5, `${dir} fr ${st} ${c.name}: shift ${centers[i] - firstCenters[i]} vs start shift ${st - range.min}`);
      if (!c.wrap) {
        steps++;
        const ds = c.transitions.map((t) => Math.abs(STANDARD_STRINGS[t.to.s].midi + t.to.f - STANDARD_STRINGS[t.from.s].midi - t.from.f));
        if (ds.some((d) => d >= 1 && d <= 2)) arrows++;
      }
    });
    const jumpsOver12 = path.some((c, i) => i > 0 && Math.abs(center(c.region) - center(path[i - 1].region)) > 12);
    check(!jumpsOver12, `${dir} fr ${st}: jump over 12 frets`);
    prevCenters = centers;
    console.log(`  fr ${String(st).padStart(2)}: ` + path.map((c) => `${c.name} ${c.groupLabel} ${c.shapeLabel} ${c.region.min}-${c.region.max}`).join(' | ') +
      '   ' + path.filter((c) => !c.wrap).map((c) => c.transitions.map((t) => `${t.fromName}${t.type === 'hold' ? '=' : '→'}${t.toName}`).join(',')).join('  '));
  }
  console.log(`  ${dir}: ${arrows}/${steps} steps are arrows`);
  check(arrows >= steps * 0.6, `${dir}: only ${arrows}/${steps} steps are arrows`);
}

// voice-leading rules still apply
console.log(`\nchord steps (non-loop): ${moves} arrows (1–2 semitones) · ${holds} holds · ${leaps} leaps (fallback)`);
for (const l of leapList) console.log("  leap: " + l);
const totalSteps = Object.values(kinds).reduce((a, b) => a + b, 0);
const strong = (kinds.guide ?? 0) + (kinds.third ?? 0) + (kinds.chord ?? 0);
console.log(`step kinds (first step of each chord): ${Object.entries(kinds).map(([k, v]) => k + ' ' + v).join(' · ')}  — chord→chord ${strong}/${totalSteps}`);
console.log(`guide-tone steps (7→3 or leading tone→root among a chord's steps): ${guideSteps}/${totalSteps}`);
for (const w of weakList) console.log('  weak: ' + w);
console.log(`cross-string steps (non-loop): ${crossSteps}`);
console.log(`2-chord progressions (no shared string, always a leap): ${noShared} steps`);
check(strong >= totalSteps * 0.5, `only ${strong}/${totalSteps} steps are chord tone → chord tone`);
for (const b of backList) console.log('  backward: ' + b);
check(backList.length === 0, `${backList.length} backward arrow(s)`);
// Voice-leading rules, checked where the pair sits inside a 4-chord staircase
const pairIn = (prog: ProgChord[], dir: SoloDirection, idx: number, startFret?: number) =>
  computeSolopath(key, prog, dir, startFret !== undefined ? { startFret } : {})[idx].transitions.map((t) => `${t.fromName}${t.type === 'hold' ? '=' : '→'}${t.toName}`);
/** First start fret (either direction) where one of the wanted pairs shows up. */
const pairAtSomeStart = (prog: ProgChord[], idx: number, want: string[]) => {
  for (const dir of ['up', 'down'] as SoloDirection[]) {
    const r = solopathStartRange(prog.length, dir);
    for (let st = r.min; st <= r.max; st++) {
      const g = pairIn(prog, dir, idx, st);
      const hit = want.find((w) => g.includes(w));
      if (hit) return `${hit} at ${dir} fr ${st}`;
    }
  }
  return null;
};
console.log('\n=== rule checks ===');
for (const [title, prog, idx, want, known] of [
  // Known limitation: with D–G → G–B–e (up) and D–G → E–A–D (down) the C region has no B→C / F→E
  // within reach; still required to be a moving step (no hold).
  ['G7→C in Am Dm G7 C', [pick('vi'), pick('ii'), pick('V', '7'), pick('I')], 2, ['B→C', 'F→E'], 'no B→C / F→E within reach of the string groups'],
  ['G7→C in Dm7 G7 C Am', [pick('ii', 'm7'), pick('V', '7'), pick('I'), pick('vi')], 1, ['B→C', 'F→E']],
  ['E7→Am in C Dm E7 Am', [pick('I'), pick('ii'), pick('III7'), pick('vi')], 2, ['G#→A', 'D→C']],
  ['C7→F in Dm C7 F Dm', [pick('ii'), pick('I7'), pick('IV'), pick('ii')], 1, ['Bb→A', 'E→F']],
  ['Fm→C in C F Fm C', [pick('I'), pick('IV'), pick('iv', undefined, 'borrowed'), pick('I')], 2, ['Ab→G', 'F→E']],
  ['C→Am in C Am F G7', [pick('I'), pick('vi'), pick('IV'), pick('V', '7')], 0, ['C→B', 'G→A', 'E→D']],
  ['Am→F in C Am F G7', [pick('I'), pick('vi'), pick('IV'), pick('V', '7')], 1, ['E→F', 'C→Bb', 'G→A']],
  ['F→G7 in C Am F G7', [pick('I'), pick('vi'), pick('IV'), pick('V', '7')], 2, ['A→G', 'F=F', 'A→B', 'C→B', 'C→D']],
] as [string, ProgChord[], number, string[], string?][]) {
  const got = (['up', 'down'] as SoloDirection[]).map((dir) => pairIn(prog, dir, idx));
  const okDir = got.map((g) => want.some((w) => g.includes(w)));
  const elsewhere = okDir.some(Boolean) ? null : pairAtSomeStart(prog, idx, want);
  const ok = okDir.some(Boolean) || !!elsewhere;
  const movesOnly = got.every((g) => g.length > 0 && g.some((x) => x.includes('→')));
  const knownOk = !ok && !!known && movesOnly;
  if (!ok && !knownOk) failures++;
  const verdict = ok ? (elsewhere ? `ok (not at the default start; ${elsewhere})` : 'ok') : knownOk ? `KNOWN LIMITATION (${known}; still moving steps)` : 'FAIL (want one of ' + want.join(', ') + ')';
  console.log(`${title}: up ${got[0].join(', ') || '—'}${okDir[0] ? ' ✓' : ''} | down ${got[1].join(', ') || '—'}${okDir[1] ? ' ✓' : ''}  ${verdict}`);
}
// David's case: C G Am F upward from around fret 9
for (const st of [8, 9, 10]) run('C G Am F', [pick('I'), pick('V'), pick('vi'), pick('IV')], 'up', st);


// ---- manual box overrides (strings / frets / dragged position) ----
console.log('\n=== defaults unchanged (no overrides vs round 7 + cross-string, backup v6) ===');
{
  let same = 0;
  let total = 0;
  const sig = (p: SolopathChord[]) => JSON.stringify(p.map((c) => [c.region, c.strings, c.transitions, c.jumpToNext]));
  for (const [title, prog] of progs) for (const dir of ['up', 'down'] as SoloDirection[]) {
    const r = solopathStartRange(prog.length, dir);
    for (let st = r.min; st <= r.max; st++) {
      total++;
      const a = sig(computeSolopath(key, prog, dir, { startFret: st }));
      const b = sig(computeSolopath(key, prog, dir, { startFret: st, overrides: [] }));
      const c = sig(computeSolopathRound7(key, prog, dir, { startFret: st }));
      if (a === c && b === c) same++;
      else check(false, `${title} ${dir} fr ${st}: default layout differs from round 7`);
    }
  }
  console.log(`  ${same}/${total} layouts identical`);
}

let baseG = 0;
const runOv = (title: string, prog: ProgChord[], dir: SoloDirection, st: number, ovs: (SoloRegionOverride | null)[]) => {
  const path = computeSolopath(key, prog, dir, { startFret: st, overrides: ovs });
  const base = computeSolopath(key, prog, dir, { startFret: st });
  let guide = 0;
  let strong = 0;
  console.log(`\n--- ${title} (${dir}, start fr ${st}) ---`);
  path.forEach((c, i) => {
    const nxt = path[c.nextIndex];
    const want = soloOverrideStrings(soloGroupSequence(prog.length, dir)[i].strings, ovs[i]);
    check(JSON.stringify(c.strings) === JSON.stringify(want), `${c.name}: strings ${c.strings} vs override ${want}`);
    if (ovs[i]?.frets !== undefined) {
      const w = c.region.max - c.region.min + 1;
      check(w === ovs[i]!.frets, `${c.name}: width ${w}, override ${ovs[i]!.frets}`);
      // resized from its start side: the planned box (without the width change) keeps that side
      const plain = computeSolopath(key, prog, dir, { startFret: st, overrides: ovs.map((o) => (o && o.str !== undefined && !soloIsPinned(o) ? { str: o.str, n: o.n } : null)) });
      const want = soloResize(plain[i].region, ovs[i]!.frets!, soloGrowDir(path.map((x) => x.stepDir), i));
      check(c.region.min === want.min && c.region.max === want.max, `${c.name}: resized ${c.region.min}-${c.region.max}, expected ${want.min}-${want.max}`);
    }
    check(c.strings.every((x) => c.spans[x]?.min === c.region.min && c.spans[x]?.max === c.region.max), `${c.name}: not a rectangle`);
    if (!c.wrap) {
      const nd = nxt.stepDir === 'up' ? 1 : -1;
      for (const t of c.transitions) {
        check(Math.abs(t.to.f - t.from.f) <= 4 && Math.abs(t.to.s - t.from.s) <= 1, `${c.name}→${nxt.name}: step too far`);
        check(t.to.s !== t.from.s || (t.to.f - t.from.f) * nd >= -2, `${c.name}→${nxt.name}: backward arrow`);
      }
      if (c.transitions.some((t) => t.kind === 'guide' || t.kind === 'third')) guide++;
      if (['guide', 'third', 'chord'].includes(c.transitions[0]?.kind ?? '')) strong++;
    }
    const tr = c.transitions.map((t) => `${t.fromName}(${strName(t.from.s)}${t.from.f})${t.type === 'hold' ? '=' : '→'}${t.toName}(${strName(t.to.s)}${t.to.f}) [${t.kind}]`).join(', ');
    console.log(`  ${c.name.padEnd(5)} ${c.groupLabel.padEnd(10)} fr ${c.region.min}-${c.region.max}  → ${nxt.name}${c.wrap ? ' (loop)' : ''}${c.jumpToNext ? ' [jump]' : ''}: ${tr || '—'}`);
  });
  const bGuide = base.filter((c) => !c.wrap && c.transitions.some((t) => t.kind === 'guide' || t.kind === 'third')).length;
  const bStrong = base.filter((c) => !c.wrap && ['guide', 'third', 'chord'].includes(c.transitions[0]?.kind ?? '')).length;
  console.log(`  guide-tone class steps (7→3, leading tone→root, 3rd by a half step) ${guide}/${path.length - 1} (default boxes ${bGuide}), chord→chord ${strong}/${path.length - 1} (default ${bStrong})`);
  baseG += bGuide;
  return guide;
};

const cgaf = [pick('I'), pick('V'), pick('vi'), pick('IV')];
// a string change as before (top/bot strings added to the table's group), stored absolute now
const rel = (prog: ProgChord[], dir: SoloDirection, spec: ({ top?: number; bot?: number; frets?: number } | null)[]): (SoloRegionOverride | null)[] =>
  spec.map((o, i) => {
    if (!o) return null;
    const g = soloGroupSequence(prog.length, dir)[i].strings;
    const out: SoloRegionOverride = {};
    if (o.top || o.bot) {
      let lo = Math.max(0, Math.min(5, Math.min(...g) - (o.top ?? 0)));
      let hi = Math.max(0, Math.min(5, Math.max(...g) + (o.bot ?? 0)));
      if (lo > hi) lo = hi = (o.top ?? 0) < 0 ? hi : lo;
      out.str = lo;
      out.n = hi - lo + 1;
    }
    if (o.frets !== undefined) out.frets = o.frets;
    return Object.keys(out).length ? out : null;
  });
const three = [{ top: 1 }, { top: 1 }, { top: 1 }, null];
let g3 = 0;
baseG = 0;
for (const st of [0, 5, 9]) g3 += runOv('C G Am F, all boxes 3 strings', cgaf, 'up', st, rel(cgaf, 'up', three));
check(g3 > baseG, `C G Am F with 3-string boxes: ${g3} guide-tone class steps, default ${baseG}`);
console.log(`  => 3-string boxes: ${g3} guide-tone class steps over starts 0, 5, 9 (default boxes: ${baseG})`);
for (const st of [0, 5, 9]) runOv('C G Am F, box 2 six frets, box 3 two frets', cgaf, 'up', st, rel(cgaf, 'up', [null, { frets: 6 }, { frets: 2 }, null]));
for (const st of [0, 9]) runOv('C G Am F, 3 strings + every box 5 frets', cgaf, 'up', st, rel(cgaf, 'up', three.map((o) => ({ ...(o ?? {}), frets: 5 }))));
const cam7 = progs[0][1];
for (const dir of ['up', 'down'] as SoloDirection[]) runOv('C Am F G7, all boxes 3 strings', cam7, dir, dir === 'up' ? 3 : 12, rel(cam7, dir, dir === 'up' ? three : [{ bot: 1 }, { bot: 1 }, { bot: 1 }, null]));
runOv('C Am F G7 down, box 1 seven frets, box 3 one fret', cam7, 'down', 12, rel(cam7, 'down', [{ frets: 7 }, null, { frets: 1 }, null]));
{
  const ii = [pick('ii', 'm7'), pick('V', '7'), pick('I', 'maj7'), pick('vi', 'm7')];
  let gd = 0;
  baseG = 0;
  for (const st of [0, 5, 9]) gd += runOv('Dm7 G7 Cmaj7 Am7, all boxes 3 strings', ii, 'up', st, rel(ii, 'up', three));
  console.log(`  => Dm7 G7 Cmaj7 Am7, 3-string boxes: ${gd} guide-tone class steps (default boxes: ${baseG})`);
}
runOv('C Am F G7, 1-string + 6-string boxes', cam7, 'up', 3, rel(cam7, 'up', [{ top: -1 }, { top: 2, bot: 2 }, null, null]));
{
  // the width is a hard constraint; growing follows the path direction
  check(JSON.stringify(soloResize({ min: 5, max: 8 }, 6, 1)) === '{"min":5,"max":10}', 'resize up keeps the first fret');
  check(JSON.stringify(soloResize({ min: 5, max: 8 }, 6, -1)) === '{"min":3,"max":8}', 'resize down keeps the last fret');
  check(JSON.stringify(soloResize({ min: 5, max: 8 }, 2, 1)) === '{"min":5,"max":6}', 'shrink up');
  check(JSON.stringify(soloResize({ min: 21, max: 24 }, 6, 1)) === '{"min":19,"max":24}', 'resize at the neck end clamps');
  check(JSON.stringify(soloResize({ min: 0, max: 3 }, 9, -1)) === `{"min":0,"max":${SOLO_MAX_BOX_FRETS - 1}}`, 'resize max and neck start');
  check(soloGrowDir(['up', 'up', 'down'], 1) === -1 && soloGrowDir(['up', 'up', 'down'], 2) === -1 && soloGrowDir(['up', 'up'], 0) === 1, 'grow direction toward the next box');
}

console.log('\n=== override validators ===');
const bad = sanitizeSoloOverrides([null, 'x', { top: 'a', bot: 2.6, overlap: 99 }, { overlap: -3, frets: 3 }, { str: 4, n: 4 }, [], 7, { frets: 99, str: 1 }, { str: 2, n: 3, frets: 0.4 }]);
console.log('  ' + JSON.stringify(bad));
check(JSON.stringify(bad) === JSON.stringify([null, null, null, { frets: 3 }, { str: 2, n: 4 }, null, null, { frets: 7 }, { str: 2, n: 3, frets: 1 }]), 'sanitizer output (old top/bot/overlap dropped)');
check(sanitizeSoloOverrides('nope').length === 0 && sanitizeSoloOverrides({ a: 1 }).length === 0, 'sanitizer: non-arrays');
check(JSON.stringify(soloOverrideStrings([5, 4], { str: 3, n: 1 })) === '[3]', 'one string');
check(JSON.stringify(soloOverrideStrings([2, 1, 0], { str: 4, n: 6 })) === '[5,4,3,2,1,0]', '6 strings, table order kept');
check(JSON.stringify(soloOverrideStrings([5, 4], {})) === '[5,4]', 'no strings override: table group');
check(computeSolopath(key, cam7, 'up', { overrides: [{ top: 99, overlap: -4 } as unknown as SoloRegionOverride, 'junk' as unknown as SoloRegionOverride] }).length === 4, 'bad overrides do not break the planner');
{
  // old stored data (relative strings, overlap, w) loads without errors
  const old = sanitizeSoloOverrides([{ top: 1, overlap: 3 }, { top: 1, fret: 9, str: 1, w: 5 }, { overlap: 2 }]);
  console.log('  old data → ' + JSON.stringify(old));
  check(JSON.stringify(old) === JSON.stringify([null, { str: 1, frets: 5, fret: 9 }, null]), 'old data migrated / dropped');
  check(computeSolopath(key, cgaf, 'up', { startFret: 5, overrides: old })[1].region.min === 9, 'old pin still honoured');
}

console.log('\n=== dragged boxes (pins) ===');
{
  const rs = (p: SolopathChord[]) => p.map((c) => `${c.name} ${c.region.min}-${c.region.max} s${Math.min(...c.strings)}-${Math.max(...c.strings)}`).join(' | ');
  const pinCases: [string, ProgChord[], SoloDirection, number, number, { fret: number; str: number; w: number; n: number }][] = [
    ['C G Am F up, G to fr 10 on G–D', cgaf, 'up', 5, 1, { fret: 10, str: 2, w: 4, n: 2 }],
    ['C G Am F up, Am far down to fr 2', cgaf, 'up', 5, 2, { fret: 2, str: 3, w: 4, n: 2 }],
    ['C Am F G7 up, C to fr 0 high strings', cam7, 'up', 3, 0, { fret: 0, str: 0, w: 5, n: 2 }],
    ['C Am F G7 down, F to fr 8', cam7, 'down', 12, 2, { fret: 8, str: 1, w: 4, n: 2 }],
    ['Dm7 G7 Cmaj7 Am7, last box to 20', [pick('ii', 'm7'), pick('V', '7'), pick('I', 'maj7'), pick('vi', 'm7')], 'up', 3, 3, { fret: 20, str: 3, w: 5, n: 3 }],
  ];
  for (const [title, prog, dir, st, i, pos] of pinCases) {
    const plain = computeSolopath(key, prog, dir, { startFret: st });
    const ovs = soloPinOverrides([], i, pos, prog.length);
    const p = computeSolopath(key, prog, dir, { startFret: st, overrides: ovs });
    console.log(`\n${title}\n  plan: ${rs(plain)}\n  pin : ${rs(p)}`);
    const c = p[i];
    const n = plain[i].strings.length;
    check(c.region.min === pos.fret && c.region.max === pos.fret + pos.w - 1, `${title}: pinned frets ${c.region.min}-${c.region.max}`);
    check(Math.min(...c.strings) === pos.str && c.strings.length === n, `${title}: pinned strings ${c.strings} (count ${n})`);
    check(c.cells.every((x) => c.strings.includes(x.s) && x.f >= pos.fret && x.f <= pos.fret + pos.w - 1), `${title}: notes inside the pinned box`);
    // boxes two or more away from the pin keep their planned place
    p.forEach((x, k) => { if (Math.abs(k - i) >= 2) check(x.region.min === plain[k].region.min && x.region.max === plain[k].region.max, `${title}: box ${k + 1} moved (${plain[k].region.min}-${plain[k].region.max} → ${x.region.min}-${x.region.max})`); });
    p.forEach((x, k) => { if (Math.abs(k - i) === 1 && (x.region.min !== plain[k].region.min || x.region.max !== plain[k].region.max)) console.log(`  neighbour ${k + 1} ${x.name} adjusted ${plain[k].region.min}-${plain[k].region.max} → ${x.region.min}-${x.region.max}`); });
    p.forEach((x, k) => { if (!x.wrap) for (const t of x.transitions) check(Math.abs(t.to.f - t.from.f) <= 4 && Math.abs(t.to.s - t.from.s) <= 1, `${title}: step too far`); });
    console.log('  steps: ' + p.map((x) => `${x.name}[${x.transitions.map((t) => t.kind).join(',') || '—'}]`).join(' '));
    // Start still moves the boxes that are not pinned, the pinned one stays
    const p2 = computeSolopath(key, prog, dir, { startFret: st + 1, overrides: ovs });
    check(p2[i].region.min === pos.fret, `${title}: pin moved with Start`);
  }
  // a pinned box resized: it keeps its first fret (up) and stays put; neighbours keep their places
  const ovA = soloPinOverrides([], 1, { fret: 8, str: 2, w: 4, n: 2 }, 4);
  ovA[1] = { ...ovA[1]!, frets: 6 };
  const pa = computeSolopath(key, cgaf, 'up', { startFret: 5, overrides: ovA });
  check(pa[1].region.min === 8 && pa[1].region.max === 13, `pinned box 6 frets: ${pa[1].region.min}-${pa[1].region.max}`);
  console.log(`  pinned G 8-13 (6 frets) → Am ${pa[2].region.min}-${pa[2].region.max}`);
  // dropping keeps the strings and width, adds the place
  const kept = soloPinOverrides([{ frets: 3 }, { str: 1, n: 3, frets: 5 }, null], 1, { fret: 9, str: 2, w: 5, n: 3 }, 4);
  check(JSON.stringify(kept) === JSON.stringify([{ frets: 3 }, { str: 2, n: 3, frets: 5, fret: 9 }, null, null]), `drop keeps the other boxes: ${JSON.stringify(kept)}`);
  // absolute strings survive a reorder: the box keeps them wherever its chord goes
  const ovR = rel(cgaf, 'up', [{ top: 1 }, null, null, null]);
  const moved = computeSolopath(key, [cgaf[1], cgaf[2], cgaf[0], cgaf[3]], 'up', { startFret: 5, overrides: [null, null, ovR[0], null] });
  check(JSON.stringify([...moved[2].strings].sort()) === JSON.stringify([3, 4, 5]), `strings follow the chord after a reorder: ${moved[2].strings}`);

  console.log('\n=== clamping, snapping, tap vs drag ===');
  check(JSON.stringify(clampSoloPin(-3, -2, 4, 2)) === '{"fret":0,"str":0}', 'clamp low');
  check(JSON.stringify(clampSoloPin(30, 9, 4, 2)) === '{"fret":21,"str":4}', 'clamp high (fret 21–24, strings A–E)');
  check(JSON.stringify(clampSoloPin(22, 3, 5, 3)) === '{"fret":20,"str":3}', 'clamp width 5');
  check(JSON.stringify(clampSoloPin(10, 1, 4, 6)) === '{"fret":10,"str":0}', '6 strings: only str 0');
  const start = { fret: 5, str: 2, w: 4, n: 2 };
  check(JSON.stringify(soloDragSnap(start, 0.49 * 63.68, 0.49 * 42, 63.68, 42)) === '{"fret":5,"str":2}', 'snap: under half a fret / string stays');
  check(JSON.stringify(soloDragSnap(start, 2.6 * 63.68, -1.6 * 42, 63.68, 42)) === '{"fret":8,"str":0}', 'snap: rounds to frets and strings');
  check(JSON.stringify(soloDragSnap(start, 50 * 63.68, 10 * 42, 63.68, 42)) === '{"fret":21,"str":4}', 'snap: clamps to the neck');
  check(!soloIsDrag(3, 4) && !soloIsDrag(5.9, 0) && soloIsDrag(6, 0) && soloIsDrag(-4, -5), 'tap under 6 px, drag from 6 px');
  const san = sanitizeSoloOverrides([{ fret: 23, str: 2, w: 4 }, { fret: 5 }, { fret: 5, str: 9, w: 99 }, { fret: 'x', str: 1 }, { fret: 3, str: 1 }]);
  console.log('  ' + JSON.stringify(san));
  check(JSON.stringify(san) === JSON.stringify([{ str: 2, frets: 4, fret: 21 }, null, { str: 5, frets: 7, fret: 5 }, null, { str: 1, frets: 4, fret: 3 }]), 'sanitizer: pins (w → frets, max 7)');
  check(soloIsPinned(san[0]) && !soloIsPinned({ fret: 3 }) && !soloIsPinned(null), 'soloIsPinned');
  check(computeSolopath(key, cam7, 'up', { overrides: [{ fret: 24, str: 5, w: 10 }, { fret: 0, str: 0, w: 1 }, { fret: 12, str: 0, w: 4 }, { fret: 12, str: 0, w: 4 }] }).length === 4, 'extreme pins do not break the planner');
}

console.log('\n=== progression reorder ===');
{
  const L = ['C', 'G', 'Am', 'F', 'Dm'];
  const eq = (a: unknown, b: unknown, m: string) => check(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}`);
  eq(moveItem(L, 0, 3), ['G', 'Am', 'F', 'C', 'Dm'], 'move forward');
  eq(moveItem(L, 4, 1), ['C', 'Dm', 'G', 'Am', 'F'], 'move back');
  eq(moveItem(L, 2, 2), L, 'same place');
  eq(moveItem(L, 1, 99), ['C', 'Am', 'F', 'Dm', 'G'], 'clamped to the end');
  eq(moveItem(L, 9, 0), L, 'bad index ignored');
  check(L.join() === 'C,G,Am,F,Dm', 'input not mutated');
  eq(previewOrder(4, 3, 0), [3, 0, 1, 2], 'preview order');
  // every index follows its item, for all moves
  let ok = true;
  for (let f = 0; f < L.length; f++) for (let to = 0; to < L.length; to++) {
    const m = moveItem(L, f, to);
    for (let k = 0; k < L.length; k++) if (m[remapIndexAfterMove(k, f, to)!] !== L[k]) ok = false;
  }
  check(ok, 'remapIndexAfterMove follows every item');
  check(remapIndexAfterMove(null, 0, 3) === null, 'no selection stays none');
  console.log('  move / remap / preview checked for all 25 moves of 5 chips');
}

console.log('\n=== 4-string bass (G D A E) ===');
{
  const B = BASS4_STRINGS;
  const pc = (x: number) => ((x % 12) + 12) % 12;
  check(JSON.stringify(B.map((x) => x.midi)) === '[43,38,33,28]', 'bass tuning G2 D2 A1 E1');
  check(getInstrument('bass4').strings === B && getInstrument('nope').id === 'guitar', 'instrument lookup / fallback');
  // shapes and string sets
  check(JSON.stringify(stringSetsFor('triad').map((x) => x.label)) === JSON.stringify(TRIAD_STRING_SETS.map((x) => x.label)) &&
    JSON.stringify(stringSetsFor('triad').map((x) => x.strings)) === JSON.stringify(TRIAD_STRING_SETS.map((x) => x.strings)) &&
    JSON.stringify(stringSetsFor('arp7').map((x) => x.strings)) === JSON.stringify(ARP7_STRING_SETS.map((x) => x.strings)), 'guitar string sets unchanged');
  check(JSON.stringify(getShapeLabels('triad', B)) === '["EAD","ADG"]' && JSON.stringify(getShapeLabels('arp7', B)) === '["EADG"]', `bass string sets ${getShapeLabels('triad', B)} / ${getShapeLabels('arp7', B)}`);
  check(getShapeCount('pentatonic', B) === 5 && getShapeCount('scale', B) === 7, 'bass position counts');
  for (const [np, offs, n] of [[2, [0, 2, 4, 7, 9], 5], [3, [0, 2, 4, 5, 7, 9, 11], 7]] as [number, number[], number][]) {
    for (let k = 0; k < n; k++) {
      const r = getShapeCells(0, offs, np, k, 24, B);
      const cells = [...r.cells].map((c) => c.split('-').map(Number));
      check(r.ranges.length > 0 && cells.every(([st, f]) => st >= 0 && st <= 3 && f >= 0 && f <= 24 && offs.includes(pc(B[st].midi + f))), `bass position ${np}nps ${k + 1}`);
      check(r.ranges.every((rg) => cells.filter(([, f]) => f >= rg.min && f <= rg.max).length === np * 4), `bass position ${np}nps ${k + 1}: ${np} notes on each of 4 strings`);
    }
  }
  const sc = getStringSetCells(0, [0, 4, 7], 1, 'triad', 24, B);
  check([...sc.cells].every((c) => ['0', '1', '2'].includes(c.split('-')[0])) && getStringSetCells(0, [0, 4, 7], 3, 'triad', 24, B).cells.size === 0, 'bass triad set A-D-G, a guitar-only index is empty');
  // staircase groups
  const lab = (n: number, d: SoloDirection) => soloGroupSequence(n, d, B).map((g) => g.label).join(' ');
  console.log(`  up:   1: ${lab(1, 'up')} | 2: ${lab(2, 'up')} | 3: ${lab(3, 'up')} | 4: ${lab(4, 'up')} | 5: ${lab(5, 'up')}`);
  console.log(`  down: 4: ${lab(4, 'down')} | 8: ${lab(8, 'down')}`);
  check(lab(3, 'up') === 'E–A A–D D–G' && lab(4, 'up') === 'E–A A–D A–D D–G' && lab(4, 'down') === 'D–G A–D A–D E–A', 'bass staircase E–A → A–D → D–G');
  for (let n = 1; n <= 16; n++) for (const d of ['up', 'down'] as SoloDirection[]) {
    const seq = soloGroupSequence(n, d, B);
    check(seq.length === n && seq.every((g) => g.strings.length >= 1 && g.strings.every((x) => x >= 0 && x <= 3)), `bass groups ${n} ${d}`);
  }
  check(lab(4, 'up') !== soloGroupSequence(4, 'up').map((g) => g.label).join(' '), 'guitar groups untouched by a bass run');
  // full planner on bass, every progression, both directions, every start
  let layouts = 0;
  let guide = 0;
  let steps = 0;
  for (const [title, prog] of progs) for (const dir of ['up', 'down'] as SoloDirection[]) {
    const r = solopathStartRange(prog.length, dir);
    for (let st = r.min; st <= r.max; st++) {
      const p = computeSolopath(key, prog, dir, { startFret: st, tuning: B });
      layouts++;
      check(p.length === prog.length, `${title} bass: length`);
      p.forEach((c) => {
        const ok = c.strings.every((x) => x >= 0 && x <= 3) && c.spans.length === 4 && c.cells.every((x) => x.s >= 0 && x.s <= 3);
        check(ok, `${title} bass ${dir} ${st}: ${c.name} outside the 4 strings`);
        check(c.strings.every((x) => c.spans[x]?.min === c.region.min && c.spans[x]?.max === c.region.max), `${title} bass: ${c.name} not a rectangle`);
        check(c.shapeLabel === 'scale', `${title} bass: CAGED label ${c.shapeLabel}`);
        check(c.cells.every((x) => pc(B[x.s].midi + x.f) === pc(c.rootChroma + x.semi)), `${title} bass: ${c.name} wrong pitch`);
        if (!c.wrap) {
          steps++;
          if (c.transitions.some((t) => t.kind === 'guide' || t.kind === 'third')) guide++;
          for (const t of c.transitions) check(Math.abs(t.to.f - t.from.f) <= 4 && Math.abs(t.to.s - t.from.s) <= 1, `${title} bass: step too far`);
        }
      });
    }
  }
  console.log(`  ${layouts} bass layouts planned, guide-tone class steps ${guide}/${steps}`);
  const cam7b = progs[0][1];
  const pb = computeSolopath(key, cam7b, 'up', { startFret: 3, tuning: B });
  console.log('  C Am F G7 up fr 3: ' + pb.map((c) => `${c.name} ${c.groupLabel} ${c.region.min}-${c.region.max} [${c.transitions.map((t) => `${t.fromName}${B[t.from.s].label}${t.from.f}→${t.toName}${B[t.to.s].label}${t.to.f} ${t.kind}`).join(', ')}]`).join(' | '));
  // the guitar run right after a bass run is unchanged (no tuning left over)
  const g1 = JSON.stringify(computeSolopath(key, cam7b, 'up', { startFret: 3 }));
  computeSolopath(key, cam7b, 'up', { startFret: 3, tuning: B });
  check(g1 === JSON.stringify(computeSolopath(key, cam7b, 'up', { startFret: 3 })), 'guitar unchanged after a bass run');
  // overrides clamp to 4 strings
  check(JSON.stringify(sanitizeSoloOverrides([{ str: 4, n: 2 }, { str: 1, n: 6 }, { str: 5, fret: 7, frets: 4 }], 16, 4)) === JSON.stringify([{ str: 2, n: 2 }, { str: 0, n: 4 }, { str: 3, frets: 4, fret: 7 }]), 'guitar-style overrides clamp to the bass strings');
  check(JSON.stringify(soloOverrideStrings([3, 2], { str: 1, n: 3 }, 4)) === '[3,2,1]' && JSON.stringify(soloOverrideStrings([3, 2], { str: 3, n: 3 }, 4)) === '[3,2,1]', 'bass strings override');
  check(JSON.stringify(clampSoloPin(10, 9, 4, 2, 4)) === '{"fret":10,"str":2}' && JSON.stringify(soloDragSnap({ fret: 5, str: 1, w: 4, n: 2 }, 0, 500, 63.68, 42, 4)) === '{"fret":5,"str":2}', 'bass drag clamps to the E string');
  const ovB = soloPinOverrides([{ str: 5, n: 3 }], 1, { fret: 9, str: 1, w: 4, n: 2 }, 4, 4);
  const pp = computeSolopath(key, cam7b, 'up', { startFret: 3, overrides: ovB, tuning: B });
  check(pp[1].region.min === 9 && Math.min(...pp[1].strings) === 1 && pp[0].strings.every((x) => x <= 3), `bass: pinned box + clamped strings ${JSON.stringify(ovB)}`);
  const wide = computeSolopath(key, cam7b, 'down', { startFret: 12, overrides: [null, { frets: 6 }, { str: 0, n: 4 }], tuning: B });
  check(wide[1].region.max - wide[1].region.min + 1 === 6 && wide[2].strings.length === 4, 'bass: frets width and all 4 strings');
}

// --- Parallel mode remap (Key+Degree) + Blues overlay ---
{
  console.log('\n=== Parallel mode remap ===');
  const C = 0;
  const cases: ['ionian' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'locrian', string, string][] = [
    ['ionian', 'C', 'I'],
    ['dorian', 'Bb', 'ii'],
    ['phrygian', 'Ab', 'iii'],
    ['lydian', 'G', 'IV'],
    ['mixolydian', 'F', 'V'],
    ['aeolian', 'Eb', 'vi'],
    ['locrian', 'Db', 'vii°'],
  ];
  for (const [mode, wantKey, wantDeg] of cases) {
    const r = remapForParallelMode(C, mode);
    check(r.key === wantKey && r.degree === wantDeg, `C to ${mode}: ${JSON.stringify(r)}`);
    const root = (CHROMATIC_NOTES.indexOf(r.key) + getDegreeSpec(r.degree).semitonesFromKey) % 12;
    check(root === C, `C to ${mode} keeps focus root C (got ${root})`);
  }
  check(modeIdForDegree('ii') === 'dorian' && modeIdForDegree('V') === 'mixolydian', 'modeIdForDegree');
  const maj = [0, 2, 4, 7, 9];
  const min = [0, 3, 5, 7, 10];
  check(getPentaOverlayNotes('dorian', C, C, maj).offsets.length === 0, 'mode id no longer paints dots');
  check(JSON.stringify(getPentaOverlayNotes('blues', C, C, maj).offsets) === JSON.stringify([3, 6]), 'Blues on maj pent -> b3+b5');
  check(JSON.stringify(getPentaOverlayNotes('blues', C, C, min).offsets) === JSON.stringify([6]), 'Blues on min pent -> b5 only');
  check(getPentaOverlayNotes('off', C, C, maj).offsets.length === 0, 'Off empty');
  // Bb / ii = C Dorian: minor pent + 2 (D and A)
  const dorianSpec = getDegreeSpec('ii');
  const dorColours = getDegreeModeColourNotes(dorianSpec.scaleOffsets, dorianSpec.scaleIntervals, dorianSpec.pentatonicOffsets);
  check(JSON.stringify(dorColours.offsets) === JSON.stringify([2, 9]) && dorColours.intervals[2] === '2' && dorColours.intervals[9] === '6', `Dorian colours 2+6: ${JSON.stringify(dorColours)}`);
  const ionColours = getDegreeModeColourNotes(getDegreeSpec('I').scaleOffsets, getDegreeSpec('I').scaleIntervals, getDegreeSpec('I').pentatonicOffsets);
  check(JSON.stringify(ionColours.offsets) === JSON.stringify([5, 11]), `Ionian colours 4+7: ${JSON.stringify(ionColours)}`);
  const merged = mergeOverlayNotes(dorColours, getPentaOverlayNotes('blues', C, C, min));
  check(merged.offsets.includes(2) && merged.offsets.includes(6) && merged.offsets.includes(9), `mode+blues merge: ${JSON.stringify(merged)}`);
  // One-pass Ionian colours: E-box keeps D9 (7) + A8 (4), never G4 with D9
  const ion = getDegreeSpec('I');
  const ionCols = getDegreeModeColourNotes(ion.scaleOffsets, ion.scaleIntervals, ion.pentatonicOffsets);
  const eBox = [...pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, 0, false, STANDARD_STRINGS)];
  check(eBox.includes('3-9') && eBox.includes('4-8'), `E-box includes D9+A8: ${JSON.stringify(eBox)}`);
  const aBox = [...pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, 3, false, STANDARD_STRINGS)];
  check(aBox.includes('2-4') && aBox.includes('3-3'), `A-box includes G4+D3: ${JSON.stringify(aBox)}`);
  // In-box octave repeats: more than one string for colour tones when the window allows
  const gBox = [...pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, 4, false, STANDARD_STRINGS)];
  check(gBox.includes('2-4') && !gBox.includes('3-9'), `G-box 7 on G4 not D9: ${JSON.stringify(gBox)}`);
  check(gBox.includes('4-8') || gBox.includes('1-6'), `G-box has 4 somewhere: ${JSON.stringify(gBox)}`);
  // All five CAGED boxes (with octaves): colours on G/B/e as well as E/A/D
  const allIon = new Set<string>();
  for (let k = 0; k < 5; k++) {
    pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, k, true, STANDARD_STRINGS).forEach((c) => allIon.add(c));
  }
  const labs = [...allIon].map((c) => {
    const [s, f] = c.split('-').map(Number);
    return STANDARD_STRINGS[s].label + f;
  });
  check(labs.some((x) => x.startsWith('G')) && labs.some((x) => x.startsWith('B')), `C Ionian All spans G/B: ${labs.sort().join(',')}`);
  // Every UI shape 1–5 has colour frets (all in-window strings)
  for (let k = 0; k < 5; k++) {
    const cells = [...pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, k, false, STANDARD_STRINGS, 24, ion.scaleOffsets)];
    check(cells.length >= 2, `Ionian shape ${k + 1} has colours, got ${cells.length}: ${JSON.stringify(cells)}`);
  }
  const openC = [...pickModeColourCellsForPentShape(0, ion.pentatonicOffsets, ionCols.offsets, 2, false, STANDARD_STRINGS, 24, ion.scaleOffsets)];
  // G4 with pent G0+A2 spans 5 frets — forbidden; 7 stays on B (or A)
  check(!openC.includes('2-4') && (openC.includes('1-0') || openC.includes('4-2')), `C-box 7 not on G4 (4-fret rule): ${JSON.stringify(openC)}`);
  check(openC.includes('3-3'), `C-box 4 on D3: ${JSON.stringify(openC)}`);
  // Span rule: every colour cell ≤4 frets with its string's pent pair
  for (const roman of ['I', 'IV', 'vii°'] as const) {
    const sp = getDegreeSpec(roman);
    const col = getDegreeModeColourNotes(sp.scaleOffsets, sp.scaleIntervals, sp.pentatonicOffsets);
    for (let k = 0; k < 5; k++) {
      const shape = getShapeCells(0, sp.pentatonicOffsets, 2, k, 24, STANDARD_STRINGS, false);
      const cells = [...pickModeColourCellsForPentShape(0, sp.pentatonicOffsets, col.offsets, k, false, STANDARD_STRINGS)];
      const pentBy: Record<number, number[]> = {};
      for (const c of shape.cells) {
        const [si, f] = c.split('-').map(Number);
        (pentBy[si] ??= []).push(f);
      }
      for (const c of cells) {
        const [si, f] = c.split('-').map(Number);
        const span = Math.max(...(pentBy[si] ?? []), f) - Math.min(...(pentBy[si] ?? []), f) + 1;
        check(span <= 4, `${roman} shape${k + 1} ${c} spans ${span} frets with pent`);
      }
    }
  }
  // Every degree/mode: each primary box has at least the colour tones somewhere in-window
  for (const roman of ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as const) {
    const sp = getDegreeSpec(roman);
    const col = getDegreeModeColourNotes(sp.scaleOffsets, sp.scaleIntervals, sp.pentatonicOffsets);
    if (col.offsets.length === 0) continue;
    for (let k = 0; k < 5; k++) {
      const cells = [...pickModeColourCellsForPentShape(0, sp.pentatonicOffsets, col.offsets, k, false, STANDARD_STRINGS)];
      check(cells.length > 0, `${roman} shape ${k + 1} empty colours`);
    }
  }
}

// --- Multi-shape + octave filter ---
{
  console.log('\n=== Shape multi-select / octaves ===');
  const maj = [0, 2, 4, 7, 9];
  const full = getShapeCells(0, maj, 2, 0, 24, STANDARD_STRINGS, true);
  const one = getShapeCells(0, maj, 2, 0, 24, STANDARD_STRINGS, false);
  check(full.ranges.length >= one.ranges.length, `octaves on has >= instances (${full.ranges.length} vs ${one.ranges.length})`);
  check(one.ranges.length === 1, `octaves off → one primary box (${one.ranges.length})`);
  check(one.ranges[0].min === Math.min(...full.ranges.map((r) => r.min)), 'primary is the lowest box');
  const a = getShapeCells(0, maj, 2, 0, 24, STANDARD_STRINGS, false);
  const b = getShapeCells(0, maj, 2, 1, 24, STANDARD_STRINGS, false);
  const m = mergeShapeResults([a, b]);
  const overlap = [...a.cells].filter((c) => b.cells.has(c)).length;
  check(m.cells.size === a.cells.size + b.cells.size - overlap, `merge two shapes cells: ${m.cells.size}`);
  check(m.ranges.length === 1, `neighbouring shapes coalesce to one frame (${m.ranges.length})`);
  const coal = coalesceShapeRanges([{ min: 0, max: 3 }, { min: 2, max: 5 }, { min: 12, max: 15 }]);
  check(JSON.stringify(coal) === JSON.stringify([{ min: 0, max: 5 }, { min: 12, max: 15 }]), `coalesce overlaps + keep octave gap: ${JSON.stringify(coal)}`);
  check(JSON.stringify(coalesceShapeRanges([{ min: 0, max: 3 }, { min: 4, max: 7 }])) === JSON.stringify([{ min: 0, max: 7 }]), 'abutting ranges become one frame');
}

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED'}`);
