import type { ReactNode } from 'react';
import {
  DYN_ORDER,
  diatonicChords,
  groupBarBeats,
  isEmptyBar,
  maxBarsInSection,
  sectionNotes,
  usedDynamics,
  type BarLine,
  type ChordMark,
  type Dyn,
  type ParsedSong,
  type Section,
  type TextLine,
  type Token,
} from '../data/songbook';

export type ChartDensity = 'compact' | 'ultra';

function chordDyn(marks: ChordMark[]): 'ring' | 'soft' | 'hard' | null {
  if (marks.includes('hard') || marks.includes('accent')) return 'hard';
  if (marks.includes('ring')) return 'ring';
  if (marks.includes('soft')) return 'soft';
  return null;
}

const LEGEND: Record<Dyn, ReactNode> = {
  ring: <span className="sb-chord sb-dyn-ring">Ring</span>,
  soft: <span className="sb-chord sb-dyn-soft">Soft</span>,
  hard: <span className="sb-chord sb-dyn-hard">Hard</span>,
  stop: <span className="sb-legend-stop">✕ Stop</span>,
  band: <span className="sb-chord sb-band">Band only</span>,
};

function renderToken(t: Token, i: number): ReactNode {
  switch (t.kind) {
    case 'chord': {
      // v51: colour + typography instead of symbols. Own mark wins; otherwise the
      // chord inherits the section dynamic via CSS (.sb-sec--X .sb-chord--plain).
      const dyn = chordDyn(t.marks);
      const stop = t.marks.includes('stop');
      // Band only wins over every other dynamic (I sit out).
      const cls = t.marks.includes('band') ? 'sb-band' : dyn ? 'sb-dyn-' + dyn : 'sb-chord--plain';
      return (
        <span key={i} className={'sb-chord ' + cls}>
          {t.chord}
          {stop && <span className="sb-mk-stop">✕</span>}
        </span>
      );
    }
    case 'stop':
      return (
        <span key={i} className="sb-stop">
          {/^n\.?c\.?$/i.test(t.raw) ? 'N.C.' : '✕'}
        </span>
      );
    case 'mark': {
      // a bare marker without a chord: only a stop is drawn
      return t.marks.includes('stop') ? (
        <span key={i} className="sb-stop">
          ✕
        </span>
      ) : null;
    }
    case 'hold':
      return null; // holds are rendered as beat spans (groupBarBeats), never as "/"
    case 'rest':
      return (
        <span key={i} className="sb-rest" title="rest">
          –
        </span>
      );
    case 'symbol':
      return (
        <span key={i} className="sb-sym">
          {t.raw}
        </span>
      );
    default:
      return (
        <span key={i} className="sb-txt">
          {t.raw}
        </span>
      );
  }
}

function Line({ line, inBlock }: { line: BarLine | TextLine; inBlock?: boolean }) {
  if (line.kind === 'text') return <p className="sb-note">{line.text}</p>;
  const note = [line.prefix, inBlock && line.repeat > 1 ? line.repeat + 'x' : '', line.note].filter(Boolean).join(' ');
  return (
    <>
      {line.bars.length > 0 && (
        <div className="sb-line">
          {line.bars.map((b, i) => {
            const last = i === line.bars.length - 1 ? ' sb-bar--last' : '';
            if (isEmptyBar(b)) {
              return (
                <div key={i} className={'sb-bar sb-bar--empty' + last} title="empty bar">
                  <span className="sb-empty-mark">–</span>
                </div>
              );
            }
            const n = b.tokens.length;
            const multi = n > 1 ? ' sb-bar--multi sb-bar--n' + Math.min(n, 4) : '';
            return (
              <div
                key={i}
                className={'sb-bar' + multi + last}
                style={n > 1 ? { ['--sb-n' as string]: String(n) } : undefined}
              >
                {groupBarBeats(b.tokens).map((g, j) => (
                  <span key={j} className="sb-beat" style={n > 1 ? { gridColumn: 'span ' + g.span } : undefined}>
                    {g.token ? renderToken(g.token, j) : null}
                  </span>
                ))}
              </div>
            );
          })}
          <div className="sb-line-rep" style={{ gridColumn: '-2 / -1' }}>
            {line.repeat > 1 && !inBlock ? line.repeat + 'x' : ''}
          </div>
        </div>
      )}
      {note && <p className="sb-note">{note}</p>}
    </>
  );
}

function SectionView({ s }: { s: Section }) {
  const bars = Math.max(1, maxBarsInSection(s));
  const notes = sectionNotes(s);
  return (
    <section
      className={'sb-sec sb-sec--' + (s.dynamic ?? 'none')}
      style={{ ['--sb-bars' as string]: String(bars) }}
    >
      {(s.header !== null || s.repeat > 1 || notes.length > 0) && (
        <div className="sb-sec-head">
          {s.header !== null && <span className="sb-sec-name">{s.name || '—'}</span>}
          {s.dynamic && (
            <span className={'sb-pill sb-pill--' + s.dynamic}>{s.dynamic === 'band' ? 'band only' : s.dynamic}</span>
          )}
          {s.asAbove && <span className="sb-above">as above</span>}
          {s.repeat > 1 && <span className="sb-rep">{s.repeat}x</span>}
          {notes.length > 0 && <span className="sb-sec-note">{notes.join(' · ')}</span>}
        </div>
      )}
      {s.items.map((it, i) =>
        it.kind === 'block' ? (
          <div key={i} className="sb-block">
            {it.lines.map((l, j) => (
              <Line key={j} line={l} inBlock />
            ))}
            {it.repeat > 1 && <div className="sb-block-mark">{it.repeat}x</div>}
          </div>
        ) : (
          <Line key={i} line={it} />
        )
      )}
    </section>
  );
}

export function ChartView({
  title,
  songKey,
  bpm,
  parsed,
  variant,
  density = 'compact',
}: {
  title: string;
  songKey: string;
  bpm: number | null;
  parsed: ParsedSong;
  variant: 'screen' | 'paper';
  density?: ChartDensity;
}) {
  const used = usedDynamics(parsed);
  const keyChords = songKey ? diatonicChords(songKey) : [];
  const hasContent = parsed.sections.some((s) => s.header !== null || s.items.length > 0);
  return (
    <div className={'sb-chart sb-chart--' + variant + ' sb-density-' + density}>
      <div className="sb-head">
        <h2 className="sb-title">{title.trim() || 'Untitled song'}</h2>
        {(songKey || bpm) && (
          <div className="sb-meta">
            {songKey && <span>{songKey}</span>}
            {bpm ? <span>{bpm} BPM</span> : null}
          </div>
        )}
      </div>
      {keyChords.length === 7 && (
        <div className="sb-keychords" aria-label={'Chords in ' + songKey}>
          {keyChords.map((ch) => (
            <span key={ch.roman} className="sb-kc">
              <span className="sb-kc-deg">{ch.roman}</span>
              <span className="sb-kc-name">{ch.name}</span>
            </span>
          ))}
        </div>
      )}
      {hasContent ? (
        parsed.sections.map((s, i) => <SectionView key={i} s={s} />)
      ) : (
        <p className="sb-empty">Start typing the structure, e.g. [Strophe] and | Bm | D | A | E |</p>
      )}
      {used.size > 0 && (
        <div className="sb-legend">
          {DYN_ORDER.filter((d) => used.has(d)).map((d, k) => (
            <span key={d}>
              {k > 0 && <span className="sb-legend-sep"> · </span>}
              {LEGEND[d]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
