import { ArrowLeft, BookOpen } from 'lucide-react';

export function SongbookPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  return (
    <div className="min-h-screen bg-[#0c0e12] text-zinc-100 flex flex-col py-8 px-4 sm:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-8">
        <header className="pb-4 border-b border-zinc-800/80">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 mb-2">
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
            <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              SongSponge · Tool
            </p>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Songbook
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Save and organize your songs.
          </p>
        </header>

        <main className="flex-1 flex items-center justify-center py-12">
          <div className="w-full max-w-md rounded-xl bg-[#13161c] border border-zinc-800/80 p-8 sm:p-10 text-center">
            <div className="mx-auto mb-4 inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#0c0e12] border border-zinc-800 text-zinc-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-base font-medium text-zinc-200">
              No songs yet
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500">
              This space is ready for your songbook.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default SongbookPage;
