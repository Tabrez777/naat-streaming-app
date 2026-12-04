import { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { signOut } from 'firebase/auth';
import Navbar from './components/Navbar';
import Main from './components/Main';
import PlayBar from './components/PlayBar';
import Sidebar from './components/Sidebar';
import { TezLogoMark } from './components/TezLogo';
import {
  EQUALIZER_PRESET_OPTIONS,
  STREAMING_QUALITY_OPTIONS,
  useSettings,
} from './context/useSettings';
import { mergeSiteUpdates } from './data/siteUpdates';
import './index.css';

import { auth, db } from './firebase';
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  increment,
  query,
  orderBy,
  limit,
  startAfter,
  where,
  onSnapshot,
} from 'firebase/firestore';

const PlayPage = lazy(() => import('./components/PlayPage'));
const PlaylistView = lazy(() => import('./components/PlaylistView'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const ArtistView = lazy(() => import('./components/ArtistView'));
const SettingsView = lazy(() => import('./components/SettingsView'));

const INITIAL_SONG_BATCH = 20;
const SONG_PAGE_SIZE = 25;
const INITIAL_ARTIST_BATCH = 10;
const ARTIST_PAGE_SIZE = 15;

const mergeUniqueById = (existing, incoming) => {
  if (!incoming || incoming.length === 0) return existing;
  const seen = new Set(existing.map((item) => item.id));
  const additions = incoming.filter((item) => item?.id && !seen.has(item.id));
  return additions.length > 0 ? [...existing, ...additions] : existing;
};

const upsertNewestSongs = (existing, incomingNewest) => {
  if (!incomingNewest || incomingNewest.length === 0) return existing;
  const incomingMap = new Map(incomingNewest.map((item) => [item.id, item]));
  const existingIds = new Set(existing.map((item) => item.id));
  const newHead = incomingNewest.filter((item) => item?.id && !existingIds.has(item.id));
  const updatedExisting = existing.map((item) =>
    incomingMap.has(item.id) ? { ...item, ...incomingMap.get(item.id) } : item
  );
  return [...newHead, ...updatedExisting];
};

const sanitizeSongForHistory = (song) => {
  if (!song || !song.id || !song.coverUrl) return null;
  return {
    id: song.id,
    title: song.title || '',
    artist: song.artist || '',
    coverUrl: song.coverUrl || '',
    audioUrl: song.audioUrl || '',
    category: song.category || '',
    duration: song.duration || 0,
  };
};

const sanitizeHistoryList = (items) => {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of items) {
    const sanitized = sanitizeSongForHistory(item);
    if (sanitized && !seen.has(sanitized.id)) {
      seen.add(sanitized.id);
      clean.push(sanitized);
    }
  }
  return clean.slice(0, 15);
};

const getUserHistoryKey = (uid) => (uid ? `recentlyPlayed_${uid}` : null);
const getUserProfileKey = (uid) => (uid ? `tez_profile_${uid}` : null);

const loadLocalProfile = (uid) => {
  const key = getUserProfileKey(uid);
  if (!key) return {};
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const saveLocalProfile = (uid, profile) => {
  const key = getUserProfileKey(uid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {
    // Ignore storage failures
  }
};

const loadUserHistory = (userData) => {
  if (!userData?.uid) return [];
  if (Array.isArray(userData.recentlyPlayed) && userData.recentlyPlayed.length > 0) {
    const clean = sanitizeHistoryList(userData.recentlyPlayed);
    try {
      localStorage.setItem(getUserHistoryKey(userData.uid), JSON.stringify(clean));
    } catch {
      // Ignore storage failures
    }
    return clean;
  }

  try {
    const perUserSaved = localStorage.getItem(getUserHistoryKey(userData.uid));
    if (perUserSaved) {
      return sanitizeHistoryList(JSON.parse(perUserSaved));
    }
    const legacySaved = localStorage.getItem('recentlyPlayed');
    if (legacySaved) {
      const migrated = sanitizeHistoryList(JSON.parse(legacySaved));
      localStorage.setItem(getUserHistoryKey(userData.uid), JSON.stringify(migrated));
      localStorage.removeItem('recentlyPlayed');
      return migrated;
    }
  } catch {
    return [];
  }
  return [];
};

const RouteFallback = () => (
  <div className="flex-1 min-h-[60vh] flex items-center justify-center text-[var(--text-secondary)]">
    <div className="w-8 h-8 rounded-full border-2 border-[#1ed760] border-t-transparent animate-spin" />
  </div>
);

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings, hydrateUserSettings, setActiveUserUid } = useSettings();

  // ✨ PRO UI: TOAST SNACKBAR STATE & MAGIC OVERRIDE
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  useEffect(() => {
    window.alert = showToast;
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [showToast]);

  // --- CORE APP STATE ---
  const [playlists, setPlaylists] = useState([]);
  const [currentNaat, setCurrentNaat] = useState(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artists, setArtists] = useState([]);
  const [remoteSiteUpdates, setRemoteSiteUpdates] = useState([]);

  const siteUpdates = useMemo(
    () => mergeSiteUpdates(remoteSiteUpdates),
    [remoteSiteUpdates]
  );

  const activeTab = location.pathname.startsWith('/settings')
    ? 'Settings'
    : location.pathname === '/'
      ? 'Home'
      : '';

  const [loading, setLoading] = useState(() => {
    try {
      return Boolean(localStorage.getItem('userId'));
    } catch {
      return false;
    }
  });
  const [musicLoading, setMusicLoading] = useState(true);
  const [songs, setSongs] = useState([]);
  const [hasMoreSongs, setHasMoreSongs] = useState(false);
  const [hasMoreArtists, setHasMoreArtists] = useState(false);

  const lastSongDocRef = useRef(null);
  const hasMoreSongsRef = useRef(false);
  const loadingSongsRef = useRef(false);
  const allSongsLoadedRef = useRef(false);
  const inFlightSongsPromiseRef = useRef(null);

  const lastArtistDocRef = useRef(null);
  const hasMoreArtistsRef = useRef(false);
  const loadingArtistsRef = useRef(false);

  // --- AUDIO MASTER STATE (DUAL-SLOT FOR CROSSFADE + GAPLESS + EQ) ---
  const audioSlot0Ref = useRef(null);
  const audioSlot1Ref = useRef(null);
  const [activeSlot, setActiveSlot] = useState(0);
  const activeSlotRef = useRef(0);
  const [slotTracks, setSlotTracks] = useState([null, null]);
  const [corsBlockedUrls, setCorsBlockedUrls] = useState(() => new Set());
  const corsBlockedUrlsRef = useRef(new Set());

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const previousVolume = useRef(1);

  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const isRepeatingRef = useRef(isRepeating);
  const isPlayingRef = useRef(isPlaying);
  const settingsRef = useRef(settings);

  const crossfadeIntervalRef = useRef(null);
  const crossfadingRef = useRef(false);
  const skipNextAutoPlayRef = useRef(false);
  const pendingResumeRef = useRef({ time: 0, shouldPlay: false });
  const lastProgressRef = useRef({ trackId: null, time: 0 });
  const prevWantsCorsRef = useRef(settings.equalizerPreset !== 'flat');

  // Web Audio EQ + Compressor pipeline per <audio> element
  const audioContextRef = useRef(null);
  const mediaNodesMapRef = useRef(new WeakMap());

  const [userProfile, setUserProfile] = useState({
    name: '',
    avatarUrl: '',
  });

  // Listening history stays empty unless a logged-in user is authenticated
  const [recentlyPlayed, setRecentlyPlayed] = useState([]);
  const userRef = useRef(null);
  const recentlyPlayedRef = useRef([]);
  const lastRecordedNaatRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    recentlyPlayedRef.current = recentlyPlayed;
  }, [recentlyPlayed]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isRepeatingRef.current = isRepeating;
  }, [isRepeating]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    corsBlockedUrlsRef.current = corsBlockedUrls;
  }, [corsBlockedUrls]);

  const getSlotElement = useCallback((slotIndex) => {
    return slotIndex === 0 ? audioSlot0Ref.current : audioSlot1Ref.current;
  }, []);

  const getEffectiveVolume = useCallback(() => {
    if (isMutedRef.current) return 0;
    const base = volumeRef.current;
    return settingsRef.current.normalizeVolume ? Math.min(0.88, base * 0.88) : base;
  }, []);

  const currentQualityOption = useMemo(
    () =>
      STREAMING_QUALITY_OPTIONS.find((q) => q.id === settings.streamingQuality) ||
      STREAMING_QUALITY_OPTIONS[0],
    [settings.streamingQuality]
  );

  const currentEqPreset = useMemo(
    () =>
      EQUALIZER_PRESET_OPTIONS.find((p) => p.id === settings.equalizerPreset) ||
      EQUALIZER_PRESET_OPTIONS[0],
    [settings.equalizerPreset]
  );

  const ensureEqPipeline = useCallback((audioEl) => {
    if (!audioEl || !audioEl.crossOrigin) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      let chain = mediaNodesMapRef.current.get(audioEl);
      if (!chain) {
        const source = ctx.createMediaElementSource(audioEl);
        const low = ctx.createBiquadFilter();
        low.type = 'lowshelf';
        low.frequency.value = 120;

        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1000;
        mid.Q.value = 1.0;

        const high = ctx.createBiquadFilter();
        high.type = 'highshelf';
        high.frequency.value = 6000;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 24;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.18;

        source.connect(low);
        low.connect(mid);
        mid.connect(high);
        high.connect(compressor);
        compressor.connect(ctx.destination);

        chain = { low, mid, high, compressor };
        mediaNodesMapRef.current.set(audioEl, chain);
      }

      return chain;
    } catch {
      return null;
    }
  }, []);

  const applyEqToElement = useCallback(
    (audioEl) => {
      if (!audioEl || !audioEl.crossOrigin) return;
      const preset =
        EQUALIZER_PRESET_OPTIONS.find((p) => p.id === settingsRef.current.equalizerPreset) ||
        EQUALIZER_PRESET_OPTIONS[0];
      if (preset.id === 'flat' && !mediaNodesMapRef.current.has(audioEl)) return;

      const chain = ensureEqPipeline(audioEl);
      if (!chain || !audioContextRef.current) return;
      const now = audioContextRef.current.currentTime;
      chain.low.gain.setTargetAtTime(preset.bass, now, 0.03);
      chain.mid.gain.setTargetAtTime(preset.mid, now, 0.03);
      chain.high.gain.setTargetAtTime(preset.treble, now, 0.03);
      chain.compressor.ratio.setTargetAtTime(
        settingsRef.current.normalizeVolume ? 4 : 1,
        now,
        0.03
      );
    },
    [ensureEqPipeline]
  );

  // Sync EQ & effective volume live whenever settings/volume/mute change
  useEffect(() => {
    const wantsCors = settings.equalizerPreset !== 'flat';
    if (prevWantsCorsRef.current !== wantsCors) {
      prevWantsCorsRef.current = wantsCors;
      if (currentNaat && lastProgressRef.current.trackId === currentNaat.id) {
        pendingResumeRef.current = {
          time: lastProgressRef.current.time,
          shouldPlay: isPlayingRef.current,
        };
      }
    }

    const activeEl = getSlotElement(activeSlotRef.current);
    if (!activeEl) return;
    if (!crossfadingRef.current) {
      activeEl.volume = getEffectiveVolume();
    }
    if (wantsCors || mediaNodesMapRef.current.has(activeEl)) {
      applyEqToElement(activeEl);
    }
  }, [
    volume,
    isMuted,
    settings.normalizeVolume,
    settings.equalizerPreset,
    currentNaat,
    getEffectiveVolume,
    getSlotElement,
    applyEqToElement,
    currentEqPreset,
  ]);

  const cancelCrossfade = useCallback(() => {
    if (crossfadeIntervalRef.current) {
      clearInterval(crossfadeIntervalRef.current);
      crossfadeIntervalRef.current = null;
    }
    if (crossfadingRef.current) {
      crossfadingRef.current = false;
      const inactiveEl = getSlotElement(1 - activeSlotRef.current);
      if (inactiveEl) {
        inactiveEl.pause();
        inactiveEl.currentTime = 0;
        inactiveEl.volume = getEffectiveVolume();
      }
      const activeEl = getSlotElement(activeSlotRef.current);
      if (activeEl) {
        activeEl.volume = getEffectiveVolume();
      }
    }
  }, [getEffectiveVolume, getSlotElement]);

  useEffect(() => {
    return () => {
      if (crossfadeIntervalRef.current) {
        clearInterval(crossfadeIntervalRef.current);
      }
    };
  }, []);

  const toggleRepeat = () => setIsRepeating((prev) => !prev);
  const isOverlayRoute =
    location.pathname === '/login' ||
    location.pathname === '/signup' ||
    location.pathname === '/account' ||
    location.pathname === '/player';

  // Fetch initial artists
  useEffect(() => {
    const fetchInitialArtists = async () => {
      try {
        const artistQuery = query(collection(db, 'artists'), limit(INITIAL_ARTIST_BATCH));
        const snapshot = await getDocs(artistQuery);
        const artistData = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        lastArtistDocRef.current = snapshot.docs[snapshot.docs.length - 1] || null;
        const more = snapshot.docs.length === INITIAL_ARTIST_BATCH;
        hasMoreArtistsRef.current = more;
        setHasMoreArtists(more);
        setArtists(artistData);
      } catch (error) {
        console.error('Error fetching artists:', error);
      }
    };
    fetchInitialArtists();
  }, []);

  const loadMoreArtists = useCallback(async () => {
    if (!hasMoreArtistsRef.current || loadingArtistsRef.current || !lastArtistDocRef.current) return;
    loadingArtistsRef.current = true;
    try {
      const nextQuery = query(
        collection(db, 'artists'),
        startAfter(lastArtistDocRef.current),
        limit(ARTIST_PAGE_SIZE)
      );
      const snapshot = await getDocs(nextQuery);
      const nextArtists = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      lastArtistDocRef.current = snapshot.docs[snapshot.docs.length - 1] || lastArtistDocRef.current;
      const more = snapshot.docs.length === ARTIST_PAGE_SIZE;
      hasMoreArtistsRef.current = more;
      setHasMoreArtists(more);
      setArtists((prev) => mergeUniqueById(prev, nextArtists));
    } catch (error) {
      console.error('Error loading more artists:', error);
    } finally {
      loadingArtistsRef.current = false;
    }
  }, []);

  const ensureAllArtistsLoaded = useCallback(async () => {
    while (hasMoreArtistsRef.current && lastArtistDocRef.current && !loadingArtistsRef.current) {
      await loadMoreArtists();
    }
  }, [loadMoreArtists]);

  const handleAddNewSong = async (newSongData) => {
    try {
      const isDuplicate = songs.some(
        (song) =>
          song.title?.trim().toLowerCase() === newSongData.title?.trim().toLowerCase() &&
          song.category === newSongData.category
      );

      if (isDuplicate) {
        showToast('Wait! This track has already been uploaded.');
        return;
      }

      const createdAt = new Date();
      const songsCollectionRef = collection(db, 'songs');
      const docRef = await addDoc(songsCollectionRef, {
        ...newSongData,
        playCount: 0,
        createdAt,
      });

      const newSong = { id: docRef.id, ...newSongData, playCount: 0, createdAt };
      setSongs((prevSongs) => upsertNewestSongs(prevSongs, [newSong]));
      showToast('Track uploaded successfully! 🎵');
    } catch (error) {
      console.error('Error adding track: ', error);
      showToast('Uh oh! Failed to upload.');
    }
  };

  // Initial songs batch + live newest songs listener for real-time notifications
  useEffect(() => {
    const fetchInitialMusicData = async () => {
      try {
        const songsQuery = query(
          collection(db, 'songs'),
          orderBy('createdAt', 'desc'),
          limit(INITIAL_SONG_BATCH)
        );
        const initialSnapshot = await getDocs(songsQuery);
        let songsList = initialSnapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        lastSongDocRef.current = initialSnapshot.docs[initialSnapshot.docs.length - 1] || null;

        const hasMore = initialSnapshot.docs.length === INITIAL_SONG_BATCH;
        hasMoreSongsRef.current = hasMore;
        allSongsLoadedRef.current = !hasMore;
        setHasMoreSongs(hasMore);

        if (hasMore) {
          const categoryChecks = ['naat', 'qawwali', 'tilawat'].filter((cat) => {
            if (cat === 'naat') {
              return songsList.filter((s) => s.category?.toLowerCase() === 'naat' || !s.category).length < 4;
            }
            return songsList.filter((s) => s.category?.toLowerCase() === cat).length < 4;
          });
          if (categoryChecks.length > 0) {
            const fallbackSnapshots = await Promise.all(
              categoryChecks.map((cat) =>
                getDocs(query(collection(db, 'songs'), where('category', '==', cat), limit(7)))
              )
            );
            for (const snap of fallbackSnapshots) {
              const extra = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
              songsList = mergeUniqueById(songsList, extra);
            }
          }
        }

        setSongs((prev) => upsertNewestSongs(prev, songsList));
      } catch (error) {
        console.error('Error fetching music data:', error);
      } finally {
        setMusicLoading(false);
      }
    };
    fetchInitialMusicData();

    const liveSongsQuery = query(
      collection(db, 'songs'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsubscribeSongs = onSnapshot(
      liveSongsQuery,
      (snapshot) => {
        const newest = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        if (newest.length > 0) {
          setSongs((prev) => upsertNewestSongs(prev, newest));
        }
      },
      (err) => {
        console.error('Live songs listener error:', err);
      }
    );

    const liveSiteUpdatesQuery = query(
      collection(db, 'site_updates'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsubscribeUpdates = onSnapshot(
      liveSiteUpdatesQuery,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        setRemoteSiteUpdates(items);
      },
      (err) => {
        console.error('Live site updates listener error:', err);
      }
    );

    return () => {
      unsubscribeSongs();
      unsubscribeUpdates();
    };
  }, []);

  const loadMoreSongs = useCallback(async () => {
    if (!hasMoreSongsRef.current || !lastSongDocRef.current) return;
    if (loadingSongsRef.current && inFlightSongsPromiseRef.current) {
      return inFlightSongsPromiseRef.current;
    }

    loadingSongsRef.current = true;
    const promise = (async () => {
      try {
        const nextQuery = query(
          collection(db, 'songs'),
          orderBy('createdAt', 'desc'),
          startAfter(lastSongDocRef.current),
          limit(SONG_PAGE_SIZE)
        );
        const nextSnapshot = await getDocs(nextQuery);
        const nextSongs = nextSnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        lastSongDocRef.current = nextSnapshot.docs[nextSnapshot.docs.length - 1] || lastSongDocRef.current;
        const more = nextSnapshot.docs.length === SONG_PAGE_SIZE;
        hasMoreSongsRef.current = more;
        if (!more) allSongsLoadedRef.current = true;
        setHasMoreSongs(more);
        setSongs((prev) => mergeUniqueById(prev, nextSongs));
      } catch (error) {
        console.error('Error loading more songs:', error);
      } finally {
        loadingSongsRef.current = false;
        inFlightSongsPromiseRef.current = null;
      }
    })();

    inFlightSongsPromiseRef.current = promise;
    return promise;
  }, []);

  const ensureAllSongsLoaded = useCallback(async () => {
    if (inFlightSongsPromiseRef.current) {
      await inFlightSongsPromiseRef.current;
    }
    if (allSongsLoadedRef.current || !hasMoreSongsRef.current || loadingSongsRef.current) return;

    loadingSongsRef.current = true;
    const promise = (async () => {
      try {
        let currentCursor = lastSongDocRef.current;
        let more = hasMoreSongsRef.current;
        const collected = [];

        while (more && currentCursor) {
          const batchQuery = query(
            collection(db, 'songs'),
            orderBy('createdAt', 'desc'),
            startAfter(currentCursor),
            limit(50)
          );
          const batchSnap = await getDocs(batchQuery);
          batchSnap.docs.forEach((docSnap) => collected.push({ id: docSnap.id, ...docSnap.data() }));
          currentCursor = batchSnap.docs[batchSnap.docs.length - 1] || currentCursor;
          more = batchSnap.docs.length === 50;
        }

        lastSongDocRef.current = currentCursor;
        hasMoreSongsRef.current = false;
        allSongsLoadedRef.current = true;
        setHasMoreSongs(false);
        if (collected.length > 0) {
          setSongs((prev) => mergeUniqueById(prev, collected));
        }
      } catch (error) {
        console.error('Error loading full catalog:', error);
      } finally {
        loadingSongsRef.current = false;
        inFlightSongsPromiseRef.current = null;
      }
    })();

    inFlightSongsPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    let playTimer;
    if (isPlaying && currentNaat && !settings.privateSession) {
      playTimer = setTimeout(async () => {
        try {
          const trackRef = doc(db, 'songs', currentNaat.id);
          await updateDoc(trackRef, { playCount: increment(1) });
        } catch (error) {
          console.error('Failed to update play count:', error);
        }
      }, 30000);
    }
    return () => clearTimeout(playTimer);
  }, [currentNaat, isPlaying, settings.privateSession]);

  useEffect(() => {
    const checkPersistentSession = async () => {
      let savedUserId;
      try {
        savedUserId = localStorage.getItem('userId');
      } catch {
        savedUserId = null;
      }

      if (savedUserId) {
        try {
          const docRef = doc(db, 'users', savedUserId);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const userData = docSnap.data();
            const localProf = loadLocalProfile(savedUserId);
            const resolvedName =
              userData.name || localProf.name || userData.username || userData.email?.split('@')[0] || '';
            const resolvedAvatar = userData.avatarUrl || localProf.avatarUrl || '';
            const mergedUser = {
              ...userData,
              uid: userData.uid || savedUserId,
              name: resolvedName,
              username: userData.username || resolvedName,
              avatarUrl: resolvedAvatar,
            };

            userRef.current = mergedUser;
            setUser(mergedUser);
            setPlaylists(mergedUser.playlists || []);
            setUserProfile({
              name: resolvedName,
              avatarUrl: resolvedAvatar,
            });
            hydrateUserSettings(mergedUser);
            const restoredHistory = loadUserHistory(mergedUser);
            recentlyPlayedRef.current = restoredHistory;
            setRecentlyPlayed(restoredHistory);
          } else {
            localStorage.removeItem('userId');
          }
        } catch (error) {
          console.error('Firebase auto-login error:', error);
        }
      }
      setLoading(false);
    };

    checkPersistentSession();
  }, [hydrateUserSettings]);

  const getActiveQueue = useCallback(() => {
    if (selectedPlaylist) {
      const playlist = playlists.find((p) => p.id === selectedPlaylist.id);
      return playlist?.songs || [];
    }
    if (selectedArtist) return songs.filter((s) => s.artist === selectedArtist.name);
    if (currentNaat && currentNaat.category) {
      const categorySongs = songs.filter((s) => s.category === currentNaat.category);
      if (currentNaat.category === 'tilawat') return [...categorySongs].reverse();
      return categorySongs;
    }
    return songs;
  }, [selectedPlaylist, playlists, selectedArtist, songs, currentNaat]);

  const getNextTrack = useCallback(() => {
    if (!currentNaat) return null;
    const queue = getActiveQueue();
    if (queue.length === 0) return null;
    const currentIndex = queue.findIndex((s) => s.id === currentNaat.id);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % queue.length;
    return queue[nextIndex] || null;
  }, [currentNaat, getActiveQueue]);

  // Preload next track on inactive slot when Gapless Playback is enabled (and not in Data Saver)
  useEffect(() => {
    if (!currentNaat || crossfadingRef.current) return;
    const inactiveIndex = 1 - activeSlot;
    const shouldPreload =
      settings.gaplessPlayback && settings.autoplay && settings.streamingQuality !== 'low';
    const nextTrack = shouldPreload ? getNextTrack() : null;
    const nextPreloadTrack =
      nextTrack && nextTrack.id !== currentNaat.id ? nextTrack : null;

    setSlotTracks((prev) => {
      if (prev[inactiveIndex]?.id === nextPreloadTrack?.id && prev[inactiveIndex]?.audioUrl === nextPreloadTrack?.audioUrl) {
        return prev;
      }
      const next = [...prev];
      next[inactiveIndex] = nextPreloadTrack;
      return next;
    });
  }, [
    currentNaat,
    activeSlot,
    settings.gaplessPlayback,
    settings.autoplay,
    settings.streamingQuality,
    getNextTrack,
  ]);

  const recordHistoryForTrack = useCallback((track) => {
    const activeUser = userRef.current;
    if (!activeUser?.uid || settingsRef.current.privateSession || lastRecordedNaatRef.current === track) {
      return;
    }
    lastRecordedNaatRef.current = track;
    const cleanTrack = sanitizeSongForHistory(track);
    if (!cleanTrack) return;

    const filtered = recentlyPlayedRef.current.filter((song) => song.id !== cleanTrack.id);
    const updated = [cleanTrack, ...filtered].slice(0, 15);
    recentlyPlayedRef.current = updated;
    setRecentlyPlayed(updated);

    try {
      const storageKey = getUserHistoryKey(activeUser.uid);
      if (storageKey) {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      }
    } catch {
      // Ignore storage failures
    }

    updateDoc(doc(db, 'users', activeUser.uid), { recentlyPlayed: updated }).catch((err) => {
      console.error('Failed to sync listening history:', err);
    });
  }, []);

  const selectTrack = useCallback(
    (track, { preserveCrossfade = false } = {}) => {
      if (!track) return;
      if (!preserveCrossfade) {
        cancelCrossfade();
      }
      setCurrentNaat(track);
    },
    [cancelCrossfade]
  );

  // Trigger playback whenever currentNaat changes (unless crossfade already started incoming slot)
  useEffect(() => {
    if (!currentNaat) return;
    recordHistoryForTrack(currentNaat);

    if (skipNextAutoPlayRef.current) {
      skipNextAutoPlayRef.current = false;
      return;
    }

    const slot = activeSlotRef.current;
    const inactiveEl = getSlotElement(1 - slot);
    if (inactiveEl && !crossfadingRef.current) {
      inactiveEl.pause();
      inactiveEl.currentTime = 0;
    }

    setSlotTracks((prev) => {
      const next = [...prev];
      next[slot] = currentNaat;
      return next;
    });

    const timer = setTimeout(() => {
      const el = getSlotElement(activeSlotRef.current);
      if (!el) return;
      el.volume = getEffectiveVolume();
      if (settingsRef.current.equalizerPreset !== 'flat') {
        applyEqToElement(el);
      }
      const playPromise = el.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch((error) => {
            if (error.name !== 'AbortError') {
              console.error('Playback blocked:', error);
              setIsPlaying(false);
            }
          });
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [currentNaat, recordHistoryForTrack, getSlotElement, getEffectiveVolume, applyEqToElement]);

  // Redirect unauthenticated users away from account-only page without blocking the rest of the website
  useEffect(() => {
    if (!loading && !user && location.pathname === '/account') {
      navigate('/login', { replace: true });
    }
  }, [user, loading, location.pathname, navigate]);

  const startCrossfade = useCallback(
    (nextTrack, crossfadeSeconds) => {
      if (!nextTrack?.audioUrl || crossfadingRef.current) return;
      const outgoingSlot = activeSlotRef.current;
      const incomingSlot = 1 - outgoingSlot;
      const outgoingEl = getSlotElement(outgoingSlot);
      const incomingEl = getSlotElement(incomingSlot);
      if (!outgoingEl || !incomingEl) return;

      crossfadingRef.current = true;
      activeSlotRef.current = incomingSlot;
      setActiveSlot(incomingSlot);

      setSlotTracks((prev) => {
        const next = [...prev];
        next[incomingSlot] = nextTrack;
        return next;
      });

      skipNextAutoPlayRef.current = true;
      setCurrentNaat(nextTrack);

      const fadeDurationMs = Math.max(500, crossfadeSeconds * 1000);
      const startTime = performance.now();

      setTimeout(() => {
        const activeIncoming = getSlotElement(incomingSlot);
        if (!activeIncoming) {
          crossfadingRef.current = false;
          return;
        }
        activeIncoming.currentTime = 0;
        activeIncoming.volume = 0;
        if (settingsRef.current.equalizerPreset !== 'flat') {
          applyEqToElement(activeIncoming);
        }
        activeIncoming
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {});

        crossfadeIntervalRef.current = setInterval(() => {
          const elapsed = performance.now() - startTime;
          const progress = Math.min(1, elapsed / fadeDurationMs);
          const targetVol = getEffectiveVolume();

          outgoingEl.volume = Math.max(0, targetVol * (1 - progress));
          activeIncoming.volume = Math.min(1, targetVol * progress);

          if (progress >= 1) {
            clearInterval(crossfadeIntervalRef.current);
            crossfadeIntervalRef.current = null;
            outgoingEl.pause();
            outgoingEl.currentTime = 0;
            outgoingEl.volume = targetVol;
            activeIncoming.volume = targetVol;
            crossfadingRef.current = false;
          }
        }, 50);
      }, 20);
    },
    [getSlotElement, getEffectiveVolume, applyEqToElement]
  );

  const togglePlay = () => {
    const activeEl = getSlotElement(activeSlotRef.current);
    if (!activeEl) return;
    if (isPlaying) {
      cancelCrossfade();
      activeEl.pause();
      setIsPlaying(false);
    } else {
      if (settingsRef.current.equalizerPreset !== 'flat') {
        applyEqToElement(activeEl);
      }
      activeEl
        .play()
        .then(() => setIsPlaying(true))
        .catch((e) => console.log(e));
    }
  };

  const handleSeek = (newTime) => {
    const activeEl = getSlotElement(activeSlotRef.current);
    if (activeEl) activeEl.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (newVolume) => {
    setVolume(newVolume);
    if (newVolume === 0) setIsMuted(true);
    else if (isMuted) setIsMuted(false);
  };

  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      setVolume(previousVolume.current || 1);
    } else {
      setIsMuted(true);
      previousVolume.current = volume;
      setVolume(0);
    }
  };

  const playNext = useCallback(() => {
    if (!currentNaat) return;
    const queue = getActiveQueue();
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex((s) => s.id === currentNaat.id);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % queue.length;
    const nextTrack = queue[nextIndex];
    if (!nextTrack) return;

    cancelCrossfade();

    // If Gapless Playback preloaded this exact track in the inactive slot, swap immediately!
    const inactiveSlot = 1 - activeSlotRef.current;
    const preloadedTrack = slotTracks[inactiveSlot];
    const inactiveEl = getSlotElement(inactiveSlot);
    if (
      settingsRef.current.gaplessPlayback &&
      preloadedTrack?.id === nextTrack.id &&
      inactiveEl &&
      inactiveEl.readyState >= 2
    ) {
      const oldActiveEl = getSlotElement(activeSlotRef.current);
      if (oldActiveEl) {
        oldActiveEl.pause();
        oldActiveEl.currentTime = 0;
      }
      activeSlotRef.current = inactiveSlot;
      setActiveSlot(inactiveSlot);
      skipNextAutoPlayRef.current = true;
      setCurrentNaat(nextTrack);
      inactiveEl.currentTime = 0;
      inactiveEl.volume = getEffectiveVolume();
      if (settingsRef.current.equalizerPreset !== 'flat') {
        applyEqToElement(inactiveEl);
      }
      inactiveEl
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
      return;
    }

    setCurrentNaat(nextTrack);
  }, [
    currentNaat,
    getActiveQueue,
    cancelCrossfade,
    slotTracks,
    getSlotElement,
    getEffectiveVolume,
    applyEqToElement,
  ]);

  const playPrevious = () => {
    if (!currentNaat) return;
    const queue = getActiveQueue();
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex((s) => s.id === currentNaat.id);
    const previousIndex = currentIndex === -1 ? 0 : (currentIndex - 1 + queue.length) % queue.length;
    cancelCrossfade();
    setCurrentNaat(queue[previousIndex]);
  };

  const audioProps = {
    isPlaying,
    togglePlay,
    currentTime,
    duration,
    handleSeek,
    volume,
    isMuted,
    handleVolumeChange,
    toggleMute,
    toggleRepeat,
    isRepeating,
  };

  const handleLogin = (userData) => {
    const uid = userData.uid;
    const localProf = loadLocalProfile(uid);
    const resolvedName =
      userData.name || localProf.name || userData.username || userData.email?.split('@')[0] || '';
    const resolvedAvatar = userData.avatarUrl || localProf.avatarUrl || '';
    const mergedUser = {
      ...userData,
      name: resolvedName,
      username: userData.username || resolvedName,
      avatarUrl: resolvedAvatar,
    };

    userRef.current = mergedUser;
    setUser(mergedUser);
    setPlaylists(mergedUser.playlists || []);
    setUserProfile({
      name: resolvedName,
      avatarUrl: resolvedAvatar,
    });
    hydrateUserSettings(mergedUser);
    const restoredHistory = loadUserHistory(mergedUser);
    recentlyPlayedRef.current = restoredHistory;
    setRecentlyPlayed(restoredHistory);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('userId');
      localStorage.removeItem('recentlyPlayed');
    } catch {
      // Ignore storage failures
    }
    signOut(auth).catch(() => {});
    setActiveUserUid(null);
    userRef.current = null;
    lastRecordedNaatRef.current = null;
    recentlyPlayedRef.current = [];
    setUser(null);
    setPlaylists([]);
    setSelectedPlaylist(null);
    setRecentlyPlayed([]);
    setUserProfile({ name: '', avatarUrl: '' });
    showToast('Logged out of TEZ Music');
  };

  const handleUpdateProfile = async ({ name, avatarUrl }) => {
    const cleanName = (name || '').trim() || user?.username || 'Listener';
    const nextAvatar = avatarUrl || '';
    const nextProfile = { name: cleanName, avatarUrl: nextAvatar };

    setUserProfile(nextProfile);

    if (user?.uid) {
      saveLocalProfile(user.uid, nextProfile);
      const updatedUser = {
        ...user,
        name: cleanName,
        username: cleanName,
        avatarUrl: nextAvatar,
      };
      userRef.current = updatedUser;
      setUser(updatedUser);

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          name: cleanName,
          username: cleanName,
          avatarUrl: nextAvatar,
        });
        showToast('Profile updated successfully!');
      } catch (error) {
        console.error('Failed to update profile in Firestore:', error);
        showToast('Profile saved locally (sync pending).');
      }
    }
  };

  const handleSaveToPlaylist = async (playlistName, track) => {
    if (!user) return showToast('Please login to save tracks to playlists!');
    if (!track) return showToast('Please select and play a track before adding it to a playlist!');

    const existingPlaylist = playlists.find((p) => p.name === playlistName);
    let updatedPlaylists;

    if (!existingPlaylist) {
      const newPlaylist = {
        id: Date.now(),
        name: playlistName,
        songs: [track],
        trackCount: 1,
      };
      updatedPlaylists = [newPlaylist, ...playlists];
    } else {
      if ((existingPlaylist.songs || []).some((s) => s.title === track.title)) {
        showToast('This track is already in the playlist!');
        return;
      }
      updatedPlaylists = playlists.map((p) => {
        if (p.name === playlistName) {
          const updatedSongs = [...(p.songs || []), track];
          return { ...p, songs: updatedSongs, trackCount: updatedSongs.length };
        }
        return p;
      });
    }

    setPlaylists(updatedPlaylists);
    showToast(`Added to ${playlistName}! 🎵`);

    if (user && user.uid) {
      try {
        const userDocRef = doc(db, 'users', user.uid);
        await updateDoc(userDocRef, { playlists: updatedPlaylists });
      } catch (err) {
        console.error('Failed to sync structural playlist to Firebase:', err);
      }
    }
  };

  const handleLikeNaat = async (naat) => {
    if (!user) return showToast('Please login to like tracks!');

    let likedPlaylist = playlists.find((p) => p.name === 'Liked Music');
    let updatedPlaylists;

    if (!likedPlaylist) {
      likedPlaylist = { id: Date.now(), name: 'Liked Music', songs: [naat], trackCount: 1 };
      updatedPlaylists = [...playlists, likedPlaylist];
    } else {
      if (likedPlaylist.songs.some((s) => s.id === naat.id)) return;
      likedPlaylist = {
        ...likedPlaylist,
        songs: [...likedPlaylist.songs, naat],
        trackCount: likedPlaylist.songs.length + 1,
      };
      updatedPlaylists = playlists.map((p) => (p.name === 'Liked Music' ? likedPlaylist : p));
    }

    setPlaylists(updatedPlaylists);
    showToast('Added to your Liked Music! ❤️');
    const userDocRef = doc(db, 'users', user.uid);
    await updateDoc(userDocRef, { playlists: updatedPlaylists });
  };

  const handleUnlikeNaat = async (naat) => {
    if (!user) return;
    const likedPlaylistIndex = playlists.findIndex((p) => p.name === 'Liked Music');
    if (likedPlaylistIndex === -1) return;

    const likedPlaylist = { ...playlists[likedPlaylistIndex] };
    likedPlaylist.songs = likedPlaylist.songs.filter((s) => s.id !== naat.id);
    likedPlaylist.trackCount = likedPlaylist.songs.length;

    const updatedPlaylists = [...playlists];
    updatedPlaylists[likedPlaylistIndex] = likedPlaylist;

    setPlaylists(updatedPlaylists);
    showToast('Removed from Liked Music');
    const userDocRef = doc(db, 'users', user.uid);
    await updateDoc(userDocRef, { playlists: updatedPlaylists });
  };

  const handleSlotTimeUpdate = (slotIndex, event) => {
    if (slotIndex !== activeSlotRef.current) return;
    const el = event.currentTarget;
    const pos = el.currentTime || 0;
    setCurrentTime(pos);
    if (currentNaat?.id) {
      lastProgressRef.current = { trackId: currentNaat.id, time: pos };
    }

    const crossfadeSec = settingsRef.current.crossfade;
    if (
      crossfadeSec > 0 &&
      !isRepeatingRef.current &&
      settingsRef.current.autoplay &&
      !crossfadingRef.current &&
      !el.paused &&
      Number.isFinite(el.duration) &&
      el.duration > crossfadeSec + 1.5
    ) {
      const remaining = el.duration - el.currentTime;
      if (remaining > 0 && remaining <= crossfadeSec) {
        const queue = getActiveQueue();
        const nextTrack = getNextTrack();
        if (nextTrack && (queue.length > 1 || nextTrack.id !== currentNaat?.id)) {
          startCrossfade(nextTrack, crossfadeSec);
        }
      }
    }
  };

  const handleSlotLoadedMetadata = (slotIndex, event) => {
    const el = event.currentTarget;
    if (slotIndex === activeSlotRef.current) {
      setDuration(el.duration || 0);
      if (pendingResumeRef.current.time > 0) {
        el.currentTime = Math.min(pendingResumeRef.current.time, el.duration || pendingResumeRef.current.time);
        const shouldPlay = pendingResumeRef.current.shouldPlay;
        pendingResumeRef.current = { time: 0, shouldPlay: false };
        if (shouldPlay) {
          el.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }
    }
  };

  const handleSlotEnded = (slotIndex) => {
    if (slotIndex !== activeSlotRef.current || isRepeatingRef.current) return;
    if (crossfadingRef.current) return;
    if (settingsRef.current.autoplay) {
      playNext();
    } else {
      setIsPlaying(false);
    }
  };

  const handleSlotError = (slotIndex, track, usedCors) => {
    if (!track?.audioUrl || !usedCors) return;
    if (!corsBlockedUrlsRef.current.has(track.audioUrl)) {
      const el = getSlotElement(slotIndex);
      if (slotIndex === activeSlotRef.current && el) {
        pendingResumeRef.current = {
          time: el.currentTime || 0,
          shouldPlay: isPlayingRef.current,
        };
      }
      setCorsBlockedUrls((prev) => {
        const next = new Set(prev);
        next.add(track.audioUrl);
        return next;
      });
      if (settingsRef.current.equalizerPreset !== 'flat') {
        showToast('Playing external track directly (Equalizer limited by source CORS).');
      }
    }
  };

  const renderAudioSlot = (slotIndex) => {
    const track = slotTracks[slotIndex];
    const refObj = slotIndex === 0 ? audioSlot0Ref : audioSlot1Ref;
    const isActive = activeSlot === slotIndex;
    const wantsCors = settings.equalizerPreset !== 'flat';
    const allowCors = Boolean(
      wantsCors && track?.audioUrl && !corsBlockedUrls.has(track.audioUrl)
    );

    return (
      <audio
        key={`slot-${slotIndex}-${allowCors ? 'cors' : 'plain'}`}
        ref={refObj}
        src={track?.audioUrl || undefined}
        crossOrigin={allowCors ? 'anonymous' : undefined}
        preload={isActive ? audioPreloadFromOption(currentQualityOption, track) : 'auto'}
        loop={isActive && isRepeating}
        onEnded={() => handleSlotEnded(slotIndex)}
        onTimeUpdate={(e) => handleSlotTimeUpdate(slotIndex, e)}
        onLoadedMetadata={(e) => handleSlotLoadedMetadata(slotIndex, e)}
        onError={() => handleSlotError(slotIndex, track, allowCors)}
      />
    );
  };

  // ✨ PRO UI: ELITE LAUNCH LOADING SCREEN!
  if (loading) {
    return (
      <div className="h-[100dvh] w-screen bg-[var(--bg-app)] flex flex-col items-center justify-center text-[var(--text-primary)] gap-6">
        <div className="relative w-20 h-20 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-[#1ed760]/30 animate-ping"></div>
          <TezLogoMark
            className="w-16 h-16 rounded-2xl shadow-[0_0_25px_rgba(255,0,0,0.45)] z-10"
            title="TEZ Music Logo"
          />
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-2xl font-extrabold tracking-widest font-sans text-[var(--text-primary)]">TEZ MUSIC</span>
          <span className="text-xs text-[#1ed760] font-medium tracking-widest uppercase animate-pulse">Loading Experience...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] w-screen relative overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)] transition-colors duration-200">
      <Helmet>
        <title>TEZ Music — Listen to Naats, Qawwali &amp; Quran Tilawat Free Online</title>
        <meta
          name="description"
          content="Stream the best Naat-e-Paak, Naat Sharif, soulful Qawwali, Hamd, Manqabat, and Quran Tilawat MP3 online for free on TEZ Music. Listen anytime with no login required."
        />
        <meta property="og:site_name" content="TEZ Music" />
      </Helmet>

      {renderAudioSlot(0)}
      {renderAudioSlot(1)}

      {/* ✨ ADVANCED UI: GLOBAL FROSTED FLOATING TOAST SNACKBAR */}
      {toastMessage && (
        <div
          className="fixed bottom-24 right-4 md:right-8 z-[99999] bg-[var(--bg-modal)] backdrop-blur-2xl border border-[var(--border-strong)] text-[var(--text-primary)] px-5 py-3.5 rounded-2xl flex items-center gap-3 animate-bounce max-w-[90vw]"
          style={{ boxShadow: 'var(--shadow-elevated)' }}
        >
          <div className="w-7 h-7 rounded-full bg-[#1ed760] flex items-center justify-center text-black font-extrabold text-sm shrink-0 shadow-[0_0_12px_#1ed760]">
            ✓
          </div>
          <span className="text-sm font-semibold tracking-wide">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] ml-2 p-1 focus:outline-none font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* NAVBAR */}
      <Navbar
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
        userProfile={userProfile}
        toggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        closeSidebar={() => setIsSidebarOpen(false)}
        onAdminClick={() => {
          navigate('/admin');
        }}
        songs={songs}
        siteUpdates={siteUpdates}
        onPlay={(naat) => selectTrack(naat)}
        onSearchFocus={ensureAllSongsLoaded}
      />

      {/* MAIN CONTENT AREA */}
      <div className="flex flex-1 w-full overflow-hidden relative">
        <Sidebar
          isOpen={isSidebarOpen && !isOverlayRoute}
          onClose={() => setIsSidebarOpen(false)}
          playlists={playlists}
          setPlaylists={setPlaylists}
          activeTab={activeTab}
          setActiveTab={() => {}}
          onPlaylistSelect={(playlist) => setSelectedPlaylist(playlist)}
          user={user}
        />

        <div
          className="flex-1 overflow-y-auto overflow-x-hidden relative scroll-smooth"
          style={{ background: 'var(--bg-main)' }}
        >
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route
                path="/"
                element={
                  <Main
                    onPlay={(naat) => {
                      setIsSidebarOpen(false);
                      selectTrack(naat);
                      navigate('/player');
                    }}
                    songs={songs}
                    artists={artists}
                    onArtistClick={(artist) => {
                      setSelectedArtist(artist);
                      navigate(`/artist/${artist.id}`);
                    }}
                    recentlyPlayed={user ? recentlyPlayed : []}
                    isLoading={musicLoading}
                    hasMoreSongs={hasMoreSongs}
                    onLoadMoreSongs={loadMoreSongs}
                    hasMoreArtists={hasMoreArtists}
                    onLoadMoreArtists={loadMoreArtists}
                  />
                }
              />

              <Route
                path="/player"
                element={
                  <div className="fixed inset-0 z-[10002] bg-[var(--bg-app)]">
                    <PlayPage
                      naat={currentNaat}
                      user={user}
                      playPrevious={playPrevious}
                      playNext={playNext}
                      onClose={() => navigate('/')}
                      userPlaylists={playlists}
                      handleLikeNaat={handleLikeNaat}
                      handleUnlikeNaat={handleUnlikeNaat}
                      onSaveToPlaylist={(playlistName) => handleSaveToPlaylist(playlistName, currentNaat)}
                      {...audioProps}
                    />
                  </div>
                }
              />

              <Route
                path="/settings"
                element={
                  <SettingsView
                    user={user}
                    userProfile={userProfile}
                    onUpdateProfile={handleUpdateProfile}
                    onLogout={handleLogout}
                    onNotify={showToast}
                  />
                }
              />
              <Route
                path="/playlist/:id"
                element={
                  <PlaylistView
                    allPlaylists={playlists}
                    onPlay={(naat) => selectTrack(naat)}
                    onUnlike={handleUnlikeNaat}
                  />
                }
              />
              <Route
                path="/artist/:id"
                element={
                  <ArtistView
                    artists={artists}
                    songs={songs}
                    onPlay={(naat) => selectTrack(naat)}
                    onBack={() => navigate('/')}
                    ensureAllSongsLoaded={ensureAllSongsLoaded}
                    ensureAllArtistsLoaded={ensureAllArtistsLoaded}
                  />
                }
              />
              <Route
                path="/admin"
                element={
                  user?.email === 'mdtaffique@gmail.com' ? (
                    <AdminDashboard onAddSong={handleAddNewSong} onBack={() => navigate('/')} />
                  ) : (
                    <div className="p-10 text-[var(--text-primary)]">Access Denied</div>
                  )
                }
              />

              <Route
                path="/login"
                element={
                  <Main
                    onPlay={(naat) => {
                      setIsSidebarOpen(false);
                      selectTrack(naat);
                      navigate('/player');
                    }}
                    songs={songs}
                    artists={artists}
                    onArtistClick={(artist) => {
                      setSelectedArtist(artist);
                      navigate(`/artist/${artist.id}`);
                    }}
                    recentlyPlayed={user ? recentlyPlayed : []}
                    isLoading={musicLoading}
                    hasMoreSongs={hasMoreSongs}
                    onLoadMoreSongs={loadMoreSongs}
                    hasMoreArtists={hasMoreArtists}
                    onLoadMoreArtists={loadMoreArtists}
                  />
                }
              />
              <Route
                path="/signup"
                element={
                  <Main
                    onPlay={(naat) => {
                      setIsSidebarOpen(false);
                      selectTrack(naat);
                      navigate('/player');
                    }}
                    songs={songs}
                    artists={artists}
                    onArtistClick={(artist) => {
                      setSelectedArtist(artist);
                      navigate(`/artist/${artist.id}`);
                    }}
                    recentlyPlayed={user ? recentlyPlayed : []}
                    isLoading={musicLoading}
                    hasMoreSongs={hasMoreSongs}
                    onLoadMoreSongs={loadMoreSongs}
                    hasMoreArtists={hasMoreArtists}
                    onLoadMoreArtists={loadMoreArtists}
                  />
                }
              />
            </Routes>
          </Suspense>
        </div>
      </div>

      {/* BOTTOM PLAY BAR */}
      <PlayBar
        naat={currentNaat}
        isVisible={currentNaat !== null && location.pathname !== '/player'}
        onExpand={() => navigate('/player')}
        playNext={playNext}
        playPrevious={playPrevious}
        songs={songs}
        onPlay={(naat) => selectTrack(naat)}
        {...audioProps}
      />
    </div>
  );
}

function audioPreloadFromOption(qualityOption, track) {
  if (!track?.audioUrl) return 'none';
  return qualityOption?.preload || 'metadata';
}

export default App;
