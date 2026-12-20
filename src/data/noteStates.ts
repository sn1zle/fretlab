// Notes field states (v46): Normal / Highlight / Hide per scale degree number 1–7, so a state survives Key and
// Degree changes ("3" stays highlighted whether the mode has a 3 or a b3). UI state only, no theory data.

export type NoteState = 'hl' | 'hide' | 'normal';
/** Keys '1'…'7'; missing = normal, except degree 1: missing = highlight (white root, v42). */
export type NoteStates = Partial<Record<string, NoteState>>;

export const isNoteState = (x: unknown): x is NoteState => x === 'hl' || x === 'hide' || x === 'normal';

export function isNoteStates(v: unknown): v is NoteStates {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v as object).every(isNoteState);
}

/** Degree number 1–7 from an interval label ('1', 'b3', '#4', 'b7'; '9' → 2, '11' → 4, '13' → 6). */
export function degreeNumber(label: string): number | null {
  const m = /(\d+)/.exec(label);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 ? ((n - 1) % 7) + 1 : null;
}

export type NoteSlot = { semi: number; label: string; deg: number };

/** The current notes (semitones above the focus root → label), sorted, each with its degree number. */
export function noteSlots(semitones: Record<number, string>): NoteSlot[] {
  return Object.keys(semitones)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((semi) => {
      const deg = degreeNumber(semitones[semi]);
      return deg === null ? [] : [{ semi, label: semitones[semi], deg }];
    });
}

export const noteStateOf = (states: NoteStates, deg: number): NoteState => states[deg] ?? (deg === 1 ? 'hl' : 'normal');

/** Normal = no entry, except degree 1 (default highlight) which needs an explicit 'normal'. */
function setNormal(next: NoteStates, deg: number) {
  if (deg === 1) next[deg] = 'normal';
  else delete next[deg];
}

/** Normal → Highlight → Hide → Normal. */
export function cycleNoteState(states: NoteStates, deg: number): NoteStates {
  const next = { ...states };
  const cur = noteStateOf(states, deg);
  if (cur === 'normal') next[deg] = 'hl';
  else if (cur === 'hl') next[deg] = 'hide';
  else setNormal(next, deg);
  return next;
}

/** A filter (set of semitone offsets of the current degree, e.g. its pentatonic) is on when exactly the notes outside it are hidden. */
export function filterMatches(states: NoteStates, slots: NoteSlot[], set: number[]): boolean {
  return slots.every(({ semi, deg }) => (noteStateOf(states, deg) === 'hide') === !set.includes(semi));
}

/** Hide the degree numbers whose note is outside the set (others un-hidden); same filter again = all back to normal. */
export function applyNoteFilter(states: NoteStates, slots: NoteSlot[], set: number[]): NoteStates {
  const next = { ...states };
  if (filterMatches(states, slots, set)) {
    for (const { deg } of slots) setNormal(next, deg);
  } else {
    for (const { semi, deg } of slots) {
      if (!set.includes(semi)) next[deg] = 'hide';
      else if (noteStateOf(states, deg) === 'hide') setNormal(next, deg);
    }
  }
  return next;
}

/** Old (v41–v45) keys were semitones above the focus root; 6 → 4 (the Lydian #4, not b5). */
export const SEMITONE_TO_DEGREE = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7] as const;
const PRIORITY: Record<NoteState, number> = { hl: 3, hide: 2, normal: 1 };

/** One-time conversion of a semitone-keyed map; when two old keys land on one degree, highlight > hide > normal. */
export function migrateSemitoneStates(old: unknown): NoteStates {
  const out: NoteStates = {};
  if (!old || typeof old !== 'object' || Array.isArray(old)) return out;
  for (const [k, st] of Object.entries(old as Record<string, unknown>)) {
    const semi = Number(k);
    if (!Number.isInteger(semi) || semi < 0 || semi > 11 || !isNoteState(st)) continue;
    const deg = SEMITONE_TO_DEGREE[semi];
    const cur = out[deg];
    if (!cur || PRIORITY[st] > PRIORITY[cur]) out[deg] = st;
  }
  return out;
}
