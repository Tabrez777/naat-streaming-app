import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_SETTINGS,
  EQUALIZER_PRESET_OPTIONS,
  STREAMING_QUALITY_OPTIONS,
  SettingsContext,
} from './useSettings';

const SETTINGS_STORAGE_KEY = 'tez_settings';

const VALID_QUALITY_IDS = new Set(STREAMING_QUALITY_OPTIONS.map((q) => q.id));
const VALID_EQ_IDS = new Set(EQUALIZER_PRESET_OPTIONS.map((p) => p.id));

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const crossfadeNum = Number(raw.crossfade);
  const clampedCrossfade = Number.isFinite(crossfadeNum)
    ? Math.max(0, Math.min(12, Math.round(crossfadeNum)))
    : DEFAULT_SETTINGS.crossfade;

  return {
    hardwareAcceleration:
      typeof raw.hardwareAcceleration === 'boolean'
        ? raw.hardwareAcceleration
        : DEFAULT_SETTINGS.hardwareAcceleration,
    crossfade: clampedCrossfade,
    gaplessPlayback:
      typeof raw.gaplessPlayback === 'boolean'
        ? raw.gaplessPlayback
        : DEFAULT_SETTINGS.gaplessPlayback,
    autoplay:
      typeof raw.autoplay === 'boolean' ? raw.autoplay : DEFAULT_SETTINGS.autoplay,
    streamingQuality: VALID_QUALITY_IDS.has(raw.streamingQuality)
      ? raw.streamingQuality
      : DEFAULT_SETTINGS.streamingQuality,
    equalizerPreset: VALID_EQ_IDS.has(raw.equalizerPreset)
      ? raw.equalizerPreset
      : DEFAULT_SETTINGS.equalizerPreset,
    normalizeVolume:
      typeof raw.normalizeVolume === 'boolean'
        ? raw.normalizeVolume
        : DEFAULT_SETTINGS.normalizeVolume,
    wifiOnlyDownloads:
      typeof raw.wifiOnlyDownloads === 'boolean'
        ? raw.wifiOnlyDownloads
        : DEFAULT_SETTINGS.wifiOnlyDownloads,
    privateSession:
      typeof raw.privateSession === 'boolean'
        ? raw.privateSession
        : DEFAULT_SETTINGS.privateSession,
    publicPlaylists:
      typeof raw.publicPlaylists === 'boolean'
        ? raw.publicPlaylists
        : DEFAULT_SETTINGS.publicPlaylists,
  };
}

function readStoredSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!saved) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(saved));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(readStoredSettings);
  const activeUidRef = useRef(null);

  const persistLocal = useCallback((nextSettings) => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const syncRemote = useCallback(async (nextSettings) => {
    const uid = activeUidRef.current;
    if (!uid) return;
    try {
      await updateDoc(doc(db, 'users', uid), {
        settings: nextSettings,
        isPlaylistsPublic: nextSettings.publicPlaylists,
      });
    } catch (error) {
      console.error('Failed to sync settings to Firestore:', error);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.hardwareAcceleration) {
      root.removeAttribute('data-hw-accel');
    } else {
      root.setAttribute('data-hw-accel', 'off');
    }
  }, [settings.hardwareAcceleration]);

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => {
        const next = sanitizeSettings({ ...prev, ...patch });
        persistLocal(next);
        syncRemote(next);
        return next;
      });
    },
    [persistLocal, syncRemote]
  );

  const updateSetting = useCallback(
    (key, value) => {
      updateSettings({ [key]: value });
    },
    [updateSettings]
  );

  const resetSettings = useCallback(() => {
    const next = { ...DEFAULT_SETTINGS };
    setSettings(next);
    persistLocal(next);
    syncRemote(next);
    return next;
  }, [persistLocal, syncRemote]);

  const setActiveUserUid = useCallback((uid) => {
    activeUidRef.current = uid || null;
  }, []);

  const hydrateUserSettings = useCallback(
    (userData) => {
      if (!userData?.uid) {
        activeUidRef.current = null;
        return;
      }
      activeUidRef.current = userData.uid;
      if (userData.settings && typeof userData.settings === 'object') {
        const merged = sanitizeSettings({
          ...readStoredSettings(),
          ...userData.settings,
          ...(typeof userData.isPlaylistsPublic === 'boolean'
            ? { publicPlaylists: userData.isPlaylistsPublic }
            : {}),
        });
        setSettings(merged);
        persistLocal(merged);
      }
    },
    [persistLocal]
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateSetting,
        updateSettings,
        resetSettings,
        hydrateUserSettings,
        setActiveUserUid,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}
