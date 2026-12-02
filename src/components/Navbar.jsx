import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchBar from './SearchBar';
import TezLogo from './TezLogo';

const LoginModal = lazy(() => import('./LoginModel'));
const SignupModal = lazy(() => import('./SignUpModel'));
const Account = lazy(() => import('./Account'));

const Navbar = ({ user, onLogin, onLogout, toggleSidebar, onAdminClick, userProfile, songs = [], onPlay, closeSidebar, onSearchFocus }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const navigateTo = (path) => navigate(path);

  const [showNotifications, setShowNotifications] = useState(false);

  const isAuthViewOpen = currentPath === '/login' || currentPath === '/signup' || currentPath === '/account';

  const [lastSeenSongId, setLastSeenSongId] = useState(() => localStorage.getItem('lastSeenSongId'));
  const [clearedUntilId, setClearedUntilId] = useState(() => localStorage.getItem('clearedUntilId') || null);
  const hasUnread = Boolean(songs.length > 0 && songs[0]?.id && String(songs[0].id) !== lastSeenSongId);

  const notificationRef = useRef(null);

  useEffect(() => {
    if (!showNotifications) return;

    const handleOutsideTap = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowNotifications(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsideTap, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideTap, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNotifications]);

  const handleOpenNotifications = () => {
    const willShow = !showNotifications;
    setShowNotifications(willShow);

    if (willShow && songs.length > 0) {
      const latestSongId = songs[0]?.id;
      if (latestSongId) {
        const idStr = String(latestSongId);
        localStorage.setItem('lastSeenSongId', idStr);
        setLastSeenSongId(idStr);
      }
    }
  };

  const handleMarkAllAsRead = () => {
    if (songs.length > 0) {
      const latestSongId = songs[0]?.id;
      if (latestSongId) {
        const idStr = String(latestSongId);
        localStorage.setItem('lastSeenSongId', idStr);
        setLastSeenSongId(idStr);
        localStorage.setItem('clearedUntilId', idStr);
        setClearedUntilId(idStr);
      }
    }
  };

  const handleAuthSuccess = (userData) => {
    onLogin(userData);
    navigateTo('/');
  };

  const clearedIndex = clearedUntilId ? songs.findIndex(s => String(s.id) === clearedUntilId) : -1;
  const newSongs = clearedIndex !== -1 ? songs.slice(0, clearedIndex) : songs;
  const displaySongs = newSongs.slice(0, 4);

  return (
    <header
      className='w-full flex flex-wrap justify-between items-center py-1.5 px-3 md:py-3 md:px-6 text-[var(--text-primary)] bg-[var(--bg-app)] gap-y-1.5 md:gap-y-0 transition-colors duration-200'
      style={{ borderBottom: '1px solid var(--border-subtle)' }}
    >
      {/* 🍔 Left Side Group */}
      <div className="flex items-center gap-3 md:gap-4 order-1">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Open menu"
          className="text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] p-1.5 md:p-2 rounded-full transition duration-200 focus:outline-none md:hidden cursor-pointer"
        >
          <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('/');
          }}
          aria-label="TEZ Music Home"
          className="flex items-center cursor-pointer no-underline"
        >
          <TezLogo
            sizeClass="w-7 h-7 md:w-8 md:h-8 rounded-lg shadow-sm"
            textClassName="text-base md:text-xl font-extrabold tracking-tight font-sans text-[var(--text-primary)]"
            gapClass="gap-2"
          />
        </a>
      </div>

      {/* 🔍 Center Search Component Area */}
      <div className="w-full md:w-auto md:flex-1 md:max-w-lg mx-auto order-3 md:order-2">
        {!isAuthViewOpen && (
          <SearchBar songs={songs} onPlay={onPlay} onSearchFocus={onSearchFocus} />
        )}
      </div>

      {/* 📡 Right Utility Panel (With z-[9999] so it hovers cleanly on mobile) */}
      <div className="flex items-center gap-2 md:gap-4 shrink-0 relative order-2 md:order-3 z-[9999]">

        {/* NOTIFICATION WRAPPER */}
        <div ref={notificationRef} className="relative">
          <button
            type="button"
            onClick={handleOpenNotifications}
            className="relative text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)] transition duration-200 focus:outline-none p-2 rounded-full hover:bg-[var(--bg-elevated)]"
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {hasUnread && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[var(--bg-app)] animate-pulse"></span>
            )}
          </button>

          {/* 📋 DYNAMIC NOTIFICATION DROPDOWN */}
          {showNotifications && (
            <div
              className="fixed right-3 top-14 sm:absolute sm:right-0 sm:top-full sm:mt-3 w-[calc(100vw-24px)] max-w-[400px] sm:w-[400px] bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-2xl z-[9999] overflow-hidden transform origin-top-right transition-all"
              style={{ boxShadow: 'var(--shadow-elevated)' }}
            >
              <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]">
                <h3 className="text-[var(--text-primary)] font-bold text-lg">Recent Updates</h3>

                {displaySongs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllAsRead}
                    className="text-xs text-[#1ed760] cursor-pointer hover:opacity-80 font-semibold transition-opacity"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              <div className="max-h-[60vh] overflow-y-auto scrollbar-hide flex flex-col bg-[var(--bg-modal)]">
                {displaySongs.length === 0 ? (
                  <div className="p-8 text-center text-[var(--text-secondary)]">
                    <p className="font-medium text-[var(--text-primary)]">No new notifications</p>
                    <p className="text-xs mt-1">We'll let you know when new tracks arrive!</p>
                  </div>
                ) : (
                  displaySongs.map((song, index) => (
                    <div
                      key={song.id || index}
                      onClick={() => {
                        if (onPlay) onPlay(song);
                        setShowNotifications(false);
                      }}
                      className="p-4 hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors border-b border-[var(--border-subtle)] flex gap-4 group"
                    >
                      <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] overflow-hidden shrink-0 shadow-md group-hover:scale-105 transition-transform relative">
                        {song.coverUrl ? (
                          <img src={song.coverUrl} alt="cover" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#1ed760]">🎵</div>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <svg className="w-5 h-5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-[var(--text-primary)] font-semibold truncate">
                          New {song.category ? song.category.charAt(0).toUpperCase() + song.category.slice(1) : 'Track'}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                          <span className="text-[var(--text-primary)] font-medium">"{song.title}"</span> by {song.artist} is now available. Tap to play!
                        </p>
                        <p className="text-[10px] text-[#1ed760] mt-2 font-bold uppercase tracking-wider">Recently Added</p>
                      </div>
                    </div>
                  ))
                )}

                {displaySongs.length > 0 && (
                  <div className="p-4 text-center bg-[var(--bg-surface-solid)] border-t border-[var(--border-subtle)]">
                    <p className="text-xs text-[var(--text-muted)] font-medium">You're all caught up!</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* PROFILE / LOGIN CONTROLLER */}
        {user ? (
          <button
            type="button"
            onClick={() => { if (closeSidebar) closeSidebar(); navigateTo('/account'); }}
            className="focus:outline-none transition transform hover:scale-105 cursor-pointer"
            aria-label="Account"
          >
            {userProfile?.avatarUrl ? (
              <img src={userProfile.avatarUrl} alt="Profile" className="w-7 h-7 md:w-9 md:h-9 rounded-full object-cover border border-[var(--border-strong)]" />
            ) : (
              <div className="w-7 h-7 md:w-9 md:h-9 bg-[#1ed760] text-black rounded-full flex items-center justify-center font-bold text-xs md:text-sm shadow-[0_0_10px_rgba(30,215,96,0.3)]">
                {userProfile?.name ? userProfile.name[0].toUpperCase() : (user.username ? user.username[0].toUpperCase() : 'U')}
              </div>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => { if (closeSidebar) closeSidebar(); navigateTo('/login'); }}
            className="px-3.5 py-1.5 md:px-4 md:py-2 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black font-bold text-xs md:text-sm transition transform hover:scale-105 cursor-pointer shadow-sm"
          >
            Log in
          </button>
        )}
      </div>

      {/* MODAL SWITCH LAYER ROUTER (Lazy loaded on demand) */}
      <Suspense fallback={null}>
        {currentPath === '/login' && (
          <LoginModal
            onClose={() => navigateTo('/')}
            onLoginSuccess={handleAuthSuccess}
            onSwitchToSignup={() => navigateTo('/signup')}
          />
        )}

        {currentPath === '/signup' && (
          <SignupModal
            onClose={() => navigateTo('/')}
            onSignupSuccess={handleAuthSuccess}
            onSwitchToLogin={() => navigateTo('/login')}
          />
        )}

        {currentPath === '/account' && user && (
          <Account
            user={user}
            onClose={() => navigateTo('/')}
            onLogout={onLogout}
            onAdminClick={() => {
              navigateTo('/admin');
              onAdminClick();
            }}
          />
        )}
      </Suspense>
    </header>
  );
};

export default Navbar;
