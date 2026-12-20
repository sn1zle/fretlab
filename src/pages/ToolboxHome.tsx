import { ArrowUpRight, BookOpen, Guitar } from 'lucide-react';
import type { ComponentType } from 'react';
import type { AppRoute } from '../App';

interface ToolTile {
  route: Exclude<AppRoute, '/'>;
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
}

const TOOLS: ToolTile[] = [
  {
    route: '/fretboard',
    title: 'Fretboard Visualizer',
    subtitle: 'Scales, pentatonics, modes, triads & Solopath',
    icon: Guitar,
  },
  {
    route: '/songbook',
    title: 'Songbook',
    subtitle: 'Song charts for gigs & rehearsals, A5 print',
    icon: BookOpen,
  },
];

export function ToolboxHome({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  return (
    <div className="min-h-screen bg-[#0c0e12] text-zinc-100 flex flex-col justify-center py-12 px-4 sm:px-8">
      <div className="max-w-3xl w-full mx-auto space-y-8">
        <header className="pb-5 border-b border-zinc-800/80">
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500 mb-1.5">
            Toolbox
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
            SongSponge
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Practice tools for guitar and bass.
          </p>
        </header>

        <main aria-label="Tools">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <a
                  key={tool.route}
                  href={`#${tool.route}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate(tool.route);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-xl bg-[#13161c] border border-zinc-800/90 hover:border-zinc-600/80 hover:bg-[#161a22] p-5 sm:p-6 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/50"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0c0e12] border border-zinc-800 text-zinc-300 group-hover:text-zinc-100 group-hover:border-zinc-700 transition">
                      <Icon className="w-5 h-5" />
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                  </div>

                  <div className="mt-6">
                    <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                      {tool.title}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
                      {tool.subtitle}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}

export default ToolboxHome;
