import { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { signOut } from 'firebase/auth';
import Navbar from './components/Navbar';
import Main from './components/Main';
import PlayBar from './components/PlayBar';
import Sidebar from './components/Sidebar';
import { TezLogoMark } from './components/TezLogo';
import './index.css';

import { auth, db } from './firebase';
import { doc, getDoc, updateDoc, collection, addDoc, getDocs, increment, query, orderBy, limit, startAfter, where } from 'firebase/firestore';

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

  // ✨ PRO UI: TOAST SNACKBAR STATE & MAGIC OVERRIDE
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    window.alert = (msg) => {
      setToastMessage(msg);
      setTimeout(() => {
        setToastMessage(null);
      }, 3500);
    };
  }, []);

  // --- CORE APP STATE ---
  const [playlists, setPlaylists] = useState([]);
  const [currentNaat, setCurrentNaat] = useState(null);

  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artists, setArtists] = useState([]);

  const activeTab = location.pathname.startsWith('/settings') ? 'Settings' : (location.pathname === '/' ? 'Home' : '');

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

  // --- AUDIO MASTER STATE ---
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const previousVolume = useRef(1);
  const [userProfile, setUserProfile] = useState({
    name: "",
    avatarUrl: ""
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

  const toggleRepeat = () => setIsRepeating(!isRepeating);
  const isOverlayRoute = location.pathname === '/login' || location.pathname === '/signup' || location.pathname === '/account' || location.pathname === '/player';

  useEffect(() => {
    const fetchInitialArtists = async () => {
      try {
        const artistQuery = query(collection(db, "artists"), limit(INITIAL_ARTIST_BATCH));
        const snapshot = await getDocs(artistQuery);
        const artistData = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
        lastArtistDocRef.current = snapshot.docs[snapshot.docs.length - 1] || null;
        const more = snapshot.docs.length === INITIAL_ARTIST_BATCH;
        hasMoreArtistsRef.current = more;
        setHasMoreArtists(more);
        setArtists(artistData);
      } catch (error) {
        console.error("Error fetching artists:", error);
      }
    };
    fetchInitialArtists();
  }, []);

  const loadMoreArtists = useCallback(async () => {
    if (!hasMoreArtistsRef.current || loadingArtistsRef.current || !lastArtistDocRef.current) return;
    loadingArtistsRef.current = true;
    try {
      const nextQuery = query(
        collection(db, "artists"),
        startAfter(lastArtistDocRef.current),
        limit(ARTIST_PAGE_SIZE)
      );
      const snapshot = await getDocs(nextQuery);
      const nextArtists = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
      lastArtistDocRef.current = snapshot.docs[snapshot.docs.length - 1] || lastArtistDocRef.current;
      const more = snapshot.docs.length === ARTIST_PAGE_SIZE;
      hasMoreArtistsRef.current = more;
      setHasMoreArtists(more);
      setArtists(prev => mergeUniqueById(prev, nextArtists));
    } catch (error) {
      console.error("Error loading more artists:", error);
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
        alert("Wait! This track has already been uploaded.");
        return;
      }

      const songsCollectionRef = collection(db, "songs");
      const docRef = await addDoc(songsCollectionRef, {
        ...newSongData,
        playCount: 0,
        createdAt: new Date(),
      });

      const newSong = { id: docRef.id, ...newSongData };
      setSongs((prevSongs) => [newSong, ...prevSongs]);
      alert("Track uploaded successfully! 🎵");
    } catch (error) {
      console.error("Error adding track: ", error);
      alert("Uh oh! Failed to upload.");
    }
  };

  useEffect(() => {
    const fetchInitialMusicData = async () => {
      try {
        const songsQuery = query(
          collection(db, "songs"),
          orderBy("createdAt", "desc"),
          limit(INITIAL_SONG_BATCH)
        );
        const initialSnapshot = await getDocs(songsQuery);
        let songsList = initialSnapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
        lastSongDocRef.current = initialSnapshot.docs[initialSnapshot.docs.length - 1] || null;

        const hasMore = initialSnapshot.docs.length === INITIAL_SONG_BATCH;
        hasMoreSongsRef.current = hasMore;
        allSongsLoadedRef.current = !hasMore;
        setHasMoreSongs(hasMore);

        // If the newest batch doesn't contain enough preview tracks for a category,
        // fetch a small preview slice for missing categories only (single-field index).
        if (hasMore) {
          const categoryChecks = ['naat', 'qawwali', 'tilawat'].filter((cat) => {
            if (cat === 'naat') {
              return songsList.filter(s => s.category?.toLowerCase() === 'naat' || !s.category).length < 4;
            }
            return songsList.filter(s => s.category?.toLowerCase() === cat).length < 4;
          });
          if (categoryChecks.length > 0) {
            const fallbackSnapshots = await Promise.all(
              categoryChecks.map((cat) =>
                getDocs(query(collection(db, "songs"), where("category", "==", cat), limit(7)))
              )
            );
            for (const snap of fallbackSnapshots) {
              const extra = snap.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
              songsList = mergeUniqueById(songsList, extra);
            }
          }
        }

        setSongs(songsList);
      } catch (error) {
        console.error("Error fetching music data:", error);
      } finally {
        setMusicLoading(false);
      }
    };
    fetchInitialMusicData();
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
          collection(db, "songs"),
          orderBy("createdAt", "desc"),
          startAfter(lastSongDocRef.current),
          limit(SONG_PAGE_SIZE)
        );
        const nextSnapshot = await getDocs(nextQuery);
        const nextSongs = nextSnapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
        lastSongDocRef.current = nextSnapshot.docs[nextSnapshot.docs.length - 1] || lastSongDocRef.current;
        const more = nextSnapshot.docs.length === SONG_PAGE_SIZE;
        hasMoreSongsRef.current = more;
        if (!more) allSongsLoadedRef.current = true;
        setHasMoreSongs(more);
        setSongs(prev => mergeUniqueById(prev, nextSongs));
      } catch (error) {
        console.error("Error loading more songs:", error);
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
            collection(db, "songs"),
            orderBy("createdAt", "desc"),
            startAfter(currentCursor),
            limit(50)
          );
          const batchSnap = await getDocs(batchQuery);
          batchSnap.docs.forEach(docSnap => collected.push({ id: docSnap.id, ...docSnap.data() }));
          currentCursor = batchSnap.docs[batchSnap.docs.length - 1] || currentCursor;
          more = batchSnap.docs.length === 50;
        }

        lastSongDocRef.current = currentCursor;
        hasMoreSongsRef.current = false;
        allSongsLoadedRef.current = true;
        setHasMoreSongs(false);
        if (collected.length > 0) {
          setSongs(prev => mergeUniqueById(prev, collected));
        }
      } catch (error) {
        console.error("Error loading full catalog:", error);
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
    if (isPlaying && currentNaat) {
      playTimer = setTimeout(async () => {
        try {
          const trackRef = doc(db, "songs", currentNaat.id);
          await updateDoc(trackRef, { playCount: increment(1) });
        } catch (error) {
          console.error("Failed to update play count:", error);
        }
      }, 30000);
    }
    return () => clearTimeout(playTimer);
  }, [currentNaat, isPlaying]);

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
          const docRef = doc(db, "users", savedUserId);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const userData = docSnap.data();
            userRef.current = userData;
            setUser(userData);
            setPlaylists(userData.playlists || []);
            setUserProfile(prev => ({
              name: prev.name || userData.username || userData.email?.split('@')[0] || '',
              avatarUrl: prev.avatarUrl || '',
            }));
            const restoredHistory = loadUserHistory(userData);
            recentlyPlayedRef.current = restoredHistory;
            setRecentlyPlayed(restoredHistory);
          } else {
            localStorage.removeItem('userId');
          }
        } catch (error) {
          console.error("Firebase auto-login error:", error);
        }
      }
      setLoading(false);
    };

    checkPersistentSession();
  }, []);

  useEffect(() => {
    if (currentNaat && audioRef.current) {
      // Only persist listening history when user is logged in
      const activeUser = userRef.current;
      if (activeUser?.uid && lastRecordedNaatRef.current !== currentNaat) {
        lastRecordedNaatRef.current = currentNaat;
        const cleanTrack = sanitizeSongForHistory(currentNaat);
        if (cleanTrack) {
          const filtered = recentlyPlayedRef.current.filter(song => song.id !== cleanTrack.id);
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

          updateDoc(doc(db, "users", activeUser.uid), { recentlyPlayed: updated }).catch((err) => {
            console.error("Failed to sync listening history:", err);
          });
        }
      }

      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(error => {
            if (error.name !== "AbortError") {
              console.error("Playback blocked:", error);
              setIsPlaying(false);
            }
          });
      }
    }
  }, [currentNaat]);

  // Redirect unauthenticated users away from account-only page without blocking the rest of the website
  useEffect(() => {
    if (!loading && !user && location.pathname === '/account') {
      navigate('/login', { replace: true });
    }
  }, [user, loading, location.pathname, navigate]);

  const togglePlay = () => {
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => console.log(e));
    }
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (newTime) => {
    if (audioRef.current) audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (newVolume) => {
    setVolume(newVolume);
    if (audioRef.current) audioRef.current.volume = newVolume;
    if (newVolume === 0) setIsMuted(true);
    else if (isMuted) setIsMuted(false);
  };

  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      setVolume(previousVolume.current);
      if (audioRef.current) audioRef.current.volume = previousVolume.current;
    } else {
      setIsMuted(true);
      previousVolume.current = volume;
      setVolume(0);
      if (audioRef.current) audioRef.current.volume = 0;
    }
  };

  const audioProps = {
    isPlaying, togglePlay,
    currentTime, duration, handleSeek,
    volume, isMuted, handleVolumeChange, toggleMute, toggleRepeat, isRepeating
  };

  const handleLogin = (userData) => {
    userRef.current = userData;
    setUser(userData);
    setPlaylists(userData.playlists || []);
    setUserProfile({
      name: userData.username || userData.email?.split('@')[0] || '',
      avatarUrl: '',
    });
    const restoredHistory = loadUserHistory(userData);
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
    userRef.current = null;
    lastRecordedNaatRef.current = null;
    recentlyPlayedRef.current = [];
    setUser(null);
    setPlaylists([]);
    setSelectedPlaylist(null);
    setRecentlyPlayed([]);
    setUserProfile({ name: '', avatarUrl: '' });
  };

  const handleSaveToPlaylist = async (playlistName, track) => {
    if (!user) return alert("Please login to save tracks to playlists!");
    if (!track) return alert("Please select and play a track before adding it to a playlist!");

    const existingPlaylist = playlists.find(p => p.name === playlistName);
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
      if ((existingPlaylist.songs || []).some(s => s.title === track.title)) {
        alert("This track is already in the playlist!");
        return;
      }
      updatedPlaylists = playlists.map(p => {
        if (p.name === playlistName) {
          const updatedSongs = [...(p.songs || []), track];
          return { ...p, songs: updatedSongs, trackCount: updatedSongs.length };
        }
        return p;
      });
    }

    setPlaylists(updatedPlaylists);
    alert(`Added to ${playlistName}! 🎵`);

    if (user && user.uid) {
      try {
        const userDocRef = doc(db, "users", user.uid);
        await updateDoc(userDocRef, { playlists: updatedPlaylists });
      } catch (err) {
        console.error("Failed to sync structural playlist to Firebase:", err);
      }
    }
  };

  const getActiveQueue = () => {
    if (selectedPlaylist) {
      const playlist = playlists.find(p => p.id === selectedPlaylist.id);
      return playlist?.songs || [];
    }
    if (selectedArtist) return songs.filter(s => s.artist === selectedArtist.name);
    if (currentNaat && currentNaat.category) {
      const categorySongs = songs.filter(s => s.category === currentNaat.category);
      if (currentNaat.category === 'tilawat') return categorySongs.reverse();
      return categorySongs;
    }
    return songs;
  };

  const playNext = () => {
    if (!currentNaat) return;
    const queue = getActiveQueue();
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex(s => s.id === currentNaat.id);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % queue.length;
    setCurrentNaat(queue[nextIndex]);
  };

  const playPrevious = () => {
    if (!currentNaat) return;
    const queue = getActiveQueue();
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex(s => s.id === currentNaat.id);
    const previousIndex = currentIndex === -1 ? 0 : (currentIndex - 1 + queue.length) % queue.length;
    setCurrentNaat(queue[previousIndex]);
  };

  const handleLikeNaat = async (naat) => {
    if (!user) return alert("Please login to like tracks!");

    let likedPlaylist = playlists.find(p => p.name === "Liked Music");
    let updatedPlaylists;

    if (!likedPlaylist) {
      likedPlaylist = { id: Date.now(), name: "Liked Music", songs: [naat], trackCount: 1 };
      updatedPlaylists = [...playlists, likedPlaylist];
    } else {
      if (likedPlaylist.songs.some(s => s.id === naat.id)) return;
      likedPlaylist = {
        ...likedPlaylist,
        songs: [...likedPlaylist.songs, naat],
        trackCount: likedPlaylist.songs.length + 1,
      };
      updatedPlaylists = playlists.map(p => p.name === "Liked Music" ? likedPlaylist : p);
    }

    setPlaylists(updatedPlaylists);
    alert("Added to your Liked Music! ❤️");
    const userDocRef = doc(db, "users", user.uid);
    await updateDoc(userDocRef, { playlists: updatedPlaylists });
  };

  const handleUnlikeNaat = async (naat) => {
    if (!user) return;
    const likedPlaylistIndex = playlists.findIndex(p => p.name === "Liked Music");
    if (likedPlaylistIndex === -1) return;

    const likedPlaylist = { ...playlists[likedPlaylistIndex] };
    likedPlaylist.songs = likedPlaylist.songs.filter(s => s.id !== naat.id);
    likedPlaylist.trackCount = likedPlaylist.songs.length;

    const updatedPlaylists = [...playlists];
    updatedPlaylists[likedPlaylistIndex] = likedPlaylist;

    setPlaylists(updatedPlaylists);
    alert("Removed from Liked Music");
    const userDocRef = doc(db, "users", user.uid);
    await updateDoc(userDocRef, { playlists: updatedPlaylists });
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

      <audio
        ref={audioRef}
        src={currentNaat?.audioUrl}
        preload="metadata"
        loop={isRepeating}
        onEnded={() => !isRepeating && playNext()}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
      />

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
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] ml-2 p-1 focus:outline-none font-bold"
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
        toggleSidebar={() => setIsSidebarOpen(prev => !prev)}
        closeSidebar={() => setIsSidebarOpen(false)}
        onAdminClick={() => {
          navigate('/admin');
        }}
        songs={songs}
        onPlay={(naat) => setCurrentNaat(naat)}
        onSearchFocus={ensureAllSongsLoaded}
      />

      {/* MAIN CONTENT AREA */}
      <div className='flex flex-1 w-full overflow-hidden relative'>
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
              <Route path="/" element={
                <Main
                  onPlay={(naat) => { setIsSidebarOpen(false); setCurrentNaat(naat); navigate('/player'); }}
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
              } />

              <Route path="/player" element={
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
              } />

              <Route
                path="/settings"
                element={
                  <SettingsView
                    user={user}
                    userProfile={userProfile}
                    onUpdateProfile={setUserProfile}
                    onLogout={handleLogout}
                  />
                }
              />
              <Route path="/playlist/:id" element={<PlaylistView allPlaylists={playlists} onPlay={(naat) => setCurrentNaat(naat)} onUnlike={handleUnlikeNaat} />} />
              <Route path="/artist/:id" element={<ArtistView artists={artists} songs={songs} onPlay={(naat) => setCurrentNaat(naat)} onBack={() => navigate('/')} ensureAllSongsLoaded={ensureAllSongsLoaded} ensureAllArtistsLoaded={ensureAllArtistsLoaded} />} />
              <Route path="/admin" element={user?.email === "mdtaffique@gmail.com" ? <AdminDashboard onAddSong={handleAddNewSong} onBack={() => navigate('/')} /> : <div className="p-10 text-[var(--text-primary)]">Access Denied</div>} />

              <Route path="/login" element={
                <Main
                  onPlay={(naat) => { setIsSidebarOpen(false); setCurrentNaat(naat); navigate('/player'); }}
                  songs={songs}
                  artists={artists}
                  onArtistClick={(artist) => { setSelectedArtist(artist); navigate(`/artist/${artist.id}`); }}
                  recentlyPlayed={user ? recentlyPlayed : []}
                  isLoading={musicLoading}
                  hasMoreSongs={hasMoreSongs}
                  onLoadMoreSongs={loadMoreSongs}
                  hasMoreArtists={hasMoreArtists}
                  onLoadMoreArtists={loadMoreArtists}
                />
              } />
              <Route path="/signup" element={
                <Main
                  onPlay={(naat) => { setIsSidebarOpen(false); setCurrentNaat(naat); navigate('/player'); }}
                  songs={songs}
                  artists={artists}
                  onArtistClick={(artist) => { setSelectedArtist(artist); navigate(`/artist/${artist.id}`); }}
                  recentlyPlayed={user ? recentlyPlayed : []}
                  isLoading={musicLoading}
                  hasMoreSongs={hasMoreSongs}
                  onLoadMoreSongs={loadMoreSongs}
                  hasMoreArtists={hasMoreArtists}
                  onLoadMoreArtists={loadMoreArtists}
                />
              } />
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
        onPlay={(naat) => setCurrentNaat(naat)}
        {...audioProps}
      />
    </div>
  );
}

export default App;
