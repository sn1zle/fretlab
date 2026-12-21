import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Minus,
  Plus,
  Printer,
  Search,
  Trash,
  Undo2,
  WandSparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChartView, type ChartDensity } from '../components/ChartView';
import {
  createSong,
  moveInList,
  pairTwoUp,
  twoUpPageCount,
  diatonicChords,
  DYN_LABEL,
  DYN_ORDER,
  insertChord,
  insertEmptyBar,
  insertSectionNote,
  insertSection,
  isSongKey,
  loadSongs,
  getMajorKeys,
  getMinorKeys,
  getKeyEnharmonicSide,
  respellToTwin,
  type EnharmonicPref,
  newSongId,
  parseStructure,
  saveSongs,
  setLineRepeat,
  setSectionDynamic,
  simplifyStructure,
  SONGBOOK_SELECTED_KEY,
  toggleChordMark,
  transposeSong,
  transposeSongToKey,
  type Dyn,
  type EditResult,
  type Song,
} from '../data/songbook';
import './songbook.css';

const DYN_WORD: Record<Dyn, string> = { ring: 'Ring', soft: 'Soft', hard: 'Hard', stop: '✕ Stop', band: 'Band' };
/** Toolbar buttons preview the chart language (v51). */
const DYN_BTN: Record<Dyn, string> = {
  ring: '!text-[#38bdf8]',
  soft: 'italic !text-[#94a3b8]',
  hard: '!font-extrabold !text-[#f87171]',
  stop: '!text-zinc-400',
  band: '!text-zinc-400 !font-normal !border-dashed',
};

const SECTION_TEMPLATES = ['Intro', 'Strophe', 'Pre-Chorus', 'Refrain', 'Bridge', 'Solo', 'Outro'];
const ENHARMONIC_KEY = 'songsponge:songbook:enharmonic';
const DENSITY_KEY = 'songsponge:songbook:density';
const MM = 96 / 25.4;
const PAPER_W = 148 * MM;
const PAGE_CONTENT_H = (210 - 14) * MM;
/** A4 landscape 2-up: each half is an A5 slot (148.5 × 209.5 mm) with 7 × 8 mm padding. */
const A4_SLOT_W = (148.5 - 16) * MM;
const A4_SLOT_H = (209.5 - 14) * MM;
const CUTLINE_KEY = 'songsponge:songbook:cutline';

/** Off-screen measurement of a song in an A4 half; reports the shrink factor needed to fit one slot. */
function FitMeasure({ song, density, onFit }: { song: Song; density: ChartDensity; onFit: (id: string, scale: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const parsed = useMemo(() => parseStructure(song.structure), [song.structure]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => onFit(song.id, Math.min(1, A4_SLOT_H / Math.max(1, el.offsetHeight)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [song.id, onFit]);
  return (
    <div ref={ref} style={{ width: A4_SLOT_W }}>
      <ChartView title={song.title} songKey={song.key} bpm={song.bpm} parsed={parsed} variant="paper" density={density} />
    </div>
  );
}

function Btn({
  children,
  onClick,
  title,
  active,
  disabled,
  className = '',
}: {
  children: ReactNode;
  onClick: () => void;
  title?: string;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={
        'inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-xs font-medium transition whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none ' +
        (active
          ? 'bg-zinc-200 text-zinc-900 border-zinc-200'
          : 'bg-[#0c0e12] text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-zinc-100') +
        ' ' +
        className
      }
    >
      {children}
    </button>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-md border border-zinc-800 bg-[#0c0e12] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={
            'h-6 px-2.5 rounded text-xs font-medium transition ' +
            (value === o.value ? 'bg-zinc-700/70 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200')
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Sep() {
  return <span className="hidden sm:block w-px h-5 bg-zinc-800 mx-0.5" aria-hidden />;
}

function PaperPreview({ song, density, maxWidth }: { song: Song; density: ChartDensity; maxWidth: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [chartH, setChartH] = useState(PAGE_CONTENT_H);
  const parsed = useMemo(() => parseStructure(song.structure), [song.structure]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setChartH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil((chartH - 1) / PAGE_CONTENT_H));
  const paperH = Math.max(210 * MM, chartH + 14 * MM, pages * 210 * MM - (pages - 1) * 14 * MM);
  const scale = Math.min(1, maxWidth / PAPER_W);
  return (
    <div className="flex flex-col items-center gap-2">
      <div style={{ width: PAPER_W * scale, height: paperH * scale }}>
        <div className="sb-paper" style={{ transform: 'scale(' + scale + ')', transformOrigin: 'top left', minHeight: paperH }}>
          <div ref={ref}>
            <ChartView title={song.title} songKey={song.key} bpm={song.bpm} parsed={parsed} variant="paper" density={density} />
          </div>
          {Array.from({ length: pages - 1 }, (_, k) => (
            <div key={k} className="sb-paper-break" style={{ top: 7 * MM + (k + 1) * PAGE_CONTENT_H }} />
          ))}
        </div>
      </div>
      <p className={'text-xs ' + (pages > 1 ? 'text-amber-300/80' : 'text-zinc-500')}>
        {song.title.trim() || 'Untitled song'} · {pages === 1 ? 'fits on 1 A5 page' : pages + ' A5 pages' + (density === 'compact' ? ' · try Ultra-compact' : '')}
      </p>
    </div>
  );
}

export function SongbookPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [selectedId, setSelectedId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SONGBOOK_SELECTED_KEY);
      if (saved) return saved;
    } catch {
      /* ignore */
    }
    return '';
  });
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'chart'>('edit');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ songId: string; text: string } | null>(null);
  const [undo, setUndo] = useState<{ songId: string; before: string; after: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printScope, setPrintScope] = useState<'current' | 'all'>('current');
  const [printMode, setPrintMode] = useState<'a5' | 'a4'>('a5');
  const [setOpen, setSetOpen] = useState(false);
  const [setOrder, setSetOrder] = useState<string[]>([]);
  const [setOff, setSetOff] = useState<Record<string, boolean>>({});
  const [fits, setFits] = useState<Record<string, number>>({});
  const [cutLine, setCutLine] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CUTLINE_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [density, setDensity] = useState<ChartDensity>(() => {
    try {
      return localStorage.getItem(DENSITY_KEY) === 'ultra' ? 'ultra' : 'compact';
    } catch {
      return 'compact';
    }
  });
  const [enharmonic, setEnharmonic] = useState<EnharmonicPref>(() => {
    try {
      return localStorage.getItem(ENHARMONIC_KEY) === 'sharp' ? 'sharp' : 'flat';
    } catch {
      return 'flat';
    }
  });
  const [modalW, setModalW] = useState(600);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const modalBodyRef = useRef<HTMLDivElement>(null);

  const song = songs.find((s) => s.id === selectedId) ?? songs[0] ?? null;

  useEffect(() => saveSongs(songs), [songs]);
  useEffect(() => {
    try {
      if (song) localStorage.setItem(SONGBOOK_SELECTED_KEY, song.id);
    } catch {
      /* ignore */
    }
  }, [song]);
  useEffect(() => {
    try {
      localStorage.setItem(DENSITY_KEY, density);
    } catch {
      /* ignore */
    }
  }, [density]);

  // A song in an enharmonic key (Db/C#, Gb/F#, Ebm/D#m, Abm/G#m, Bbm/A#m) shows its own side.
  const pref: EnharmonicPref = (song && getKeyEnharmonicSide(song.key)) || enharmonic;
  const majorKeys = getMajorKeys(pref);
  const minorKeys = getMinorKeys(pref);
  const choosePref = (next: EnharmonicPref) => {
    setEnharmonic(next);
    try {
      localStorage.setItem(ENHARMONIC_KEY, next);
    } catch {
      /* ignore */
    }
    if (song && getKeyEnharmonicSide(song.key) && getKeyEnharmonicSide(song.key) !== next) {
      const r = respellToTwin(song);
      updateSong(song.id, r);
      setStatus('Respelled in ' + r.key);
    }
  };

  const confirmDelete = !!song && confirmDeleteId === song.id;
  const setConfirmDelete = (on: boolean) => setConfirmDeleteId(on && song ? song.id : null);
  const status = song && statusMsg?.songId === song.id ? statusMsg.text : '';
  const setStatus = (text: string) => setStatusMsg(text && song ? { songId: song.id, text } : null);

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const el = modalBodyRef.current;
    let ro: ResizeObserver | null = null;
    if (el) {
      const m = () => setModalW(el.clientWidth - 32);
      m();
      ro = new ResizeObserver(m);
      ro.observe(el);
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      ro?.disconnect();
    };
  }, [previewOpen]);

  const parsed = useMemo(() => parseStructure(song?.structure ?? ''), [song?.structure]);
  const chords = useMemo(() => (song ? diatonicChords(song.key) : []), [song]);

  const updateSong = useCallback((id: string, patch: Partial<Song>) => {
    setSongs((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s)));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? songs.filter((s) => s.title.toLowerCase().includes(q) || s.key.toLowerCase() === q) : songs;
  }, [songs, query]);

  const caret = () => taRef.current?.selectionStart ?? song?.structure.length ?? 0;

  const applyEdit = (res: EditResult | null, fallbackStatus?: string) => {
    if (!song) return;
    if (!res) {
      if (fallbackStatus) setStatus(fallbackStatus);
      return;
    }
    updateSong(song.id, { structure: res.text });
    setStatus('');
    requestAnimationFrame(() => {
      const ta = taRef.current;
      if (!ta || ta.offsetParent === null) return;
      ta.focus();
      ta.setSelectionRange(res.caret, res.caret);
    });
  };

  const newSong = () => {
    const s = createSong();
    setSongs((prev) => [s, ...prev]);
    setSelectedId(s.id);
    setQuery('');
    setListOpen(false);
    setMobileTab('edit');
    requestAnimationFrame(() => titleRef.current?.select());
  };

  const duplicate = () => {
    if (!song) return;
    const now = Date.now();
    const copy: Song = { ...song, id: newSongId(), title: song.title + ' (copy)', createdAt: now, updatedAt: now };
    setSongs((prev) => {
      const i = prev.findIndex((s) => s.id === song.id);
      const next = [...prev];
      next.splice(i + 1, 0, copy);
      return next;
    });
    setSelectedId(copy.id);
  };

  const remove = () => {
    if (!song) return;
    const i = songs.findIndex((s) => s.id === song.id);
    const next = songs.filter((s) => s.id !== song.id);
    setSongs(next);
    setSelectedId(next[Math.min(i, next.length - 1)]?.id ?? '');
    setConfirmDelete(false);
  };

  const transpose = (semis: number) => {
    if (!song) return;
    const r = transposeSong(song, semis, pref);
    updateSong(song.id, r);
    setStatus('Transposed ' + (semis > 0 ? '+' : '') + semis + (r.key ? ' → ' + r.key : ''));
  };

  const transposeTo = (key: string) => {
    if (!song || !isSongKey(key)) return;
    updateSong(song.id, transposeSongToKey(song, key));
    setStatus('Transposed to ' + key);
  };

  const simplify = () => {
    if (!song) return;
    const r = simplifyStructure(song.structure);
    if (r.changed) {
      setUndo({ songId: song.id, before: song.structure, after: r.text });
      updateSong(song.id, { structure: r.text });
    }
    setStatus(r.message);
  };

  const undoSimplify = () => {
    if (!song || !undo) return;
    updateSong(song.id, { structure: undo.before });
    setUndo(null);
    setStatus('Simplify undone');
  };

  const print = (scope: 'current' | 'all') => {
    flushSync(() => {
      setPrintScope(scope);
      setPrintMode('a5');
    });
    window.print();
  };

  // ── Print set: several songs on A4 landscape, 2 A5 songs per sheet ──
  const openPrintSet = () => {
    const ids = songs.map((s) => s.id);
    setSetOrder((prev) => [...prev.filter((id) => ids.includes(id)), ...ids.filter((id) => !prev.includes(id))]);
    setSetOpen(true);
  };
  const setSongs_ = setOrder.map((id) => songs.find((s) => s.id === id)).filter((s): s is Song => !!s);
  const setSelected = setSongs_.filter((s) => !setOff[s.id]);
  const onFit = useCallback((id: string, scale: number) => {
    setFits((prev) => (Math.abs((prev[id] ?? 1) - scale) < 0.005 ? prev : { ...prev, [id]: scale }));
  }, []);
  const toggleCut = () => {
    const next = !cutLine;
    setCutLine(next);
    try {
      localStorage.setItem(CUTLINE_KEY, next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  };
  const printA4 = () => {
    if (!setSelected.length) return;
    const done = () => setPrintMode('a5');
    window.addEventListener('afterprint', done, { once: true });
    flushSync(() => setPrintMode('a4'));
    window.print();
  };
  useEffect(() => {
    if (!setOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const canUndo = !!(song && undo && undo.songId === song.id && song.structure === undo.after);
  const printSongs = printScope === 'all' ? songs : song ? [song] : [];

  return (
    <>
      <style>{printMode === 'a4' ? '@page { size: A4 landscape; margin: 0; }' : '@page { size: A5 portrait; margin: 7mm 8mm; }'}</style>

      <div className="sb-app min-h-screen bg-[#0c0e12] text-zinc-100 py-5 sm:py-7 px-3 sm:px-6">
        <div className="max-w-7xl w-full mx-auto">
          <header className="pb-3 mb-4 border-b border-zinc-800/80 flex flex-wrap items-end justify-between gap-3">
            <div>
              <a
                href="#/"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateHome();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Toolbox</span>
              </a>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-100">Songbook</h1>
            </div>
            <div className="flex items-center gap-2">
              <Btn onClick={() => setPreviewOpen(true)} title="A5 preview" disabled={!song}>
                <FileText className="w-3.5 h-3.5" />
                <span>A5 Preview</span>
              </Btn>
              <Btn onClick={() => print('current')} title="Print current song on A5" disabled={!song}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print A5</span>
              </Btn>
              <Btn onClick={openPrintSet} title="Print several songs on A4 landscape, 2 per page" disabled={!songs.length}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print A4 (2-up)</span>
              </Btn>
            </div>
          </header>

          <div className="flex flex-col lg:flex-row gap-4">
            {/* Song list */}
            <aside className="lg:w-60 lg:shrink-0">
              <button
                type="button"
                onClick={() => setListOpen((v) => !v)}
                className="lg:hidden w-full flex items-center justify-between gap-2 h-10 px-3 rounded-lg bg-[#13161c] border border-zinc-800 text-sm"
              >
                <span className="truncate">
                  <span className="text-zinc-500 mr-2">Songs ({songs.length})</span>
                  {song?.title || '—'}
                </span>
                <ChevronDown className={'w-4 h-4 text-zinc-500 transition ' + (listOpen ? 'rotate-180' : '')} />
              </button>
              <div className={(listOpen ? 'block mt-2' : 'hidden') + ' lg:block rounded-lg bg-[#13161c] border border-zinc-800 p-2 lg:sticky lg:top-4'}>
                <div className="flex items-center gap-1.5 mb-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search"
                      className="w-full h-8 pl-7 pr-2 rounded-md bg-[#0c0e12] border border-zinc-800 text-[16px] sm:text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <Btn onClick={newSong} title="New song" className="h-8">
                    <Plus className="w-3.5 h-3.5" />
                    <span>New</span>
                  </Btn>
                </div>
                <ul className="space-y-0.5 max-h-[60vh] overflow-y-auto">
                  {filtered.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(s.id);
                          setListOpen(false);
                        }}
                        className={
                          'w-full text-left px-2.5 py-1.5 rounded-md transition ' +
                          (song?.id === s.id ? 'bg-zinc-800/70 text-zinc-100' : 'text-zinc-300 hover:bg-zinc-800/40')
                        }
                      >
                        <span className="block text-sm truncate">{s.title || 'Untitled song'}</span>
                        <span className="block text-[11px] text-zinc-500">
                          {[s.key, s.bpm ? s.bpm + ' BPM' : ''].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </button>
                    </li>
                  ))}
                  {filtered.length === 0 && (
                    <li className="px-2.5 py-3 text-xs text-zinc-500">{songs.length ? 'No match' : 'No songs yet'}</li>
                  )}
                </ul>
              </div>
            </aside>

            {/* Editor */}
            {song ? (
              <main className="flex-1 min-w-0 space-y-3">
                {/* Meta */}
                <div className="rounded-lg bg-[#13161c] border border-zinc-800 p-3 flex flex-wrap items-end gap-3">
                  <label className="flex-1 min-w-[12rem]">
                    <span className="block text-[11px] text-zinc-500 mb-1">Song name</span>
                    <input
                      ref={titleRef}
                      value={song.title}
                      onChange={(e) => updateSong(song.id, { title: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-md bg-[#0c0e12] border border-zinc-800 text-[16px] font-medium text-zinc-100 focus:outline-none focus:border-zinc-600"
                    />
                  </label>
                  <label className="w-20">
                    <span className="block text-[11px] text-zinc-500 mb-1">BPM</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={400}
                      value={song.bpm ?? ''}
                      placeholder="—"
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        updateSong(song.id, { bpm: Number.isFinite(n) && n > 0 ? Math.min(400, n) : null });
                      }}
                      className="w-full h-9 px-2.5 rounded-md bg-[#0c0e12] border border-zinc-800 text-[16px] sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-zinc-600"
                    />
                  </label>
                  <div>
                    <span className="block text-[11px] text-zinc-500 mb-1">Key</span>
                    <div className="flex items-center gap-1">
                    <select
                      aria-label="Key"
                      value={song.key}
                      title="Sets the key label (chords stay). Use Transpose to move the chords."
                      onChange={(e) => updateSong(song.id, { key: e.target.value })}
                      className="w-20 h-9 px-2 rounded-md bg-[#0c0e12] border border-zinc-800 text-[16px] sm:text-sm text-zinc-100 focus:outline-none focus:border-zinc-600"
                    >
                      <option value="">—</option>
                      <optgroup label="Major">
                        {majorKeys.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Minor">
                        {minorKeys.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <div
                      role="group"
                      aria-label="Flat or sharp keys"
                      title="Flat or sharp spelling for Db/C#, Gb/F#, Ebm/D#m, Abm/G#m, Bbm/A#m (respells the chords)"
                      className="inline-flex h-9 rounded-md border border-zinc-800 bg-[#0c0e12] p-0.5"
                    >
                      {(['flat', 'sharp'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={pref === m}
                          onClick={() => choosePref(m)}
                          className={
                            'w-7 rounded text-sm leading-none transition ' +
                            (pref === m ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300')
                          }
                        >
                          {m === 'flat' ? '♭' : '♯'}
                        </button>
                      ))}
                    </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <Btn onClick={duplicate} title="Duplicate song" className="h-9">
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Duplicate</span>
                    </Btn>
                    {confirmDelete ? (
                      <span className="inline-flex items-center gap-1.5 h-9 pl-2 text-xs text-zinc-400">
                        Delete?
                        <Btn onClick={remove} title="Confirm delete" className="h-9 !border-red-900/70 !text-red-300 hover:!border-red-700">
                          <Check className="w-3.5 h-3.5" />
                          Delete
                        </Btn>
                        <Btn onClick={() => setConfirmDelete(false)} title="Cancel" className="h-9">
                          <X className="w-3.5 h-3.5" />
                        </Btn>
                      </span>
                    ) : (
                      <Btn onClick={() => setConfirmDelete(true)} title="Delete song" className="h-9">
                        <Trash className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Delete</span>
                      </Btn>
                    )}
                  </div>
                </div>

                {/* Chords + transpose */}
                <div className="rounded-lg bg-[#13161c] border border-zinc-800 p-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                    {chords.length ? (
                      chords.map((c) => (
                        <button
                          key={c.roman}
                          type="button"
                          title={'Insert ' + c.name + ' (after a chord: same bar · after | or at line end: new bar · Shift+click: always new bar)'}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => applyEdit(insertChord(song.structure, caret(), c.name, e.shiftKey ? 'bar' : 'auto'))}
                          className="inline-flex items-baseline gap-1.5 h-7 px-2 rounded-md bg-[#0c0e12] border border-zinc-800 hover:border-zinc-600 transition"
                        >
                          <span className="text-[10px] text-zinc-500 font-medium">{c.roman}</span>
                          <span className="text-sm font-mono font-semibold text-zinc-100">{c.name}</span>
                        </button>
                      ))
                    ) : (
                      <span className="text-xs text-zinc-500">Pick a key to see its chords.</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 mr-0.5">Transpose</span>
                    <Btn onClick={() => transpose(-1)} title="Transpose down a semitone">
                      <Minus className="w-3 h-3" />1
                    </Btn>
                    <Btn onClick={() => transpose(1)} title="Transpose up a semitone">
                      <Plus className="w-3 h-3" />1
                    </Btn>
                    <select
                      value=""
                      disabled={!song.key}
                      title={song.key ? 'Transpose to key' : 'Pick a key first'}
                      onChange={(e) => transposeTo(e.target.value)}
                      className="h-7 px-1.5 rounded-md bg-[#0c0e12] border border-zinc-800 text-[16px] sm:text-xs text-zinc-300 disabled:opacity-40 focus:outline-none"
                    >
                      <option value="">to…</option>
                      {(song.key.endsWith('m') ? minorKeys : majorKeys).map((k) => (
                        <option key={k} value={k} disabled={k === song.key}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Toolbar */}
                <div className="rounded-lg bg-[#13161c] border border-zinc-800 p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SECTION_TEMPLATES.map((name) => (
                      <Btn key={name} onClick={() => applyEdit(insertSection(song.structure, caret(), name))} title={'Insert [' + name + ']'}>
                        {name}
                      </Btn>
                    ))}
                    <Sep />
                    <Btn
                      onClick={() => applyEdit(insertEmptyBar(song.structure, caret()))}
                      title="Insert an empty bar (| - |) after the current bar"
                    >
                      Empty bar
                    </Btn>
                    <Btn
                      onClick={() => applyEdit(insertChord(song.structure, caret(), '/'))}
                      title="Hold the previous chord for one beat (| Bm / D C |)"
                    >
                      / hold
                    </Btn>
                    <Btn
                      onClick={() => applyEdit(insertSectionNote(song.structure, caret()))}
                      title="Add a note to this section (> line under the [Section])"
                    >
                      Note
                    </Btn>
                    {[2, 4].map((n) => (
                      <Btn
                        key={n}
                        onClick={() => applyEdit(setLineRepeat(song.structure, caret(), n), 'Put the cursor on a bar line or [Section]')}
                        title={'Repeat this line or section ' + n + 'x'}
                      >
                        {n}x
                      </Btn>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 w-12">Section</span>
                    {DYN_ORDER.map((d: Dyn) => (
                      <Btn
                        key={'s' + d}
                        onClick={() => applyEdit(setSectionDynamic(song.structure, caret(), d), 'Add a [Section] first')}
                        title={'Whole section: ' + DYN_LABEL[d]}
                        className={'min-w-[3.25rem] ' + DYN_BTN[d]}
                      >
                        {DYN_WORD[d]}
                      </Btn>
                    ))}
                    <Sep />
                    <span className="text-[11px] text-zinc-500 w-12 sm:w-auto">Chord</span>
                    {DYN_ORDER.map((d: Dyn) => (
                      <Btn
                        key={'c' + d}
                        onClick={() => applyEdit(toggleChordMark(song.structure, caret(), d))}
                        title={'Chord at cursor: ' + DYN_LABEL[d]}
                        className={'min-w-[2.25rem] font-mono ' + DYN_BTN[d]}
                      >
                        {d === 'stop' ? 'C✕' : d === 'band' ? '(C)' : 'C'}
                      </Btn>
                    ))}
                    <div className="flex items-center gap-1.5 ml-auto">
                      {canUndo && (
                        <Btn onClick={undoSimplify} title="Undo simplify">
                          <Undo2 className="w-3.5 h-3.5" />
                          Undo
                        </Btn>
                      )}
                      <Btn onClick={simplify} title="Collapse repeated lines, blocks and sections">
                        <WandSparkles className="w-3.5 h-3.5" />
                        Simplify
                      </Btn>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                    <span>
                      <span className="text-[#38bdf8]">ring</span> · <span className="italic text-[#94a3b8]">soft</span> ·{' '}
                      <span className="font-extrabold text-[#f87171]">hard</span> · <span className="text-zinc-400">✕ stop</span> ·{' '}
                      <span className="text-zinc-400">(band only)</span> — section{' '}
                      <code className="text-zinc-400">[Refrain · hard]</code>, chord <code className="text-zinc-400">G◇ Am(p) C!! F✕</code>, repeat <code className="text-zinc-400">2x</code>, empty bar{' '}
                      <code className="text-zinc-400">| - |</code>, 2 chords in a bar <code className="text-zinc-400">| C G |</code>, hold a beat{' '}
                      <code className="text-zinc-400">| Bm / D C |</code>, band only <code className="text-zinc-400">(Bm)</code> or{' '}
                      <code className="text-zinc-400">[Solo · band]</code>, section note <code className="text-zinc-400">&gt; cue</code> under the [Section]
                    </span>
                    {status && <span className="text-zinc-300">{status}</span>}
                  </div>
                </div>

                {/* Mobile tabs */}
                <div className="lg:hidden">
                  <Segmented
                    value={mobileTab}
                    onChange={setMobileTab}
                    options={[
                      { value: 'edit', label: 'Edit' },
                      { value: 'chart', label: 'Chart' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className={mobileTab === 'chart' ? 'hidden lg:block' : ''}>
                    <textarea
                      ref={taRef}
                      value={song.structure}
                      onChange={(e) => {
                        updateSong(song.id, { structure: e.target.value });
                        if (status) setStatus('');
                      }}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      placeholder={'[Strophe]\n| Bm | D | A | E |\n\n[Refrain · hard]\n| C | G | Am | F | 2x'}
                      className="w-full min-h-[22rem] lg:min-h-[34rem] h-full resize-y rounded-lg bg-[#13161c] border border-zinc-800 p-3 font-mono text-[16px] sm:text-sm leading-6 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <div className={(mobileTab === 'edit' ? 'hidden lg:block' : '') + ' rounded-lg bg-[#13161c] border border-zinc-800 p-4 min-h-[22rem] overflow-x-auto'}>
                    <ChartView title={song.title} songKey={song.key} bpm={song.bpm} parsed={parsed} variant="screen" />
                  </div>
                </div>
              </main>
            ) : (
              <main className="flex-1 flex items-center justify-center py-16">
                <div className="text-center">
                  <p className="text-sm text-zinc-400 mb-3">No songs yet</p>
                  <Btn onClick={newSong} title="New song">
                    <Plus className="w-3.5 h-3.5" />
                    New Song
                  </Btn>
                </div>
              </main>
            )}
          </div>
        </div>
      </div>

      {previewOpen && song && (
        <div className="sb-modal fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm" role="dialog" aria-label="A5 preview">
          <div className="flex flex-wrap items-center gap-2 px-3 sm:px-5 py-3 bg-[#0c0e12] border-b border-zinc-800">
            <span className="text-sm font-medium text-zinc-200 mr-2">A5 Preview</span>
            <Segmented
              value={density}
              onChange={setDensity}
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'ultra', label: 'Ultra-compact' },
              ]}
            />
            <Segmented
              value={printScope}
              onChange={setPrintScope}
              options={[
                { value: 'current', label: 'Current song' },
                { value: 'all', label: 'All songs (' + songs.length + ')' },
              ]}
            />
            <div className="flex items-center gap-2 ml-auto">
              <Btn onClick={() => print(printScope)} title="Print">
                <Printer className="w-3.5 h-3.5" />
                Print
              </Btn>
              <Btn onClick={() => setPreviewOpen(false)} title="Close preview">
                <X className="w-3.5 h-3.5" />
              </Btn>
            </div>
          </div>
          <div ref={modalBodyRef} className="flex-1 overflow-auto p-4 sm:p-6">
            <div className="flex flex-col items-center gap-6">
              {printSongs.map((s) => (
                <PaperPreview key={s.id} song={s} density={density} maxWidth={modalW} />
              ))}
            </div>
          </div>
        </div>
      )}

      {setOpen && (
        <div className="sb-modal fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3" role="dialog" aria-label="Print set">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl bg-[#0c0e12] border border-zinc-800">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800">
              <span className="text-sm font-medium text-zinc-200">Print set · A4 landscape, 2 songs per page</span>
              <Btn onClick={() => setSetOpen(false)} title="Close" className="ml-auto">
                <X className="w-3.5 h-3.5" />
              </Btn>
            </div>
            <div className="flex items-center gap-1.5 px-4 pt-3 text-xs text-zinc-500">
              <Btn onClick={() => setSetOff({})} title="Select all songs">All</Btn>
              <Btn onClick={() => setSetOff(Object.fromEntries(songs.map((s) => [s.id, true])))} title="Select no song">None</Btn>
              <span className="ml-auto">Order = pairs: 1+2, 3+4, …</span>
            </div>
            <ul className="flex-1 overflow-auto px-4 py-2 space-y-1">
              {setSongs_.map((s, i) => {
                const on = !setOff[s.id];
                const pos = on ? setSelected.indexOf(s) : -1;
                const fit = fits[s.id] ?? 1;
                return (
                  <li key={s.id} className="flex items-center gap-2 h-9 px-2 rounded-md border border-zinc-800/70 bg-[#13161c]">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => setSetOff((prev) => ({ ...prev, [s.id]: on }))}
                      className="accent-zinc-300 w-4 h-4"
                      aria-label={'Print ' + (s.title || 'Untitled song')}
                    />
                    <span className={'flex-1 min-w-0 truncate text-sm ' + (on ? 'text-zinc-100' : 'text-zinc-500')}>
                      {s.title.trim() || 'Untitled song'}
                      {s.key && <span className="ml-1.5 text-xs text-zinc-500">{s.key}</span>}
                    </span>
                    {on && fit < 0.995 && <span className="text-[11px] text-zinc-500" title="Long song: shrunk to fit one A5 half">{Math.round(fit * 100)}%</span>}
                    {pos >= 0 && (
                      <span className="w-10 text-right text-[11px] text-zinc-500 tabular-nums" title="Page · half">
                        p{Math.floor(pos / 2) + 1} {pos % 2 ? 'R' : 'L'}
                      </span>
                    )}
                    <button type="button" onClick={() => setSetOrder((o) => moveInList(o, i, -1))} disabled={i === 0} className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-30" aria-label="Move up">
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setSetOrder((o) => moveInList(o, i, 1))} disabled={i === setSongs_.length - 1} className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-30" aria-label="Move down">
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-zinc-800">
              <Segmented
                value={density}
                onChange={setDensity}
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'ultra', label: 'Ultra' },
                ]}
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
                <input type="checkbox" checked={cutLine} onChange={toggleCut} className="accent-zinc-300 w-3.5 h-3.5" />
                Cut line
              </label>
              <span className="text-xs text-zinc-500 tabular-nums">
                {setSelected.length} {setSelected.length === 1 ? 'song' : 'songs'} · {twoUpPageCount(setSelected.length)} A4 {twoUpPageCount(setSelected.length) === 1 ? 'page' : 'pages'}
              </span>
              <Btn onClick={printA4} title="Print A4 (2-up)" disabled={!setSelected.length} className="ml-auto !bg-zinc-200 !text-zinc-900 !border-zinc-200 hover:!bg-white">
                <Printer className="w-3.5 h-3.5" />
                Print A4 (2-up)
              </Btn>
            </div>
          </div>
          <div className="sb-measure" aria-hidden>
            {setSelected.map((s) => (
              <FitMeasure key={s.id + density} song={s} density={density} onFit={onFit} />
            ))}
          </div>
        </div>
      )}

      <div className={'sb-print-root' + (printMode === 'a4' ? ' sb-print-root--a4' : '')} aria-hidden>
        {printMode === 'a4'
          ? pairTwoUp(setSelected).map(([a, b], i) => (
              <div key={i} className={'sb-a4-sheet' + (cutLine ? ' sb-a4-sheet--cut' : '')}>
                {[a, b].map((s, j) => {
                  const z = s ? (fits[s.id] ?? 1) : 1;
                  return (
                    <div key={j} className="sb-a4-slot">
                      {s && (
                        <div style={z < 0.995 ? { zoom: z, width: 100 / z + '%' } : undefined}>
                          <ChartView title={s.title} songKey={s.key} bpm={s.bpm} parsed={parseStructure(s.structure)} variant="paper" density={density} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          : printSongs.map((s) => (
              <div key={s.id} className="sb-print-sheet">
                <ChartView title={s.title} songKey={s.key} bpm={s.bpm} parsed={parseStructure(s.structure)} variant="paper" density={density} />
              </div>
            ))}
      </div>
    </>
  );
}

export default SongbookPage;
