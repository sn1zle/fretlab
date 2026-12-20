// Notes-field highlight colours (v42). UI styling only — no music theory here.

/** Fill / outline / label colour of a highlighted note dot. */
export type HighlightStyle = { fill: string; stroke: string; text: string };

/** Highlight with Color off (and the root's colour with Color on): the old Root dot. */
export const HIGHLIGHT_WHITE: HighlightStyle = { fill: '#e4e4e7', stroke: '#ffffff', text: '#090a0f' };
/**
 * Color on: highlight colours by slot in the current note list (2nd … 7th note); slot 0 (root) stays HIGHLIGHT_WHITE.
 * Tailwind 400s, deliberately not the mode palette (MODE_COLOUR_FILL).
 */
export const HIGHLIGHT_PALETTE: HighlightStyle[] = [
  HIGHLIGHT_WHITE,
  { fill: '#f87171', stroke: '#fca5a5', text: '#0b0d12' }, // red
  { fill: '#fbbf24', stroke: '#fcd34d', text: '#0b0d12' }, // amber
  { fill: '#4ade80', stroke: '#86efac', text: '#0b0d12' }, // green
  { fill: '#38bdf8', stroke: '#7dd3fc', text: '#0b0d12' }, // sky
  { fill: '#a78bfa', stroke: '#c4b5fd', text: '#0b0d12' }, // violet
  { fill: '#e879f9', stroke: '#f0abfc', text: '#0b0d12' }, // fuchsia
];
