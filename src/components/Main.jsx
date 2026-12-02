import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import NaatsSection from './NaatsSection';
import QawwalisSection from './QawwalisSection';
import ArtistSection from './ArtistSection';
import QuranTilawatSection from './QuranTilawatSection';
import RecentlyPlayedSection from './RecentlyPlayedSection';
import { useTheme } from '../context/useTheme';

const Footer = lazy(() => import('./Footer'));

/**
 * Defers mounting below-the-fold sections until they approach the viewport,
 * keeping initial mobile render light and responsive.
 */
const LazySection = ({ children, minHeight = 200, immediate = false }) => {
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(immediate);
  const shouldRender = immediate || isVisible;

  useEffect(() => {
    if (shouldRender || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [shouldRender]);

  if (shouldRender) {
    return children;
  }

  return <div ref={containerRef} style={{ minHeight }} aria-hidden="true" />;
};

const Main = ({
  onPlay,
  songs = [],
  artists = [],
  onArtistClick,
  recentlyPlayed = [],
  isLoading = false,
  hasMoreSongs = false,
  onLoadMoreSongs,
  hasMoreArtists = false,
  onLoadMoreArtists,
}) => {
  const [activeFilter, setActiveFilter] = useState('All');
  const { theme } = useTheme();

  const naats = songs.filter(s => s.category?.toLowerCase() === 'naat' || !s.category);
  const qawwalis = songs.filter(s => s.category?.toLowerCase() === 'qawwali');
  const tilawats = songs.filter(s => s.category?.toLowerCase() === 'tilawat');

  // If user filters to a specific tab and we still have unloaded songs, fetch the next page on demand
  useEffect(() => {
    if (!hasMoreSongs || !onLoadMoreSongs) return;
    if (activeFilter === 'Naats' && naats.length < 12) onLoadMoreSongs();
    if (activeFilter === 'Qawwali' && qawwalis.length < 12) onLoadMoreSongs();
    if (activeFilter === 'Tilawat' && tilawats.length < 12) onLoadMoreSongs();
  }, [activeFilter, hasMoreSongs, onLoadMoreSongs, naats.length, qawwalis.length, tilawats.length]);

  // ✨ ADVANCED UI: SHIMMER SKELETON LOADING SCREEN
  if (isLoading && songs.length === 0) {
    return (
      <div
        className="w-full min-h-screen px-4 md:px-6 py-8 flex flex-col gap-10 animate-pulse"
        style={{ background: 'var(--bg-main)' }}
      >
        {/* Skeleton Filter Bar */}
        <div className="flex gap-3">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="h-10 w-24 bg-[var(--bg-skeleton)] rounded-full border border-[var(--border-card)]"></div>
          ))}
        </div>

        {/* Skeleton Track Grid */}
        <div className="flex flex-col gap-4">
          <div className="h-7 w-48 bg-[var(--bg-skeleton)] rounded-md"></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map(n => (
              <div key={n} className="bg-[var(--bg-card)] p-4 rounded-xl flex flex-col gap-3 border border-[var(--border-card)] shadow-lg">
                <div className="w-full aspect-square bg-[var(--bg-skeleton)] rounded-lg"></div>
                <div className="h-4 w-3/4 bg-[var(--bg-skeleton)] rounded"></div>
                <div className="h-3 w-1/2 bg-[var(--bg-skeleton)] rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ✨ ADVANCED UI: Dynamic color-coded glowing styles for filter pills
  const getFilterButtonStyle = (category) => {
    if (activeFilter !== category) {
      return "bg-[var(--bg-pill-inactive)] text-[var(--text-pill-inactive)] hover:bg-[var(--bg-pill-inactive-hover)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]";
    }
    switch (category) {
      case 'Naats':
        return "bg-[#1ed760] text-black font-bold scale-105 shadow-[0_0_20px_rgba(30,215,96,0.45)] border border-[#1ed760]";
      case 'Qawwali':
        return "bg-purple-600 text-white font-bold scale-105 shadow-[0_0_20px_rgba(147,51,234,0.45)] border border-purple-400";
      case 'Tilawat':
        return "bg-amber-500 text-black font-bold scale-105 shadow-[0_0_20px_rgba(245,158,11,0.45)] border border-amber-300";
      default: // 'All'
        return theme === 'light'
          ? "bg-neutral-900 text-white font-bold scale-105 shadow-[0_4px_16px_rgba(15,23,42,0.2)] border border-neutral-900"
          : "bg-white text-black font-bold scale-105 shadow-[0_0_20px_rgba(255,255,255,0.35)] border border-white";
    }
  };

  return (
    <main className='w-full min-h-full pb-24 text-[var(--text-primary)] bg-transparent'>
      <h1 className="sr-only">TEZ Music — Listen to Naat-e-Paak, Qawwali, and Quran Tilawat Online Free</h1>

      {/* ✨ ADVANCED UI: ROYAL AMBIENT FILTER BAR */}
      <div
        className="sticky top-0 z-30 backdrop-blur-lg px-3 md:px-6 py-2.5 md:py-4 flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide border-b border-[var(--border-subtle)] shadow-lg"
        style={{ backgroundColor: 'var(--bg-sticky)' }}
      >
        {['All', 'Naats', 'Qawwali', 'Tilawat'].map((category) => (
          <button
            key={category}
            onClick={() => setActiveFilter(category)}
            className={`px-4 md:px-6 py-1.5 md:py-2 cursor-pointer rounded-full text-xs md:text-sm tracking-wide whitespace-nowrap transition-all duration-300 transform active:scale-95 ${getFilterButtonStyle(category)}`}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="px-2 md:px-6 pt-3 md:pt-4 flex flex-col gap-4 md:gap-8">

        {activeFilter === 'All' && recentlyPlayed?.length > 0 && (
          <RecentlyPlayedSection onPlay={onPlay} recentlyPlayed={recentlyPlayed} />
        )}

        {(activeFilter === 'All' || activeFilter === 'Naats') && naats.length > 0 && (
          <NaatsSection onPlay={onPlay} songs={naats} hasMore={hasMoreSongs} onLoadMore={onLoadMoreSongs} />
        )}

        {(activeFilter === 'All' || activeFilter === 'Qawwali') && qawwalis.length > 0 && (
          <LazySection immediate={activeFilter === 'Qawwali'} minHeight={230}>
            <QawwalisSection onPlay={onPlay} songs={qawwalis} hasMore={hasMoreSongs} onLoadMore={onLoadMoreSongs} />
          </LazySection>
        )}

        {(activeFilter === 'All' || activeFilter === 'Tilawat') && tilawats.length > 0 && (
          <LazySection immediate={activeFilter === 'Tilawat'} minHeight={230}>
            <QuranTilawatSection onPlay={onPlay} songs={tilawats} hasMore={hasMoreSongs} onLoadMore={onLoadMoreSongs} />
          </LazySection>
        )}

        {activeFilter === 'All' && artists.length > 0 && (
          <LazySection minHeight={220}>
            <ArtistSection artists={artists} onArtistClick={onArtistClick} hasMore={hasMoreArtists} onLoadMore={onLoadMoreArtists} />
          </LazySection>
        )}

      </div>
      <LazySection minHeight={180}>
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      </LazySection>
    </main>
  );
};

export default Main;
