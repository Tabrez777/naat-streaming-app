import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const ArtistSection = ({ artists, onArtistClick, hasMore = false, onLoadMore }) => {
  const scrollRef = useRef(null);
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState(false);

  const handleArtistClick = (artist) => {
    if (onArtistClick) onArtistClick(artist);
    navigate(`/artist/${artist.id}`);
  };

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (showAll && hasMore && onLoadMore) {
      onLoadMore();
    }
  }, [showAll, hasMore, onLoadMore]);

  if (!artists || artists.length === 0) return null;

  const visibleArtists = artists.filter((artist) => artist && artist.name && artist.name.trim() !== "");

  const renderArtistCard = (artist, isGrid = false) => (
    <div
      key={artist.id}
      onClick={() => handleArtistClick(artist)}
      className={`group/card p-2.5 md:p-4 rounded-xl md:rounded-2xl hover:bg-[var(--bg-card-hover)] transition-all duration-300 cursor-pointer flex flex-col items-center border border-transparent hover:border-[var(--border-card)] hover:shadow-xl ${isGrid ? 'w-full' : 'shrink-0 w-[130px] md:w-[180px]'}`}
    >
      <div className="w-full aspect-square rounded-full overflow-hidden mb-2 md:mb-4 shadow-xl shadow-black/30 transition-all duration-300 md:group-hover/card:-translate-y-2 md:group-hover/card:shadow-[#1ed760]/20 relative isolate">
        <img src={artist.imageUrl || "/default-avatar.png"} alt={artist.name} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-500 md:group-hover/card:scale-105" />
        <div className="absolute inset-0 bg-black/0 group-hover/card:bg-black/10 transition-colors duration-300"></div>
      </div>
      <h3 className="text-[var(--text-primary)] text-sm md:text-base font-bold w-full text-center truncate group-hover/card:text-[#1ed760] transition-colors">{artist.name}</h3>
      <p className="text-[var(--text-secondary)] text-xs md:text-sm w-full text-center truncate font-medium mt-0.5 md:mt-1">{artist.profession || "Artist"}</p>
    </div>
  );

  if (showAll) {
    return (
      <div className="fixed inset-0 z-[900] bg-[var(--bg-surface)] overflow-y-auto animate-in fade-in duration-300">
        <div
          className="sticky top-0 z-[910] backdrop-blur-md px-4 md:px-8 py-4 md:py-6 flex items-center gap-3 md:gap-6 border-b border-[var(--border-subtle)] shadow-2xl"
          style={{ backgroundColor: 'var(--bg-sticky-overlay)' }}
        >
          <button onClick={() => setShowAll(false)} className="p-2 md:p-3 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] hover:scale-105 transition-all cursor-pointer text-[var(--text-primary)] shadow-lg border border-[var(--border-subtle)]">
            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-[var(--text-primary)] text-xl md:text-4xl font-extrabold tracking-tight">Popular Artists</h1>
        </div>

        <div className="p-3 md:p-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-6 pb-32">
          {visibleArtists.map(artist => renderArtistCard(artist, true))}
        </div>
      </div>
    );
  }

  return (
    <section className="p-3 md:p-6 relative group font-sans">
      <div className="flex items-center justify-between mb-3 md:mb-6 pr-2">
        <h2 className="text-[var(--text-primary)] text-lg md:text-2xl font-bold tracking-tight">Popular Artists</h2>

        {(visibleArtists.length > 5 || hasMore) && (
          <button onClick={() => setShowAll(true)} className="group/btn flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] transition-all duration-300 backdrop-blur-md border border-[var(--border-card)] hover:border-[var(--border-strong)] cursor-pointer">
            <span className="text-xs font-bold text-[var(--text-secondary)] group-hover/btn:text-[var(--text-primary)] uppercase tracking-widest transition-colors">Show All</span>
            <svg className="w-4 h-4 text-[var(--text-secondary)] group-hover/btn:text-[var(--text-primary)] transition-transform duration-300 group-hover/btn:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex gap-3 md:gap-6 overflow-x-auto scrollbar-hide scroll-smooth pb-4" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {visibleArtists.slice(0, 5).map(artist => renderArtistCard(artist, false))}
      </div>

      <button onClick={() => scroll('left')} className="hidden md:flex absolute opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-300 cursor-pointer left-4 top-[55%] -translate-y-1/2 bg-[var(--bg-modal)] hover:bg-[var(--bg-elevated)] hover:scale-105 backdrop-blur-xl p-3 rounded-full text-[var(--text-primary)] z-10 shadow-2xl border border-[var(--border-strong)]"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg></button>
      <button onClick={() => scroll('right')} className="hidden md:flex absolute opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-300 cursor-pointer right-4 top-[55%] -translate-y-1/2 bg-[var(--bg-modal)] hover:bg-[var(--bg-elevated)] hover:scale-105 backdrop-blur-xl p-3 rounded-full text-[var(--text-primary)] z-10 shadow-2xl border border-[var(--border-strong)]"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg></button>
    </section>
  );
};

export default ArtistSection;
