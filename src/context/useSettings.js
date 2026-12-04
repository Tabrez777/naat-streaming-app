import { createContext, useContext } from 'react';

export const DEFAULT_SETTINGS = {
  hardwareAcceleration: true,
  crossfade: 0,
  gaplessPlayback: true,
  autoplay: true,
  streamingQuality: 'automatic',
  equalizerPreset: 'flat',
  normalizeVolume: true,
  wifiOnlyDownloads: true,
  privateSession: false,
  publicPlaylists: true,
};

export const STREAMING_QUALITY_OPTIONS = [
  {
    id: 'automatic',
    label: 'Automatic',
    bitrate: 'Adaptive',
    preload: 'metadata',
    description: 'Adjusts buffering to your connection',
  },
  {
    id: 'low',
    label: 'Low (Data Saver)',
    bitrate: '64 kbps',
    preload: 'none',
    description: 'Minimizes mobile data & disables preloading',
  },
  {
    id: 'normal',
    label: 'Normal',
    bitrate: '128 kbps',
    preload: 'metadata',
    description: 'Balanced audio clarity and data usage',
  },
  {
    id: 'high',
    label: 'High',
    bitrate: '256 kbps',
    preload: 'auto',
    description: 'Preloads audio for smooth listening',
  },
  {
    id: 'very-high',
    label: 'Very High',
    bitrate: '320 kbps',
    preload: 'auto',
    description: 'Full preload & maximum clarity',
  },
];

export const EQUALIZER_PRESET_OPTIONS = [
  {
    id: 'flat',
    label: 'Flat (Default)',
    bass: 0,
    mid: 0,
    treble: 0,
    bars: [50, 50, 50, 50, 50],
  },
  {
    id: 'bass-boost',
    label: 'Bass Boost',
    bass: 7,
    mid: -1,
    treble: 2,
    bars: [92, 78, 46, 52, 58],
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    bass: 3,
    mid: 4,
    treble: 3,
    bars: [65, 72, 76, 68, 62],
  },
  {
    id: 'vocal-booster',
    label: 'Vocal Booster',
    bass: -2,
    mid: 6,
    treble: 4,
    bars: [36, 62, 90, 82, 60],
  },
  {
    id: 'electronic',
    label: 'Electronic',
    bass: 6,
    mid: -2,
    treble: 6,
    bars: [86, 54, 38, 68, 88],
  },
];

export const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  updateSetting: () => {},
  updateSettings: () => {},
  resetSettings: () => {},
  hydrateUserSettings: () => {},
  setActiveUserUid: () => {},
});

export function useSettings() {
  return useContext(SettingsContext);
}
