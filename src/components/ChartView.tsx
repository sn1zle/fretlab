import type { ReactNode } from 'react';
import {
  DYN_SYMBOL,
  DYN_ORDER,
  groupBarBeats,
  isEmptyBar,
  maxBarsInSection,
  usedDynamics,
  type BarLine,
  type ParsedSong,
  type Section,
  type TextLine,
  type Token,
} from '../data/songbook';

export type ChartDensity = 'compact' | 'ultra';

function renderToken(t: Token, i: number): ReactNode {
  switch (t.kind) {
    case 'chord': {
      const hard = t.marks.includes('hard');
      const accent = t.marks.includes('accent');
      const soft = t.marks.includes('soft');
      const cls = 'sb-chord' + (hard || accent ? ' sb-chord--hard' : '') + (soft ? ' sb-chord--soft' : '');
      return (
        <span key={i} className={cls}>
          {t.chord}
          {t.marks.map((m, j) => {
            const sym = m === 'accent' ? '!' : m === 'hard' ? '!!' : DYN_SYMBOL[m];
            return (
              <span key={j} className={'sb-mk' + (m === 'soft' ? ' sb-mk--soft' : '')}>
                {sym}
              </span>
            );
          })}
        </span>
      );
    }
    case 'stop':
      return (
        <span key={i} className="sb-stop">
          {/^n\.?c\.?$/i.test(t.raw) ? 'N.C.' : '✕'}
        </span>
      );
    case 'mark':
      return (
        <span key={i} className="sb-stop">
          {t.marks.map((m) => (m === 'accent' ? '!' : DYN_SYMBOL[m])).join('')}
        </span>
      );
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

const DYN_WORD: Record<string, string> = { ring: 'ring', soft: 'soft', build: 'build', hard: 'hard', stop: 'stop' };

function SectionView({ s }: { s: Section }) {
  const bars = Math.max(1, maxBarsInSection(s));
  return (
    <section
      className={'sb-sec sb-sec--' + (s.dynamic ?? 'none')}
      style={{ ['--sb-bars' as string]: String(bars) }}
    >
      {(s.header !== null || s.repeat > 1) && (
        <div className="sb-sec-head">
          {s.header !== null && <span className="sb-sec-name">{s.name || '—'}</span>}
          {s.dynamic && (
            <span className={'sb-pill' + (s.dynamic === 'hard' ? ' sb-pill--hard' : '')}>
              <b>{DYN_SYMBOL[s.dynamic]}</b>
              {DYN_WORD[s.dynamic]}
            </span>
          )}
          {s.asAbove && <span className="sb-above">as above</span>}
          {s.repeat > 1 && <span className="sb-rep">{s.repeat}x</span>}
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
      {hasContent ? (
        parsed.sections.map((s, i) => <SectionView key={i} s={s} />)
      ) : (
        <p className="sb-empty">Start typing the structure, e.g. [Strophe] and | Bm | D | A | E |</p>
      )}
      {used.size > 0 && (
        <div className="sb-legend">
          {DYN_ORDER.filter((d) => used.has(d))
            .map((d) => DYN_SYMBOL[d] + ' ' + DYN_WORD[d])
            .join(' · ')}
        </div>
      )}
    </div>
  );
}
