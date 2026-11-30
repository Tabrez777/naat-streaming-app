import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchBar from './SearchBar';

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
    <nav className='w-full flex flex-wrap justify-between items-center py-1.5 px-3 md:py-3 md:px-6 text-white border-neutral-800 gap-y-1.5 md:gap-y-0' style={{background:'transparent', borderBottom:'1.3px solid rgba(119, 104, 104, 0.337)'}}>
      
      {/* 🍔 Left Side Group */}
      <div className="flex items-center gap-4 order-1">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Open menu"
          className="text-white hover:bg-neutral-800 p-1.5 md:p-2 rounded-full transition duration-200 focus:outline-none md:hidden cursor-pointer"
        >
          <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        
        <div className="flex items-center gap-1 md:gap-1.5 cursor-pointer" onClick={() => navigateTo('/')}>
          <div className="w-5 h-5 md:w-6 md:h-6 bg-[#FF0000] rounded-full flex items-center justify-center">
            <svg className="w-2.5 h-2.5 md:w-3 md:h-3 text-white fill-current translate-x-[1px]" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <span className="text-base md:text-xl font-bold tracking-tight font-sans">TEZ</span>
        </div>
      </div>

      {/* 🔍 Center Search Component Area */}
      <div className="w-full md:w-auto md:flex-1 md:max-w-lg mx-auto order-3 md:order-2">
        {!isAuthViewOpen && (
           <SearchBar songs={songs} onPlay={onPlay} onSearchFocus={onSearchFocus} /> 
        )}
      </div>
      
      {/* 📡 Right Utility Panel (With z-[9999] so it hovers cleanly on mobile) */}
      <div className="flex items-center gap-2 md:gap-6 shrink-0 relative order-2 md:order-3 z-[9999]">

        {/* NOTIFICATION WRAPPER (Bell button + Dropdown share ref so tapping anywhere outside closes it) */}
        <div ref={notificationRef} className="relative">
          {/* NOTIFICATION BELL BUTTON */}
          <button 
            type="button"
            onClick={handleOpenNotifications}
            className="relative text-neutral-300 cursor-pointer hover:text-white transition duration-200 focus:outline-none p-2 rounded-full hover:bg-neutral-800" 
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {hasUnread && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-black animate-pulse"></span>
            )}
          </button>

          {/* 📋 DYNAMIC NOTIFICATION DROPDOWN */}
          {showNotifications && (
            <div className="fixed right-3 top-14 sm:absolute sm:right-0 sm:top-full sm:mt-3 w-[calc(100vw-24px)] max-w-[400px] sm:w-[400px] bg-black border-2 border-neutral-700 rounded-2xl shadow-2xl z-[9999] overflow-hidden transform origin-top-right transition-all">
              
              <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-900">
                <h3 className="text-white font-bold text-lg">Recent Updates</h3>
                
                {displaySongs.length > 0 && (
                  <button 
                    type="button"
                    onClick={handleMarkAllAsRead}
                    className="text-xs text-[#1ed760] cursor-pointer hover:text-white font-medium transition-colors"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              <div className="max-h-[60vh] overflow-y-auto scrollbar-hide flex flex-col bg-neutral-900">
                
                {displaySongs.length === 0 ? (
                  <div className="p-8 text-center text-neutral-400">
                     <p className="font-medium text-white">No new notifications</p>
                     <p className="text-xs mt-1">We'll let you know when new tracks arrive!</p>
                  </div>
                ) : (
                  displaySongs.map((song, index) => (
                    <div 
                      key={song.id || index}
                      onClick={() => {
                        if(onPlay) onPlay(song);
                        setShowNotifications(false);
                      }}
                      className="p-4 hover:bg-neutral-800 cursor-pointer transition-colors border-b border-neutral-800/50 flex gap-4 group"
                    >
                      <div className="w-12 h-12 rounded-full bg-neutral-800 overflow-hidden shrink-0 shadow-md group-hover:scale-105 transition-transform relative">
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
                        <p className="text-sm text-white font-semibold truncate">
                          New {song.category ? song.category.charAt(0).toUpperCase() + song.category.slice(1) : 'Track'}
                        </p>
                        <p className="text-xs text-neutral-400 mt-1 line-clamp-2">
                          <span className="text-white">"{song.title}"</span> by {song.artist} is now available. Tap to play!
                        </p>
                        <p className="text-[10px] text-[#1ed760] mt-2 font-bold uppercase tracking-wider">Recently Added</p>
                      </div>
                    </div>
                  ))
                )}

                {displaySongs.length > 0 && (
                  <div className="p-4 text-center bg-neutral-950 border-t border-neutral-800/50">
                    <p className="text-xs text-neutral-500 font-medium">You're all caught up!</p>
                  </div>
                )}

              </div>
            </div>
          )}
        </div>

        {/* PROFILE ICON CONTROLLER */}
        <button 
          type="button"
          onClick={() => { if (closeSidebar) closeSidebar(); navigateTo(user ? '/account' : '/login'); }}
          className="focus:outline-none transition transform hover:scale-105 cursor-pointer"
        >
          {user ? (
            userProfile?.avatarUrl ? (
              <img src={userProfile.avatarUrl} alt="Profile" className="w-7 h-7 md:w-9 md:h-9 rounded-full object-cover border border-neutral-700" />
            ) : (
              <div className="w-7 h-7 md:w-9 md:h-9 bg-[#1ed760] text-black rounded-full flex items-center justify-center font-bold text-xs md:text-sm shadow-[0_0_10px_rgba(30,215,96,0.3)]">
                {userProfile?.name ? userProfile.name[0].toUpperCase() : (user.username ? user.username[0].toUpperCase() : 'U')}
              </div>
            )
          ) : (
            <div className="w-7 h-7 md:w-9 md:h-9 bg-neutral-800 text-neutral-400 rounded-full flex items-center justify-center border border-neutral-700 hover:text-white hover:border-neutral-500">
              <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
          )}
        </button>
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
  
    </nav>
  );
};

export default Navbar;