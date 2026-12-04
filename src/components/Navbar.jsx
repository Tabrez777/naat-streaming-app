import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchBar from './SearchBar';
import TezLogo from './TezLogo';
import { formatRelativeTime, parseTimestamp } from '../data/siteUpdates';

const LoginModal = lazy(() => import('./LoginModel'));
const SignupModal = lazy(() => import('./SignUpModel'));
const Account = lazy(() => import('./Account'));

const READ_IDS_KEY = 'tez_read_notification_ids';
const READ_BEFORE_KEY = 'tez_notif_read_before';

function loadReadIds() {
  try {
    const raw = localStorage.getItem(READ_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadReadBefore() {
  try {
    const raw = localStorage.getItem(READ_BEFORE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

const CHANGE_TYPE_STYLES = {
  feature: {
    badge: 'New Feature',
    pillClass: 'bg-[#1ed760]/15 text-[#1ed760] border-[#1ed760]/30',
    iconBg: 'bg-[#1ed760]/15 text-[#1ed760]',
  },
  improvement: {
    badge: 'Site Update',
    pillClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    iconBg: 'bg-sky-500/15 text-sky-400',
  },
  fix: {
    badge: 'Fix',
    pillClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    iconBg: 'bg-amber-500/15 text-amber-400',
  },
  announcement: {
    badge: 'Announcement',
    pillClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    iconBg: 'bg-purple-500/15 text-purple-400',
  },
};

const CATEGORY_BADGES = {
  naat: {
    label: 'NAAT',
    className: 'bg-[#1ed760]/15 text-[#1ed760] border-[#1ed760]/30',
  },
  qawwali: {
    label: 'QAWWALI',
    className: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  },
  tilawat: {
    label: 'TILAWAT',
    className: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
};

const Navbar = ({
  user,
  onLogin,
  onLogout,
  toggleSidebar,
  onAdminClick,
  userProfile,
  songs = [],
  siteUpdates = [],
  onPlay,
  closeSidebar,
  onSearchFocus,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const navigateTo = (path) => navigate(path);

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifFilter, setNotifFilter] = useState('all'); // 'all' | 'uploads' | 'site'
  const [readIds, setReadIds] = useState(loadReadIds);
  const [readBeforeTs, setReadBeforeTs] = useState(loadReadBefore);

  const isAuthViewOpen =
    currentPath === '/login' || currentPath === '/signup' || currentPath === '/account';

  const notificationRef = useRef(null);

  const uploadNotifications = useMemo(() => {
    const sortedSongs = [...songs]
      .filter((s) => s?.id)
      .sort((a, b) => parseTimestamp(b.createdAt) - parseTimestamp(a.createdAt))
      .slice(0, 15);

    return sortedSongs.map((song) => ({
      id: `song-${song.id}`,
      kind: 'upload',
      category: (song.category || 'naat').toLowerCase(),
      title: song.title || 'Untitled Track',
      subtitle: song.artist || 'Unknown Artist',
      coverUrl: song.coverUrl || '',
      createdAt: song.createdAt,
      timestamp: parseTimestamp(song.createdAt),
      song,
    }));
  }, [songs]);

  const siteNotifications = useMemo(() => {
    return [...siteUpdates]
      .filter((u) => u?.id)
      .sort((a, b) => parseTimestamp(b.createdAt) - parseTimestamp(a.createdAt))
      .slice(0, 12)
      .map((update) => ({
        id: `site-${update.id}`,
        kind: 'site',
        changeType: (update.changeType || 'improvement').toLowerCase(),
        title: update.title || 'Site Update',
        description: update.description || '',
        actionPath: update.actionPath || '',
        actionLabel: update.actionLabel || '',
        createdAt: update.createdAt,
        timestamp: parseTimestamp(update.createdAt),
      }));
  }, [siteUpdates]);

  const allNotifications = useMemo(() => {
    return [...uploadNotifications, ...siteNotifications].sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      if (a.kind !== b.kind) return a.kind === 'site' ? -1 : 1;
      return 0;
    });
  }, [uploadNotifications, siteNotifications]);

  const readIdsSet = useMemo(() => new Set(readIds), [readIds]);

  const unreadIdsSet = useMemo(() => {
    const unread = new Set();
    allNotifications.forEach((item, index) => {
      if (readIdsSet.has(item.id)) return;
      if (readBeforeTs > 0) {
        if (item.timestamp > readBeforeTs) {
          unread.add(item.id);
        }
      } else if (index < 4) {
        unread.add(item.id);
      }
    });
    return unread;
  }, [allNotifications, readIdsSet, readBeforeTs]);

  const unreadCount = unreadIdsSet.size;

  const filteredNotifications = useMemo(() => {
    if (notifFilter === 'uploads') return uploadNotifications;
    if (notifFilter === 'site') return siteNotifications;
    return allNotifications;
  }, [notifFilter, uploadNotifications, siteNotifications, allNotifications]);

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

  const persistReadIds = (nextList) => {
    const trimmed = nextList.slice(-100);
    setReadIds(trimmed);
    try {
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage errors
    }
  };

  const markItemAsRead = (id) => {
    if (!id || readIdsSet.has(id)) return;
    persistReadIds([...readIds, id]);
  };

  const handleOpenNotifications = () => {
    if (closeSidebar) closeSidebar();
    setShowNotifications((prev) => !prev);
  };

  const handleMarkAllAsRead = () => {
    const maxTs = allNotifications.reduce((max, item) => Math.max(max, item.timestamp || 0), 0);
    const nextReadBefore = Math.max(Date.now(), maxTs);
    setReadBeforeTs(nextReadBefore);
    const mergedIds = Array.from(new Set([...readIds, ...allNotifications.map((n) => n.id)]));
    persistReadIds(mergedIds);
    try {
      localStorage.setItem(READ_BEFORE_KEY, String(nextReadBefore));
    } catch {
      // Ignore storage errors
    }
  };

  const handleNotificationClick = (item) => {
    markItemAsRead(item.id);
    if (item.kind === 'upload' && item.song) {
      if (onPlay) onPlay(item.song);
      setShowNotifications(false);
      return;
    }
    if (item.kind === 'site' && item.actionPath) {
      navigateTo(item.actionPath);
      setShowNotifications(false);
    }
  };

  const handleAuthSuccess = (userData) => {
    onLogin(userData);
    navigateTo('/');
  };

  const displayUserName = userProfile?.name || user?.name || user?.username || 'U';
  const displayAvatar = userProfile?.avatarUrl || user?.avatarUrl || '';

  return (
    <header
      className="w-full flex flex-wrap justify-between items-center py-1.5 px-3 md:py-3 md:px-6 text-[var(--text-primary)] bg-[var(--bg-app)] gap-y-1.5 md:gap-y-0 transition-colors duration-200"
      style={{ borderBottom: '1px solid var(--border-subtle)' }}
    >
      {/* 🍔 Left Side Group */}
      <div className="flex items-center gap-2.5 sm:gap-3 md:gap-4 order-1">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Open menu"
          className="text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] p-2 rounded-full transition duration-200 focus:outline-none md:hidden cursor-pointer"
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
      <div className="flex items-center gap-1.5 sm:gap-2.5 md:gap-4 shrink-0 relative order-2 md:order-3 z-[9999]">
        {/* NOTIFICATION WRAPPER */}
        <div ref={notificationRef} className="relative">
          <button
            type="button"
            onClick={handleOpenNotifications}
            className={`relative min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer transition duration-200 focus:outline-none p-2 rounded-full ${
              showNotifications
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : 'Notifications'
            }
            aria-expanded={showNotifications}
          >
            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-extrabold rounded-full border-2 border-[var(--bg-app)] flex items-center justify-center leading-none shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* 📱 Mobile Backdrop */}
          {showNotifications && (
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[9998] sm:hidden"
              onClick={() => setShowNotifications(false)}
              aria-hidden="true"
            />
          )}

          {/* 📋 FULLY RESPONSIVE NOTIFICATION PANEL */}
          {showNotifications && (
            <div
              role="dialog"
              aria-label="Notifications panel"
              className="fixed left-2.5 right-2.5 top-[58px] max-h-[calc(100dvh-146px)] sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[400px] md:w-[440px] sm:max-h-[75dvh] flex flex-col bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-2xl z-[9999] overflow-hidden origin-top-right"
              style={{ boxShadow: 'var(--shadow-elevated)' }}
            >
              {/* Sticky Header */}
              <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-[var(--text-primary)] font-bold text-base sm:text-lg truncate">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#1ed760]/15 text-[#1ed760] shrink-0">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllAsRead}
                      className="text-xs text-[#1ed760] cursor-pointer hover:opacity-80 font-semibold transition-opacity px-2 py-1 rounded-lg hover:bg-[#1ed760]/10"
                    >
                      Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    aria-label="Close notifications"
                    className="sm:hidden p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-modal)] overflow-x-auto scrollbar-hide shrink-0">
                {[
                  { id: 'all', label: 'All', count: allNotifications.length },
                  { id: 'uploads', label: 'New Naats', count: uploadNotifications.length },
                  { id: 'site', label: 'Site Changes', count: siteNotifications.length },
                ].map((tab) => {
                  const active = notifFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setNotifFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-all flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#1ed760] text-black shadow-sm'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          active
                            ? 'bg-black/15 text-black'
                            : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Feed */}
              <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide flex flex-col bg-[var(--bg-modal)]">
                {filteredNotifications.length === 0 ? (
                  <div className="p-8 text-center text-[var(--text-secondary)]">
                    <p className="font-semibold text-[var(--text-primary)]">No updates yet</p>
                    <p className="text-xs mt-1">
                      {notifFilter === 'site'
                        ? 'Platform updates and announcements will appear here.'
                        : 'Newly uploaded Naats, Qawwalis, and Tilawats will appear here.'}
                    </p>
                  </div>
                ) : (
                  filteredNotifications.map((item) => {
                    const isUnread = unreadIdsSet.has(item.id);
                    const relTime = formatRelativeTime(item.createdAt);

                    if (item.kind === 'upload') {
                      const catStyle =
                        CATEGORY_BADGES[item.category] || CATEGORY_BADGES.naat;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNotificationClick(item)}
                          className={`w-full text-left p-3.5 sm:p-4 hover:bg-[var(--bg-elevated)] active:scale-[0.995] cursor-pointer transition-all border-b border-[var(--border-subtle)] flex items-start gap-3 sm:gap-3.5 group ${
                            isUnread ? 'bg-[#1ed760]/[0.04]' : ''
                          }`}
                        >
                          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[var(--bg-elevated)] overflow-hidden shrink-0 shadow-md group-hover:scale-105 transition-transform relative">
                            {item.coverUrl ? (
                              <img
                                src={item.coverUrl}
                                alt={item.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#1ed760]">
                                🎵
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <svg className="w-5 h-5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${catStyle.className}`}
                              >
                                New {catStyle.label}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  {relTime}
                                </span>
                                {isUnread && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-[#1ed760]"
                                    aria-label="Unread"
                                  />
                                )}
                              </div>
                            </div>

                            <p className="text-sm text-[var(--text-primary)] font-bold truncate mt-1.5 group-hover:text-[#1ed760] transition-colors">
                              {item.title}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                              by {item.subtitle} • Tap to play
                            </p>
                          </div>
                        </button>
                      );
                    }

                    const typeStyle =
                      CHANGE_TYPE_STYLES[item.changeType] || CHANGE_TYPE_STYLES.improvement;

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleNotificationClick(item)}
                        className={`w-full text-left p-3.5 sm:p-4 hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors border-b border-[var(--border-subtle)] flex items-start gap-3 sm:gap-3.5 ${
                          isUnread ? 'bg-sky-500/[0.04]' : ''
                        }`}
                      >
                        <div
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${typeStyle.iconBg}`}
                        >
                          {item.changeType === 'feature' ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                            </svg>
                          ) : item.changeType === 'fix' ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${typeStyle.pillClass}`}
                            >
                              {typeStyle.badge}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[11px] text-[var(--text-muted)]">
                                {relTime}
                              </span>
                              {isUnread && (
                                <span
                                  className="w-2 h-2 rounded-full bg-[#1ed760]"
                                  aria-label="Unread"
                                />
                              )}
                            </div>
                          </div>

                          <p className="text-sm text-[var(--text-primary)] font-bold mt-1.5 leading-snug">
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-3">
                              {item.description}
                            </p>
                          )}
                          {item.actionPath && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1ed760] mt-2">
                              {item.actionLabel || 'View change'} →
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2.5 text-center bg-[var(--bg-surface-solid)] border-t border-[var(--border-subtle)] shrink-0">
                <p className="text-[11px] text-[var(--text-muted)] font-medium">
                  {unreadCount === 0
                    ? "You're all caught up on Naats & site updates"
                    : 'Tap any notification to open or mark read'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* PROFILE / LOGIN CONTROLLER */}
        {user ? (
          <button
            type="button"
            onClick={() => {
              if (closeSidebar) closeSidebar();
              navigateTo('/account');
            }}
            className="focus:outline-none transition transform hover:scale-105 cursor-pointer shrink-0"
            aria-label="Account"
          >
            {displayAvatar ? (
              <img
                src={displayAvatar}
                alt="Profile"
                className="w-8 h-8 md:w-9 md:h-9 rounded-full object-cover border border-[var(--border-strong)]"
              />
            ) : (
              <div className="w-8 h-8 md:w-9 md:h-9 bg-[#1ed760] text-black rounded-full flex items-center justify-center font-bold text-xs md:text-sm shadow-[0_0_10px_rgba(30,215,96,0.3)]">
                {displayUserName[0].toUpperCase()}
              </div>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (closeSidebar) closeSidebar();
              navigateTo('/login');
            }}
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
            userProfile={userProfile}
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
