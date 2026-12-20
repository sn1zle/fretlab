import { useCallback, useEffect, useState } from 'react';
import { ToolboxHome } from './pages/ToolboxHome';
import { FretboardPage } from './pages/FretboardPage';
import { SongbookPage } from './pages/SongbookPage';

export type AppRoute = '/' | '/fretboard' | '/songbook';

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'SongSponge',
  '/fretboard': 'Fretboard Visualizer · SongSponge',
  '/songbook': 'Songbook · SongSponge',
};

function parseRoute(hash: string, pathname: string): AppRoute {
  const raw = hash.startsWith('#') ? hash.slice(1) : pathname;
  const clean = raw.replace(/\/+$/, '') || '/';
  if (clean === '/fretboard') return '/fretboard';
  if (clean === '/songbook') return '/songbook';
  return '/';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.hash, window.location.pathname)
  );

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = `#${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(next);
    }
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const sync = () => {
      setRoute(parseRoute(window.location.hash, window.location.pathname));
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  if (route === '/fretboard') {
    return <FretboardPage onNavigateHome={() => navigate('/')} />;
  }

  if (route === '/songbook') {
    return <SongbookPage onNavigateHome={() => navigate('/')} />;
  }

  return <ToolboxHome onNavigate={navigate} />;
}

export default App;
