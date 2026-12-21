/**
 * Songbook (v47): song storage, keys, diatonic chords, chord transposition,
 * structure parser and the Simplify engine. Pure functions except load/save.
 * Syntax reference: docs/songbook.md. Tests: npx tsx scripts/songbookTest.ts
 */

// ───────────────────────── Songs & storage ─────────────────────────

export interface Song {
  id: string;
  title: string;
  bpm: number | null;
  key: string; // '' = no key
  structure: string;
  createdAt: number;
  updatedAt: number;
}

export const SONGBOOK_STORAGE_KEY = 'songsponge:songbook:v1';
export const SONGBOOK_SELECTED_KEY = 'songsponge:songbook:selected';

export const EXAMPLE_STRUCTURE = [
  '[Intro · ring]',
  '| Bm | G | D | A |',
  '',
  '[Strophe · soft]',
  '| Bm | D | A | E |',
  '| Am | G | C | F |',
  '',
  '[Refrain · hard]',
  '| C | G | Am | F | 2x',
  '',
  '[Strophe · soft]',
  '| Bm | D | A | E |',
  '| Am | G | C | F |',
  '',
  '[Refrain · hard]',
  '| C | G | Am | F |',
  '| C | G | Am | F |',
  '| C◇ | G◇ | Am◇ | F✕ |',
].join('\n');

export function newSongId(): string {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function createSong(partial: Partial<Song> = {}): Song {
  const now = Date.now();
  return {
    id: newSongId(),
    title: 'Untitled song',
    bpm: null,
    key: '',
    structure: '[Strophe]\n| ',
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function exampleSong(): Song {
  return createSong({ title: 'Example Song', bpm: 120, key: 'G', structure: EXAMPLE_STRUCTURE });
}

export function sanitizeSong(v: unknown): Song | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id) return null;
  const bpm = typeof o.bpm === 'number' && Number.isFinite(o.bpm) && o.bpm > 0 ? Math.round(o.bpm) : null;
  const key = typeof o.key === 'string' ? normalizeKey(o.key) : '';
  const now = Date.now();
  return {
    id: o.id,
    title: typeof o.title === 'string' ? o.title : 'Untitled song',
    bpm,
    key,
    structure: typeof o.structure === 'string' ? o.structure : '',
    createdAt: typeof o.createdAt === 'number' ? o.createdAt : now,
    updatedAt: typeof o.updatedAt === 'number' ? o.updatedAt : now,
  };
}

/** Load songs; seeds one example song only on the very first visit (storage key absent/invalid). */
export function loadSongs(storage: Pick<Storage, 'getItem'> = localStorage): Song[] {
  try {
    const raw = storage.getItem(SONGBOOK_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(sanitizeSong).filter((s): s is Song => s !== null);
      }
    }
  } catch {
    /* fall through to seed */
  }
  return [exampleSong()];
}

export function saveSongs(songs: Song[], storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(SONGBOOK_STORAGE_KEY, JSON.stringify(songs));
  } catch {
    /* ignore quota errors */
  }
}

// ───────────────────────── Notes & keys ─────────────────────────

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_CHROMA = [0, 2, 4, 5, 7, 9, 11];
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/**
 * Standard guitarist keys (v53, international B/Bb, never H):
 * Db over C# (5 flats vs 7 sharps), F# over Gb (IV = B, not Cb), Ebm over D#m (leading tone D, no C##).
 * Used when no ♭/♯ preference is given.
 */
export const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
export const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'] as const;

export type EnharmonicPref = 'flat' | 'sharp';

/** The 5 enharmonic key pairs (5–7 accidentals) as [flat, sharp] (v54: both sides are first-class keys). */
export const ENHARMONIC_PAIRS: readonly (readonly [string, string])[] = [
  ['Db', 'C#'],
  ['Gb', 'F#'],
  ['Ebm', 'D#m'],
  ['Abm', 'G#m'],
  ['Bbm', 'A#m'],
];

function pick(list: readonly string[], pref: EnharmonicPref): string[] {
  return list.map((k) => {
    const pair = ENHARMONIC_PAIRS.find((pr) => pr.includes(k));
    return pair ? pair[pref === 'flat' ? 0 : 1] : k;
  });
}
export function getMajorKeys(pref: EnharmonicPref): string[] {
  return pick(MAJOR_KEYS, pref);
}
export function getMinorKeys(pref: EnharmonicPref): string[] {
  return pick(MINOR_KEYS, pref);
}
export function getKeysForMode(pref: EnharmonicPref): { major: string[]; minor: string[] } {
  return { major: getMajorKeys(pref), minor: getMinorKeys(pref) };
}
/** Enharmonic twin of a key (Db <-> C#, Gb <-> F#, Ebm <-> D#m, Abm <-> G#m, Bbm <-> A#m), else null. */
export function getEnharmonicTwin(key: string): string | null {
  const pair = ENHARMONIC_PAIRS.find((pr) => pr.includes(key));
  if (!pair) return null;
  return pair[0] === key ? pair[1] : pair[0];
}
/** 'flat' / 'sharp' for the 10 enharmonic keys, null for all others. */
export function getKeyEnharmonicSide(key: string): EnharmonicPref | null {
  const pair = ENHARMONIC_PAIRS.find((pr) => pr.includes(key));
  if (!pair) return null;
  return pair[0] === key ? 'flat' : 'sharp';
}

/** Rare spellings mapped to a supported key. */
const KEY_ALIASES: Record<string, string> = {
  'D#': 'Eb', 'G#': 'Ab', 'A#': 'Bb', Cb: 'B', 'E#': 'F', 'B#': 'C', Fb: 'E',
  Dbm: 'C#m', Gbm: 'F#m', Cbm: 'Bm', 'E#m': 'Fm', 'B#m': 'Cm', Fbm: 'Em',
};

/** Map a key name to a supported key ('' when unknown). */
export function normalizeKey(k: string): string {
  if (ALL_KEYS.includes(k)) return k;
  return KEY_ALIASES[k] ?? '';
}
export const ALL_KEYS: readonly string[] = [...MAJOR_KEYS, ...MINOR_KEYS, ...ENHARMONIC_PAIRS.map((pr) => (MAJOR_KEYS as readonly string[]).includes(pr[0]) || (MINOR_KEYS as readonly string[]).includes(pr[0]) ? pr[1] : pr[0])];

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm']);

export function isSongKey(k: string): boolean {
  return ALL_KEYS.includes(k);
}

interface NoteParts {
  letter: number; // 0..6 index into LETTERS
  acc: number; // -2..2
}

function accValue(s: string): number {
  let n = 0;
  for (const ch of s) {
    if (ch === '#' || ch === '♯') n++;
    else if (ch === 'b' || ch === '♭') n--;
  }
  return n;
}

function parseNote(name: string): NoteParts | null {
  const m = /^([A-G])([#b♯♭]{0,2})$/.exec(name);
  if (!m) return null;
  return { letter: LETTERS.indexOf(m[1] as (typeof LETTERS)[number]), acc: accValue(m[2]) };
}

function chromaOf(p: NoteParts): number {
  return (((LETTER_CHROMA[p.letter] + p.acc) % 12) + 12) % 12;
}

function noteName(p: NoteParts): string {
  const acc = p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc);
  return LETTERS[p.letter] + acc;
}

export function noteChroma(name: string): number | null {
  const p = parseNote(name);
  return p ? chromaOf(p) : null;
}

export interface KeyInfo {
  tonic: string;
  minor: boolean;
}

export function parseKey(raw: string): KeyInfo | null {
  const key = normalizeKey(raw);
  if (!key) return null;
  const minor = key.endsWith('m');
  return { tonic: minor ? key.slice(0, -1) : key, minor };
}

export function keyPrefersFlats(key: string): boolean {
  return FLAT_KEYS.has(key);
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];

/** The 7 scale notes, spelled with one letter each (e.g. F# major ends in E#). */
export function scaleNotes(key: string): string[] {
  const info = parseKey(key);
  if (!info) return [];
  const t = parseNote(info.tonic)!;
  const tc = chromaOf(t);
  const steps = info.minor ? MINOR_STEPS : MAJOR_STEPS;
  return steps.map((st, i) => {
    const letter = (t.letter + i) % 7;
    const target = (tc + st) % 12;
    let acc = target - LETTER_CHROMA[letter];
    if (acc > 6) acc -= 12;
    if (acc < -6) acc += 12;
    return noteName({ letter, acc });
  });
}

export interface DiatonicChord {
  roman: string;
  name: string;
}

const MAJOR_ROMANS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const MAJOR_QUALS = ['', 'm', 'm', '', '', 'm', '°'];
const MINOR_ROMANS = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
const MINOR_QUALS = ['m', '°', '', 'm', 'm', '', ''];


export function diatonicChords(key: string): DiatonicChord[] {
  const info = parseKey(key);
  if (!info) return [];
  const notes = scaleNotes(key);
  const romans = info.minor ? MINOR_ROMANS : MAJOR_ROMANS;
  const quals = info.minor ? MINOR_QUALS : MAJOR_QUALS;
  // Strict one letter per degree (v54): C# major = C# D#m E#m F# G# A#m B#°.
  return notes.map((n, i) => ({ roman: romans[i], name: n + quals[i] }));
}

/** Key a given number of semitones away, spelled from MAJOR_KEYS / MINOR_KEYS. */
export function transposeKey(key: string, semis: number, pref?: EnharmonicPref): string {
  const info = parseKey(key);
  if (!info) return key;
  const c = (((noteChroma(info.tonic)! + semis) % 12) + 12) % 12;
  const list: readonly string[] = pref ? (info.minor ? getMinorKeys(pref) : getMajorKeys(pref)) : info.minor ? MINOR_KEYS : MAJOR_KEYS;
  return list.find((k) => noteChroma(info.minor ? k.slice(0, -1) : k) === c)!;
}

/** Semitones (-5..6) from one key to another (tonic to tonic). */
export function semitonesBetween(fromKey: string, toKey: string): number {
  const a = parseKey(fromKey);
  const b = parseKey(toKey);
  if (!a || !b) return 0;
  let d = (noteChroma(b.tonic)! - noteChroma(a.tonic)! + 12) % 12;
  if (d > 6) d -= 12;
  return d;
}

// ───────────────────────── Chord tokens ─────────────────────────

/** v56: 'band' = only the band plays, I sit out (chords stay visible). */
export type Dyn = 'ring' | 'soft' | 'hard' | 'stop' | 'band';
export type ChordMark = 'ring' | 'soft' | 'accent' | 'hard' | 'stop' | 'band';

export const DYN_ORDER: Dyn[] = ['ring', 'soft', 'hard', 'stop', 'band'];
/** Editor shorthand symbols (the chart shows colours/typography instead, v51). */
export const DYN_SYMBOL: Record<Dyn, string> = { ring: '◇', soft: 'p', hard: '!!', stop: '✕', band: '( )' };
export const DYN_LABEL: Record<Dyn, string> = {
  ring: 'Hit beat 1, let ring',
  soft: 'Soft / light',
  hard: 'Play hard',
  stop: 'Stop / break',
  band: 'Band only (I sit out, chords stay visible)',
};
/** Suffix written into the text when a chord mark is applied from the toolbar. */
export const CHORD_MARK_SUFFIX: Record<Dyn, string> = { ring: '◇', soft: '(p)', hard: '!!', stop: '✕', band: '' }; // band wraps: (Bm)

/** null = legacy marker (v47–v50 "build"): stripped from the chord, no styling. */
const MARK_SUFFIXES: [string, ChordMark | null][] = [
  ['(ring)', 'ring'],
  ['(soft)', 'soft'],
  ['(build)', null],
  ['(hard)', 'hard'],
  ['(stop)', 'stop'],
  ['(p)', 'soft'],
  ['!!', 'hard'],
  ['◇', 'ring'],
  ['◆', 'ring'],
  ['*', 'ring'],
  ['↗', null],
  ['✕', 'stop'],
  ['×', 'stop'],
  ['!', 'accent'],
];

/** Strip trailing dynamics markers from a token (repeatedly). */
export function splitMarks(token: string): { core: string; suffix: string; marks: ChordMark[] } {
  let core = token;
  const marks: ChordMark[] = [];
  let changed = true;
  while (changed && core.length > 0) {
    changed = false;
    for (const [suf, mark] of MARK_SUFFIXES) {
      if (core.length > suf.length && core.endsWith(suf)) {
        core = core.slice(0, -suf.length);
        if (mark) marks.unshift(mark);
        changed = true;
        break;
      }
    }
  }
  return { core, suffix: token.slice(core.length), marks };
}

const QUALITY_RE =
  /^(?:maj|Maj|MAJ|ma|min|mi|m|M|dim|aug|sus|add|alt|no|omit|Δ|°|ø|\+|-|−|[0-9]|#|b|♯|♭|\(|\)|,|\/(?=[0-9]))*$/;
const CHORD_RE = /^([A-G])([#b♯♭]?)(.*?)(?:\/([A-G])([#b♯♭]?))?$/;

export interface ChordParts {
  root: string;
  quality: string;
  bass: string | null;
}

export function parseChord(core: string): ChordParts | null {
  const m = CHORD_RE.exec(core);
  if (!m) return null;
  if (!QUALITY_RE.test(m[3])) return null;
  return { root: m[1] + m[2], quality: m[3], bass: m[4] ? m[4] + (m[5] ?? '') : null };
}

const STOP_WORDS = new Set(['✕', '×', 'STOP', 'Stop', 'stop', 'NC', 'N.C.', 'N.C', 'n.c.']);
const SYMBOL_TOKENS = new Set(['%', 'x', '.', '..', '...']);
/** A standalone "/" (spaces around it) = hold the previous chord for one beat: "| Bm / D C |". */
export const HOLD_TOKEN = '/';
/** Rest markers: alone in a bar = empty bar (Leertakt); next to a chord = a rest beat. */
export const REST_TOKENS = new Set(['-', '–', '—', '_']);

export type Token =
  | { kind: 'chord'; raw: string; chord: string; marks: ChordMark[] }
  | { kind: 'stop'; raw: string }
  | { kind: 'mark'; raw: string; marks: ChordMark[] }
  | { kind: 'rest'; raw: string }
  | { kind: 'hold'; raw: string }
  | { kind: 'symbol'; raw: string }
  | { kind: 'text'; raw: string };

/**
 * Band-only wrapper "(Bm)", "(Am/G#)", "(C7(b9))", optionally followed by marks "(Bm)◇".
 * Returns the inner text and what follows the closing parenthesis, or null.
 */
export function splitBand(raw: string): { inner: string; after: string } | null {
  if (raw[0] !== '(') return null;
  let depth = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '(') depth++;
    else if (raw[i] === ')') {
      depth--;
      if (depth === 0) {
        const inner = raw.slice(1, i);
        const after = raw.slice(i + 1);
        if (!inner) return null;
        const { core } = splitMarks(inner + after);
        if (!parseChord(core) || STOP_WORDS.has(core)) return null;
        if (after && splitMarks('C' + after).core !== 'C') return null;
        return { inner, after };
      }
    }
  }
  return null;
}

export function parseToken(raw: string): Token {
  if (STOP_WORDS.has(raw)) return { kind: 'stop', raw };
  const band = splitBand(raw);
  if (band) {
    const { core, marks } = splitMarks(band.inner + band.after);
    return { kind: 'chord', raw, chord: core, marks: ['band', ...marks.filter((m) => m !== 'band')] };
  }
  const { core, marks } = splitMarks(raw);
  if (marks.length && STOP_WORDS.has(core)) return { kind: 'stop', raw };
  if (parseChord(core)) return { kind: 'chord', raw, chord: core, marks };
  const only = MARK_SUFFIXES.find(([s]) => s === raw);
  if (only) return { kind: 'mark', raw, marks: only[1] ? [only[1]] : [] };
  if (raw === HOLD_TOKEN) return { kind: 'hold', raw };
  if (REST_TOKENS.has(raw)) return { kind: 'rest', raw };
  if (SYMBOL_TOKENS.has(raw)) return { kind: 'symbol', raw };
  return { kind: 'text', raw };
}

export interface TransposeCtx {
  semis: number;
  fromKey?: string;
  toKey?: string;
}

/** Minor keys that lean sharp for the chromatic #iv/bv slot (Am: dim -> D#, else Eb). */
const SHARP_MINORS = new Set(['Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m']);
const DIM_RE = /dim|°|ø|m7b5|m7♭5|^o/;

/**
 * Chromatic slots per target key: semitone offset from the tonic -> [scale degree index, accidental shift].
 * Major: bII, bIII, #IV, bVI, bVII (dim on +1/+8: #I°, #V°).
 * Minor: bII (Neapolitan), III# (V/iv), #iv/bv (key bias), Dorian VI#, leading tone VII#.
 */
const MAJOR_SLOTS: Record<number, [number, number]> = { 1: [1, -1], 3: [2, -1], 6: [3, 1], 8: [5, -1], 10: [6, -1] };
const MAJOR_DIM_SLOTS: Record<number, [number, number]> = { 1: [0, 1], 8: [4, 1] };
const MINOR_SLOTS: Record<number, [number, number]> = { 1: [1, -1], 4: [2, 1], 9: [5, 1], 11: [6, 1] };

/** Only double accidentals are simplified (C## -> D, Bbb -> A); single E#/B#/Cb/Fb stay (v54). */
function cleanNote(n: string, key: string): string {
  const p = parseNote(n);
  if (!p || Math.abs(p.acc) < 2) return n;
  const c = chromaOf(p);
  const natural = LETTER_CHROMA.indexOf(c);
  if (natural >= 0) return LETTERS[natural];
  return keyPrefersFlats(key) ? FLAT_NAMES[c] : SHARP_NAMES[c];
}

/** Spell a pitch class (0-11) inside a song key using the 12-slot context table. */
export function spellInKey(target: number, key: string, quality = ''): string {
  const info = parseKey(key);
  if (!info) return SHARP_NAMES[target];
  const k = normalizeKey(key);
  const scale = scaleNotes(k);
  const off = (target - noteChroma(info.tonic)! + 12) % 12;
  const steps = info.minor ? MINOR_STEPS : MAJOR_STEPS;
  const deg = steps.indexOf(off);
  if (deg >= 0) return cleanNote(scale[deg], k);
  const dim = DIM_RE.test(quality);
  let slot: [number, number] | undefined;
  if (info.minor) {
    if (off === 6) {
      const sharp = SHARP_MINORS.has(k) || (k === 'Am' && dim);
      slot = sharp ? [3, 1] : [4, -1];
    } else slot = MINOR_SLOTS[off];
  } else {
    slot = (dim && MAJOR_DIM_SLOTS[off]) || MAJOR_SLOTS[off];
  }
  if (!slot) return keyPrefersFlats(k) ? FLAT_NAMES[target] : SHARP_NAMES[target];
  const base = parseNote(scale[slot[0]])!;
  return cleanNote(noteName({ letter: base.letter, acc: base.acc + slot[1] }), k);
}

function transposeNote(name: string, ctx: TransposeCtx, quality = ''): string {
  const p = parseNote(name);
  if (!p) return name;
  const target = (((chromaOf(p) + ctx.semis) % 12) + 12) % 12;
  if (ctx.toKey && isSongKey(normalizeKey(ctx.toKey))) return spellInKey(target, ctx.toKey, quality);
  // No key: keep the chord's own accidental style; naturals follow the direction.
  const flats = p.acc < 0 || (p.acc === 0 && ctx.semis < 0);
  return flats ? FLAT_NAMES[target] : SHARP_NAMES[target];
}

/** Transpose one token; non-chords (and dynamics suffixes) stay untouched. */
export function transposeToken(raw: string, ctx: TransposeCtx): string {
  const band = splitBand(raw);
  if (band) return '(' + transposeToken(band.inner, ctx) + ')' + band.after;
  const { core, suffix } = splitMarks(raw);
  const c = parseChord(core);
  if (!c || STOP_WORDS.has(core)) return raw;
  const root = transposeNote(c.root, ctx, c.quality);
  const bass = c.bass ? '/' + transposeNote(c.bass, ctx) : '';
  return root + c.quality + bass + suffix;
}

/** Transpose a chord symbol given semitones and optional keys (convenience for tests/UI). */
export function transposeChord(chord: string, semis: number, fromKey?: string, toKey?: string): string {
  return transposeToken(chord, { semis, fromKey, toKey });
}

/** Transpose every chord inside bar lines; headers, notes, repeat counts untouched. */
export function transposeStructure(text: string, ctx: TransposeCtx): string {
  return text
    .split('\n')
    .map((line) => {
      if (HEADER_RE.test(line) || !line.trim() || NOTE_RE.test(line)) return line;
      if (!line.includes('|')) {
        const toks = line.trim().split(/\s+/).map(parseToken);
        const chordLine = toks.some((t) => t.kind === 'chord') && toks.every((t) => t.kind !== 'text');
        if (!chordLine) return line;
      }
      return line.replace(/[^\s|]+/g, (tok) => transposeToken(tok, ctx));
    })
    .join('\n');
}

export function transposeSong(input: Pick<Song, 'key' | 'structure'>, semis: number, pref?: EnharmonicPref): { key: string; structure: string } {
  const song = { key: normalizeKey(input.key) || input.key, structure: input.structure };
  const s = ((semis % 12) + 12) % 12 === 0 ? 0 : semis;
  if (s === 0) return { key: song.key, structure: song.structure };
  if (isSongKey(song.key)) {
    const toKey = transposeKey(song.key, s, pref);
    return { key: toKey, structure: transposeStructure(song.structure, { semis: s, fromKey: song.key, toKey }) };
  }
  return { key: song.key, structure: transposeStructure(song.structure, { semis: s }) };
}

/** Switch to the enharmonic twin key and respell every chord (0-semitone contextual transpose). */
export function respellToTwin(song: Pick<Song, 'key' | 'structure'>): { key: string; structure: string } {
  const twin = getEnharmonicTwin(song.key);
  if (!twin) return { key: song.key, structure: song.structure };
  return transposeSongToKey(song, twin);
}

export function transposeSongToKey(input: Pick<Song, 'key' | 'structure'>, rawTo: string): { key: string; structure: string } {
  const song = { key: normalizeKey(input.key) || input.key, structure: input.structure };
  const toKey = normalizeKey(rawTo) || rawTo;
  if (!isSongKey(song.key) || !isSongKey(toKey)) return { key: toKey, structure: song.structure };
  const semis = semitonesBetween(song.key, toKey);
  return { key: toKey, structure: transposeStructure(song.structure, { semis, fromKey: song.key, toKey }) };
}

// ───────────────────────── Structure parser ─────────────────────────

const HEADER_RE = /^\s*\[([^\]]*)\]\s*(.*)$/;
/** v56: "> cue" line = note on the current section (never transposed). */
const NOTE_RE = /^\s*>\s?(.*)$/;
/** v56: inline header note "[Strophe — quiet, count in]" (em dash with spaces). */
const HEADER_NOTE_RE = /\s+(?:—|–|--?)\s+/;
const REPEAT_RE = /^\(?\s*(?:(\d+)\s*[x×]|[x×]\s*(\d+))\s*\)?$/i;
const AS_ABOVE_RE = /\(?\s*(?:as above|wie oben)\s*\)?/i;

const DYN_ALIASES: Record<string, Dyn> = {
  ring: 'ring', '◇': 'ring', '◆': 'ring', '*': 'ring', 'let ring': 'ring', diamond: 'ring',
  soft: 'soft', p: 'soft', pp: 'soft', quiet: 'soft', leise: 'soft', mute: 'soft', muted: 'soft',
  hard: 'hard', '!!': 'hard', '!': 'hard', heavy: 'hard', loud: 'hard', f: 'hard', ff: 'hard', laut: 'hard',
  stop: 'stop', '✕': 'stop', '×': 'stop', break: 'stop', stops: 'stop',
  band: 'band', 'band only': 'band', 'band-only': 'band', bandonly: 'band', tacet: 'band', 'nur band': 'band',
};

export function parseDyn(s: string): Dyn | null {
  return DYN_ALIASES[s.trim().toLowerCase()] ?? null;
}

export function parseRepeat(s: string): number | null {
  const m = REPEAT_RE.exec(s.trim());
  if (!m) return null;
  const n = parseInt(m[1] ?? m[2], 10);
  return n >= 1 ? n : null;
}

export interface HeaderInfo {
  name: string;
  dynamic: Dyn | null;
  /** inline note after " — " ('' when none) */
  note: string;
}

/** "Strophe · soft" → { name: 'Strophe', dynamic: 'soft' } (also "Refrain !!", "Intro - ring"). */
const LEGACY_DYN = new Set(['build', '↗', 'cresc', 'crescendo', 'build up']);

export function parseHeaderInner(inner: string): HeaderInfo {
  const all = inner.trim();
  const nm = HEADER_NOTE_RE.exec(all);
  const notes: string[] = [];
  if (nm) notes.push(all.slice(nm.index + nm[0].length).trim());
  const head = nm ? all.slice(0, nm.index) : all;
  // "[Strophe · soft | quiet]": extra parts after the name that are no dynamic become the note (v57).
  const parts = head.split(/\s*[·•|]\s*/).filter(Boolean);
  if (parts.length > 1) {
    let dynamic: Dyn | null = null;
    const extra: string[] = [];
    for (const part of parts.slice(1)) {
      const d = parseDyn(part);
      if (d) dynamic = d;
      else if (!LEGACY_DYN.has(part.toLowerCase())) extra.push(part);
    }
    const base = parseHeaderName(parts[0]);
    return { name: base.name, dynamic: dynamic ?? base.dynamic, note: [...extra, ...notes].filter(Boolean).join(' · ') };
  }
  return { ...parseHeaderName(head), note: notes.filter(Boolean).join(' · ') };
}

function parseHeaderName(trimmed: string): { name: string; dynamic: Dyn | null } {
  // legacy "build" (removed in v51): strip it from the name, no dynamic
  const lm = /^(.*?)(?:\s*[·•|]\s*|[\s:\-–,]+)(\S+|build up)$/.exec(trimmed);
  if (lm && lm[1].trim() && LEGACY_DYN.has(lm[2].toLowerCase())) return { name: lm[1].trim(), dynamic: null };
  const parts = trimmed.split(/\s*[·•|]\s*/);
  if (parts.length > 1) {
    const d = parseDyn(parts[parts.length - 1]);
    if (d) return { name: parts.slice(0, -1).join(' · ').replace(/[\s:\-–]+$/, ''), dynamic: d };
  }
  const m = /^(.*?)[\s:\-–,]+(\S+)$/.exec(trimmed);
  if (m) {
    const d = parseDyn(m[2]);
    if (d && m[1].trim()) return { name: m[1].trim(), dynamic: d };
  }
  return { name: trimmed, dynamic: null };
}

export interface Bar {
  raw: string; // normalized (single spaces)
  tokens: Token[];
}

export interface BarLine {
  kind: 'bars';
  prefix: string;
  bars: Bar[];
  repeat: number;
  note: string;
}

export interface TextLine {
  kind: 'text';
  text: string;
}

export interface Block {
  kind: 'block';
  lines: (BarLine | TextLine)[];
  repeat: number;
}

export type Item = BarLine | TextLine | Block;

export interface Section {
  header: string | null; // raw inner text of [...]; null for lines before the first header
  name: string;
  dynamic: Dyn | null;
  repeat: number;
  asAbove: boolean;
  /** v56: "> cue" lines under the header */
  notes: string[];
  /** v56: inline header note "[Name — note]" */
  headerNote: string;
  items: Item[];
}

/** All notes of a section for display (inline header note first). */
export function sectionNotes(s: Section): string[] {
  return [s.headerNote, ...s.notes].filter((n) => n.trim().length > 0);
}

export interface ParsedSong {
  sections: Section[];
}

function makeBar(seg: string): Bar {
  const parts = seg.trim().split(/\s+/).filter(Boolean);
  return { raw: parts.join(' '), tokens: parts.map(parseToken) };
}

export function parseBarLine(line: string): BarLine | null {
  if (!line.includes('|')) return null;
  const segs = line.split('|');
  const prefix = segs[0].trim();
  const last = segs[segs.length - 1].trim();
  const middle = segs.slice(1, -1).map((s) => s.trim());
  let repeat = 1;
  let note = '';
  if (last) {
    const rest = last.split(/\s+/);
    // trailing repeat count may be followed/preceded by a note
    const ri = rest.findIndex((t) => parseRepeat(t) !== null);
    if (ri >= 0) {
      repeat = parseRepeat(rest[ri])!;
      note = rest.filter((_, i) => i !== ri).join(' ');
    } else if (rest.every((t) => parseToken(t).kind !== 'text')) {
      middle.push(last); // "| C | G" without closing bar
    } else {
      note = last;
    }
  }
  // Blank segments between two pipes ("| Bm | | A |") are empty bars.
  const bars = middle.map(makeBar);
  if (bars.length === 0 && !prefix && !note && repeat === 1) {
    return { kind: 'bars', prefix: '', bars: [], repeat: 1, note: '' };
  }
  return { kind: 'bars', prefix, bars, repeat, note };
}

function parseHeaderLine(line: string): Section | null {
  const m = HEADER_RE.exec(line);
  if (!m) return null;
  const inner = m[1].trim();
  let trail = m[2].trim();
  let asAbove = false;
  if (AS_ABOVE_RE.test(trail)) {
    asAbove = true;
    trail = trail.replace(AS_ABOVE_RE, ' ').trim();
  }
  let repeat = 1;
  for (const t of trail.split(/\s+/)) {
    const r = parseRepeat(t);
    if (r) repeat = r;
  }
  const { name, dynamic, note } = parseHeaderInner(inner);
  return { header: inner, name, dynamic, repeat, asAbove, notes: [], headerNote: note, items: [] };
}

export function parseStructure(text: string): ParsedSong {
  const sections: Section[] = [];
  let cur: Section | null = null;
  let block: Block | null = null;
  const ensure = (): Section => {
    if (!cur) {
      cur = { header: null, name: '', dynamic: null, repeat: 1, asAbove: false, notes: [], headerNote: '', items: [] };
      sections.push(cur);
    }
    return cur;
  };
  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const h = parseHeaderLine(line);
    if (h) {
      block = null;
      cur = h;
      sections.push(h);
      continue;
    }
    const sec = ensure();
    const nm = NOTE_RE.exec(line);
    if (nm) {
      if (nm[1].trim()) sec.notes.push(nm[1].trim());
      continue;
    }
    if (line === '{') {
      block = { kind: 'block', lines: [], repeat: 1 };
      sec.items.push(block);
      continue;
    }
    const close = /^\}\s*(.*)$/.exec(line);
    if (close) {
      if (block) block.repeat = parseRepeat(close[1]) ?? 1;
      block = null;
      continue;
    }
    const item: BarLine | TextLine = parseBarLine(line) ?? { kind: 'text', text: line };
    if (block) block.lines.push(item);
    else sec.items.push(item);
  }
  return { sections };
}

// ───────────────────────── Serializer ─────────────────────────

function repeatSuffix(n: number): string {
  return n > 1 ? ' ' + n + 'x' : '';
}

export function serializeLine(l: BarLine | TextLine): string {
  if (l.kind === 'text') return l.text;
  const bars = l.bars.length ? '|' + l.bars.map((b) => (b.raw ? ' ' + b.raw + ' ' : ' ')).join('|') + '|' : '|';
  return (l.prefix ? l.prefix + ' ' : '') + bars + repeatSuffix(l.repeat) + (l.note ? ' ' + l.note : '');
}

export interface BeatGroup {
  token: Token | null; // null = spacer for leading holds
  span: number; // beat columns covered
}

/**
 * Group a bar's tokens into beat spans for rendering: every "/" (hold) extends the
 * previous token by one beat; leading holds become an invisible spacer.
 * "| Bm / D C |" → Bm×2, D×1, C×1.
 */
export function groupBarBeats(tokens: Token[]): BeatGroup[] {
  const out: BeatGroup[] = [];
  for (const t of tokens) {
    if (t.kind === 'hold') {
      const prev = out[out.length - 1];
      if (prev) prev.span++;
      else out.push({ token: null, span: 1 });
      continue;
    }
    out.push({ token: t, span: 1 });
  }
  return out;
}

/** True for a bar without chords: blank ("| |") or only rest markers ("| - |"). */
export function isEmptyBar(b: Bar): boolean {
  return b.tokens.every((t) => t.kind === 'rest');
}

export function serializeStructure(song: ParsedSong): string {
  return song.sections
    .map((s) => {
      const out: string[] = [];
      if (s.header !== null) {
        out.push('[' + s.header + ']' + (s.asAbove ? ' (as above)' : '') + repeatSuffix(s.repeat));
      }
      for (const n of s.notes) out.push('> ' + n);
      for (const it of s.items) {
        if (it.kind === 'block') {
          out.push('{');
          for (const l of it.lines) out.push(serializeLine(l));
          out.push('}' + repeatSuffix(it.repeat));
        } else out.push(serializeLine(it));
      }
      return out.join('\n');
    })
    .filter((s) => s.length > 0)
    .join('\n\n');
}

// ───────────────────────── Simplify ─────────────────────────

function lineKey(l: BarLine | TextLine): string {
  if (l.kind === 'text') return 'T:' + l.text;
  return 'L:' + l.prefix + '|' + l.bars.map((b) => (isEmptyBar(b) ? '∅' : b.raw)).join('|') + '|' + l.note;
}

function fullKey(it: Item): string {
  if (it.kind === 'block') return 'B:' + it.lines.map(fullKey).join('\n') + '#' + it.repeat;
  return lineKey(it) + (it.kind === 'bars' ? '#' + it.repeat : '');
}

function itemKey(it: Item): string {
  if (it.kind === 'block') return 'B:' + it.lines.map(fullKey).join('\n');
  return lineKey(it);
}

function contentKey(s: Section): string {
  return s.items.map(fullKey).join('\n');
}

function normName(s: Section): string {
  return s.name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface SimplifyStats {
  lines: number;
  blocks: number;
  sections: number;
  asAbove: number;
}

export interface SimplifyResult {
  text: string;
  changed: boolean;
  stats: SimplifyStats;
  message: string;
}

function mergeConsecutive(items: Item[], stats: SimplifyStats): Item[] {
  const out: Item[] = [];
  for (const it of items) {
    const prev = out[out.length - 1];
    if (prev && it.kind !== 'text' && prev.kind === it.kind && itemKey(prev) === itemKey(it)) {
      (prev as BarLine | Block).repeat += (it as BarLine | Block).repeat;
      if (it.kind === 'bars') stats.lines++;
      else stats.blocks++;
      continue;
    }
    out.push(it.kind === 'block' ? { ...it, lines: [...it.lines] } : { ...it });
  }
  return out;
}

function detectBlocks(items: Item[], stats: SimplifyStats): Item[] {
  const out: Item[] = [];
  let i = 0;
  while (i < items.length) {
    const it = items[i];
    if (it.kind === 'block') {
      // absorb following lines that equal the block content
      const k = it.lines.length;
      const want = it.lines.map(fullKey);
      let j = i + 1;
      const blk = { ...it, lines: [...it.lines] };
      while (k > 0 && j + k <= items.length && items.slice(j, j + k).every((x, n) => x.kind !== 'block' && fullKey(x) === want[n])) {
        blk.repeat++;
        j += k;
        stats.blocks++;
      }
      out.push(blk);
      i = j;
      continue;
    }
    let best: { k: number; reps: number } | null = null;
    for (let k = 2; k <= 4; k++) {
      if (i + 2 * k > items.length) break;
      const win = items.slice(i, i + k);
      if (win.some((x) => x.kind !== 'bars')) continue;
      const keys = win.map(fullKey);
      if (new Set(keys).size === 1) continue;
      let reps = 1;
      while (
        i + (reps + 1) * k <= items.length &&
        items.slice(i + reps * k, i + (reps + 1) * k).every((x, n) => x.kind === 'bars' && fullKey(x) === keys[n])
      ) reps++;
      if (reps >= 2 && (!best || k * reps > best.k * best.reps)) best = { k, reps };
    }
    if (best) {
      out.push({ kind: 'block', lines: items.slice(i, i + best.k) as BarLine[], repeat: best.reps });
      stats.blocks++;
      i += best.k * best.reps;
      continue;
    }
    out.push(it);
    i++;
  }
  return out;
}

function simplifySectionItems(sec: Section, stats: SimplifyStats): Section {
  let items = mergeConsecutive(sec.items, stats);
  items = detectBlocks(items, stats);
  items = mergeConsecutive(items, stats);
  let repeat = sec.repeat;
  if (sec.header !== null && items.length === 1 && items[0].kind === 'block') {
    repeat *= items[0].repeat;
    items = items[0].lines;
  }
  return { ...sec, items, repeat };
}

function mergeSections(sections: Section[], stats: SimplifyStats): Section[] {
  const out: Section[] = [];
  for (const s of sections) {
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.header !== null &&
      s.header !== null &&
      normName(prev) === normName(s) &&
      prev.dynamic === s.dynamic &&
      prev.asAbove === s.asAbove &&
      prev.headerNote === s.headerNote &&
      prev.notes.join('\n') === s.notes.join('\n') &&
      contentKey(prev) === contentKey(s)
    ) {
      prev.repeat += s.repeat;
      stats.sections++;
      continue;
    }
    out.push({ ...s });
  }
  return out;
}

function statusMessage(st: SimplifyStats): string {
  const parts: string[] = [];
  const pl = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's');
  if (st.lines) parts.push('collapsed ' + pl(st.lines, 'repeated line'));
  if (st.blocks) parts.push(pl(st.blocks, 'repeated block'));
  if (st.sections) parts.push('merged ' + pl(st.sections, 'repeated section'));
  if (st.asAbove) parts.push(pl(st.asAbove, 'section') + ' → as above');
  if (!parts.length) return 'Already as simple as possible';
  const msg = parts.join(', ');
  return msg[0].toUpperCase() + msg.slice(1);
}

/** Detect repetitions and collapse them (idempotent). */
export function simplifyStructure(text: string): SimplifyResult {
  const stats: SimplifyStats = { lines: 0, blocks: 0, sections: 0, asAbove: 0 };
  const parsed = parseStructure(text);
  let sections = parsed.sections.map((s) => simplifySectionItems(s, stats));
  sections = mergeSections(sections, stats);
  sections = sections.map((s, j) => {
    if (s.header === null || s.asAbove || s.items.length === 0) return s;
    const key = contentKey(s);
    const earlier = sections.slice(0, j).some(
      (e) => e.header !== null && !e.asAbove && normName(e) === normName(s) && contentKey(e) === key
    );
    if (!earlier) return s;
    stats.asAbove++;
    return { ...s, asAbove: true, items: [] };
  });
  sections = mergeSections(sections, stats);
  const total = stats.lines + stats.blocks + stats.sections + stats.asAbove;
  if (total === 0) return { text, changed: false, stats, message: statusMessage(stats) };
  const out = serializeStructure({ sections });
  return { text: out, changed: out !== text, stats, message: statusMessage(stats) };
}

// ───────────────────────── Editor helpers ─────────────────────────

export interface EditResult {
  text: string;
  caret: number;
}

function lineBounds(text: string, pos: number): { start: number; end: number; line: string } {
  const start = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  const nl = text.indexOf('\n', pos);
  const end = nl === -1 ? text.length : nl;
  return { start: pos === 0 ? 0 : start, end, line: text.slice(pos === 0 ? 0 : start, end) };
}

/** Insert a section header (on its own line, blank line before) followed by an empty bar line. */
export function insertSection(text: string, caret: number, name: string): EditResult {
  const { start, end, line } = lineBounds(text, caret);
  const before = line.trim() ? text.slice(0, end) : text.slice(0, start);
  const after = line.trim() ? text.slice(end) : text.slice(end);
  let lead = before.replace(/\n+$/, '');
  if (lead.length) lead += '\n\n';
  const ins = '[' + name + ']\n| ';
  const tail = after.replace(/^\n+/, '');
  const result = lead + ins + (tail ? '\n\n' + tail : '');
  return { text: result, caret: lead.length + ins.length };
}

/**
 * Insert a chord at the caret.
 * mode 'auto' (chord chips):
 *  - empty line → "| C |"; on a [Section] line or a line with a repeat/note → new bar line below
 *  - end of a bar line / caret right after "|" → new bar ("| C |" + " G |")
 *  - caret inside an empty bar ("| | ") → fills that bar
 *  - caret right after a chord inside a bar → same bar, space-separated ("| C G |")
 * mode 'bar' (Shift+click, Empty bar button): always a new bar after the current one.
 */
export function insertChord(text: string, caret: number, chord: string, mode: 'auto' | 'bar' = 'auto'): EditResult {
  const { start, end, line } = lineBounds(text, caret);
  const col = caret - start;
  const trimmed = line.trimEnd();
  const newLine = (): EditResult => {
    const ins = '\n| ' + chord + ' |';
    return { text: text.slice(0, end) + ins + text.slice(end), caret: end + ins.length };
  };
  const withLine = (nl: string, c: number): EditResult => ({ text: text.slice(0, start) + nl + text.slice(end), caret: start + c });
  if (!line.trim()) return withLine('| ' + chord + ' |', ('| ' + chord + ' |').length);
  if (HEADER_RE.test(line) || !line.includes('|')) return newLine();
  const pl = parseBarLine(line);
  const hasTrail = !!pl && (pl.repeat > 1 || !!pl.note);
  if (col >= trimmed.length) {
    if (hasTrail) return newLine();
    const ins = trimmed.endsWith('|') ? ' ' + chord + ' |' : mode === 'bar' ? ' | ' + chord + ' |' : ' ' + chord + ' |';
    return withLine(trimmed + ins, trimmed.length + ins.length);
  }
  let l = col;
  while (l > 0 && line[l - 1] === ' ') l--;
  let r = col;
  while (r < line.length && line[r] === ' ') r++;
  const leftCh = line[l - 1] ?? '';
  const rightCh = line[r] ?? '';
  if (leftCh === '|' && rightCh === '|') {
    // inside an empty bar → fill it
    const nl = line.slice(0, l) + ' ' + chord + ' ' + line.slice(r);
    return withLine(nl, l + 1 + chord.length);
  }
  if (leftCh === '|' || mode === 'bar') {
    let p = l;
    if (leftCh !== '|') {
      const np = line.indexOf('|', col);
      if (np === -1) {
        if (hasTrail) return newLine();
        const ins = ' | ' + chord + ' |';
        return withLine(trimmed + ins, trimmed.length + ins.length);
      }
      p = np + 1;
    }
    const ins = ' ' + chord + ' |';
    return withLine(line.slice(0, p) + ins + line.slice(p), p + ins.length);
  }
  // same bar, next to the chord on the left
  const post = line[col] && line[col] !== ' ' ? ' ' : '';
  const pre = line[col - 1] && line[col - 1] !== ' ' ? ' ' : '';
  const ins = pre + chord + post;
  return { text: text.slice(0, caret) + ins + text.slice(caret), caret: caret + pre.length + chord.length };
}

/**
 * Add a "> " note line under the section header at / above the caret (after existing notes).
 * Without a header: a "> " line below the caret line.
 */
export function insertSectionNote(text: string, caret: number): EditResult {
  const lines = text.split('\n');
  let pos = 0;
  let caretLine = lines.length - 1;
  for (let i = 0; i < lines.length; i++) {
    if (caret <= pos + lines[i].length) {
      caretLine = i;
      break;
    }
    pos += lines[i].length + 1;
  }
  let at = caretLine;
  for (let i = caretLine; i >= 0; i--) {
    if (HEADER_RE.test(lines[i])) {
      at = i;
      while (at + 1 < lines.length && NOTE_RE.test(lines[at + 1])) at++;
      break;
    }
  }
  lines.splice(at + 1, 0, '> ');
  const c = lines.slice(0, at + 2).join('\n').length;
  return { text: lines.join('\n'), caret: c };
}

/** Insert an empty bar ("| - |") after the current bar (or as a new bar line). */
export function insertEmptyBar(text: string, caret: number): EditResult {
  return insertChord(text, caret, '-', 'bar');
}

/** Toggle a section dynamic on the header at or above the caret. */
export function setSectionDynamic(text: string, caret: number, dyn: Dyn): EditResult | null {
  const lines = text.split('\n');
  let pos = 0;
  let caretLine = 0;
  for (let i = 0; i < lines.length; i++) {
    if (caret <= pos + lines[i].length) {
      caretLine = i;
      break;
    }
    pos += lines[i].length + 1;
    caretLine = i;
  }
  for (let i = caretLine; i >= 0; i--) {
    const m = HEADER_RE.exec(lines[i]);
    if (!m) continue;
    const { name, dynamic, note } = parseHeaderInner(m[1]);
    const inner = (dynamic === dyn ? name : name + ' · ' + dyn) + (note ? ' — ' + note : '');
    const indent = lines[i].match(/^\s*/)![0];
    const newLine = indent + '[' + inner + ']' + (m[2] ? ' ' + m[2] : '');
    const delta = newLine.length - lines[i].length;
    lines[i] = newLine;
    return { text: lines.join('\n'), caret: caret + (i <= caretLine ? delta : 0) };
  }
  return null;
}

/** Toggle a chord mark on the token at (or just before) the caret. Inserts the bare symbol otherwise. */
export function toggleChordMark(text: string, caret: number, dyn: Dyn): EditResult {
  const suffix = CHORD_MARK_SUFFIX[dyn];
  const isTok = (ch: string | undefined) => ch !== undefined && ch !== ' ' && ch !== '|' && ch !== '\n' && ch !== '\t';
  let s = caret;
  let e = caret;
  if (!isTok(text[s]) && isTok(text[s - 1])) {
    s = caret - 1;
    e = caret - 1;
  }
  if (isTok(text[s])) {
    while (isTok(text[s - 1])) s--;
    while (isTok(text[e])) e++;
    const tok = text.slice(s, e);
    const t = parseToken(tok);
    if (t.kind === 'chord' && dyn === 'band') {
      const b = splitBand(tok);
      const next = b ? b.inner + b.after : '(' + tok + ')';
      return { text: text.slice(0, s) + next + text.slice(e), caret: s + next.length };
    }
    if (t.kind === 'chord') {
      const { core, marks } = splitMarks(tok);
      const want: ChordMark[] = dyn === 'hard' ? ['hard', 'accent'] : [dyn];
      const has = marks.some((m) => want.includes(m));
      const kept = splitMarksRaw(tok).filter((m) => !(m.mark && want.includes(m.mark)));
      const next = core + kept.map((m) => m.raw).join('') + (has ? '' : suffix);
      return { text: text.slice(0, s) + next + text.slice(e), caret: s + next.length };
    }
  }
  if (dyn === 'band') return { text, caret }; // nothing to wrap
  const ins = (isTok(text[caret - 1]) ? ' ' : '') + (dyn === 'stop' ? '✕' : suffix) + (isTok(text[caret]) ? ' ' : '');
  return { text: text.slice(0, caret) + ins + text.slice(caret), caret: caret + ins.length };
}

function splitMarksRaw(token: string): { raw: string; mark: ChordMark | null }[] {
  let core = token;
  const out: { raw: string; mark: ChordMark | null }[] = [];
  let changed = true;
  while (changed && core.length > 0) {
    changed = false;
    for (const [suf, mark] of MARK_SUFFIXES) {
      if (core.length > suf.length && core.endsWith(suf)) {
        core = core.slice(0, -suf.length);
        out.unshift({ raw: suf, mark });
        changed = true;
        break;
      }
    }
  }
  return out;
}

/** Set / toggle a repeat count on the caret line (section header, bar line or block end). */
export function setLineRepeat(text: string, caret: number, n: number): EditResult | null {
  const { start, end, line } = lineBounds(text, caret);
  const strip = (s: string) =>
    s.replace(/\s+\(?\s*(?:\d+\s*[x×]|[x×]\s*\d+)\s*\)?\s*$/i, '').replace(/\s+$/, '');
  let current = 1;
  const hm = HEADER_RE.exec(line);
  if (hm) {
    for (const t of hm[2].split(/\s+/)) current = parseRepeat(t) ?? current;
  } else if (/^\s*\}/.test(line)) {
    current = parseRepeat(line.trim().slice(1)) ?? 1;
  } else if (line.includes('|')) {
    current = parseBarLine(line)?.repeat ?? 1;
  } else return null;
  const base = strip(line);
  const next = current === n ? base : base + ' ' + n + 'x';
  return { text: text.slice(0, start) + next + text.slice(end), caret: start + next.length };
}

/** Which dynamics symbols a parsed song uses (for the print legend). */
export function usedDynamics(song: ParsedSong): Set<Dyn> {
  const used = new Set<Dyn>();
  const fromMarks = (marks: ChordMark[]) => {
    for (const m of marks) used.add(m === 'accent' ? 'hard' : m);
  };
  const scanLine = (l: BarLine | TextLine) => {
    if (l.kind !== 'bars') return;
    for (const b of l.bars)
      for (const t of b.tokens) {
        if (t.kind === 'chord' || t.kind === 'mark') fromMarks(t.marks);
        if (t.kind === 'stop') used.add('stop');
      }
  };
  for (const s of song.sections) {
    if (s.dynamic) used.add(s.dynamic);
    for (const it of s.items) {
      if (it.kind === 'block') it.lines.forEach(scanLine);
      else scanLine(it);
    }
  }
  return used;
}

/** Pair items into A4 landscape sheets with 2 A5 slots: [s0, s1], [s2, s3], … (odd count: right slot null). */
export function pairTwoUp<T>(items: readonly T[]): [T, T | null][] {
  const out: [T, T | null][] = [];
  for (let i = 0; i < items.length; i += 2) out.push([items[i], i + 1 < items.length ? items[i + 1] : null]);
  return out;
}

/** "4 songs · 2 A4 pages" helper. */
export function twoUpPageCount(n: number): number {
  return Math.ceil(Math.max(0, n) / 2);
}

/** Move one id up (-1) or down (+1) in a list (no-op at the ends). */
export function moveInList<T>(list: readonly T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (index < 0 || index >= list.length || j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[index], out[j]] = [out[j], out[index]];
  return out;
}

export function maxBarsInSection(s: Section): number {
  let n = 0;
  for (const it of s.items) {
    const lines = it.kind === 'block' ? it.lines : [it];
    for (const l of lines) if (l.kind === 'bars') n = Math.max(n, l.bars.length);
  }
  return n;
}
