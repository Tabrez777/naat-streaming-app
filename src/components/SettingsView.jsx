import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTheme } from '../context/useTheme';
import {
  EQUALIZER_PRESET_OPTIONS,
  STREAMING_QUALITY_OPTIONS,
  useSettings,
} from '../context/useSettings';
import { clearAppCache, formatBytes, getAppStorageStats } from '../utils/storageUtils';

const Toggle = ({ checked, onChange, label, disabled = false }) => (
  <label
    className={`relative inline-flex items-center shrink-0 ${
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
    }`}
  >
    <input
      type="checkbox"
      className="sr-only peer"
      checked={Boolean(checked)}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.checked)}
      aria-label={label}
    />
    <div className="w-11 h-6 bg-[var(--bg-progress-track)] peer-focus-visible:ring-2 peer-focus-visible:ring-[#1ed760] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1ed760]" />
  </label>
);

const THEME_OPTIONS = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'oled', label: 'OLED' },
];

function compressImageToDataUrl(file, maxDimension = 256, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

const SettingsView = ({ user, userProfile, onUpdateProfile, onLogout, onNotify }) => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { settings, updateSetting, resetSettings } = useSettings();

  const [showEditModal, setShowEditModal] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [storageStats, setStorageStats] = useState({
    cacheBytes: 0,
    appDataBytes: 0,
    totalUsedBytes: 0,
    quotaBytes: 5 * 1024 * 1024 * 1024,
  });
  const [isClearingCache, setIsClearingCache] = useState(false);

  useEffect(() => {
    let active = true;
    getAppStorageStats().then((stats) => {
      if (active) setStorageStats(stats);
    });
    return () => {
      active = false;
    };
  }, []);

  const accountName = user
    ? userProfile?.name || user.name || user.username || user.email?.split('@')[0] || 'Listener'
    : 'Guest Listener';
  const accountEmail = user
    ? user.email || ''
    : 'Sign in to sync playlists, settings & listening history';
  const accountAvatar = user ? userProfile?.avatarUrl || user.avatarUrl || '' : '';

  const selectedQuality = useMemo(
    () =>
      STREAMING_QUALITY_OPTIONS.find((q) => q.id === settings.streamingQuality) ||
      STREAMING_QUALITY_OPTIONS[0],
    [settings.streamingQuality]
  );

  const selectedEq = useMemo(
    () =>
      EQUALIZER_PRESET_OPTIONS.find((p) => p.id === settings.equalizerPreset) ||
      EQUALIZER_PRESET_OPTIONS[0],
    [settings.equalizerPreset]
  );

  const networkHint = useMemo(() => {
    if (typeof navigator === 'undefined') return null;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return null;
    if (conn.saveData) return 'Browser Data Saver is active';
    if (conn.type === 'cellular') return 'Currently on cellular data';
    if (conn.type === 'wifi') return 'Connected via Wi-Fi';
    if (conn.effectiveType) return `Network: ${conn.effectiveType.toUpperCase()}`;
    return null;
  }, []);

  const handleOpenEditModal = () => {
    setDisplayName(userProfile?.name || user?.name || user?.username || '');
    setImagePreview(userProfile?.avatarUrl || user?.avatarUrl || '');
    setProfileError('');
    setShowEditModal(true);
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProfileError('Image must be smaller than 10 MB.');
      return;
    }
    setProfileError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setImagePreview(compressed);
    } catch (err) {
      setProfileError(err.message || 'Unable to process image.');
    }
  };

  const handleSaveChanges = async (e) => {
    if (e) e.preventDefault();
    if (!onUpdateProfile) return;
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({
        name: displayName.trim() || accountName,
        avatarUrl: imagePreview,
      });
      setShowEditModal(false);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleClearCache = async () => {
    setIsClearingCache(true);
    try {
      const { freedBytes, stats } = await clearAppCache();
      setStorageStats(stats);
      const msg =
        freedBytes > 0
          ? `App cache cleared! Freed ${formatBytes(freedBytes)}.`
          : 'App cache is already clean.';
      if (onNotify) onNotify(msg);
      else alert(msg);
    } finally {
      setIsClearingCache(false);
    }
  };

  const handleResetAll = () => {
    resetSettings();
    setTheme('dark');
    if (onNotify) onNotify('All preferences reset to defaults.');
  };

  const quota = Math.max(storageStats.quotaBytes, 1);
  const appPct =
    storageStats.appDataBytes > 0
      ? Math.max(1.5, Math.min(75, (storageStats.appDataBytes / quota) * 100))
      : 0;
  const cachePct =
    storageStats.cacheBytes > 0
      ? Math.max(1.5, Math.min(95 - appPct, (storageStats.cacheBytes / quota) * 100))
      : 0;

  const sectionClass =
    'bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] p-4 sm:p-5 md:p-6 rounded-2xl border border-[var(--border-card)] shadow-lg backdrop-blur-sm transition-all';

  return (
    <div
      className="flex-1 px-3.5 py-5 sm:p-6 md:p-10 text-[var(--text-primary)] overflow-y-auto min-h-full pb-36 md:pb-32 scrollbar-hide font-sans relative"
      style={{ background: 'var(--bg-main)' }}
    >
      <Helmet>
        <title>Settings | TEZ Music</title>
      </Helmet>
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 md:mb-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl md:text-5xl font-black text-[var(--text-primary)]">
              Settings
            </h1>
            {settings.privateSession && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                Private Session Active
              </span>
            )}
          </div>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-1.5">
            Manage your audio, profile, storage, and application preferences.
          </p>
        </div>

        <div className="flex flex-col gap-5 sm:gap-6 md:gap-8">
          {/* --- ACCOUNT SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-[#1ed760]/10 rounded-lg text-[#1ed760] shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Account</h3>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
              <div className="flex items-center gap-3.5 sm:gap-4 flex-1 min-w-0">
                {accountAvatar ? (
                  <img
                    src={accountAvatar}
                    alt="Profile"
                    className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full object-cover shadow-lg border-2 border-[var(--border-strong)] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-[#1ed760] text-black font-black text-xl sm:text-2xl flex items-center justify-center shadow-[0_0_15px_rgba(30,215,96,0.3)] shrink-0">
                    {accountName[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base sm:text-lg md:text-xl truncate">{accountName}</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] truncate">{accountEmail}</p>
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={handleOpenEditModal}
                  className="w-full cursor-pointer sm:w-auto px-6 py-2.5 bg-transparent border border-[var(--border-strong)] rounded-full text-sm font-bold hover:border-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-app)] transition-all shadow-md shrink-0"
                >
                  Edit Profile
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="w-full cursor-pointer sm:w-auto px-6 py-2.5 bg-[#1ed760] text-black rounded-full text-sm font-bold hover:bg-[#1fdf64] transition-all shadow-md shrink-0"
                >
                  Log In / Sign Up
                </button>
              )}
            </div>
          </section>

          {/* --- APPEARANCE & DISPLAY SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-pink-500/10 rounded-lg text-pink-500 shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"
                  />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Appearance</h3>
            </div>

            <div className="flex flex-col gap-5 sm:gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Theme
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Choose your visual aesthetic (Dark, Light / White, or pure OLED)
                  </p>
                </div>
                <div
                  role="group"
                  aria-label="Theme selection"
                  className="flex w-full sm:w-auto bg-[var(--bg-segment)] p-1 rounded-xl shrink-0 border border-[var(--border-subtle)]"
                >
                  {THEME_OPTIONS.map((option) => {
                    const isActive = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setTheme(option.id)}
                        className={`flex-1 cursor-pointer sm:flex-none px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all text-center ${
                          isActive
                            ? 'bg-[var(--bg-segment-active)] text-[var(--text-primary)] shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Hardware Acceleration
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    {settings.hardwareAcceleration
                      ? 'Enabled for blur effects and smooth animations'
                      : 'Disabled for battery saving and reduced motion'}
                  </p>
                </div>
                <Toggle
                  checked={settings.hardwareAcceleration}
                  onChange={(val) => updateSetting('hardwareAcceleration', val)}
                  label="Hardware Acceleration"
                />
              </div>
            </div>
          </section>

          {/* --- PLAYBACK SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500 shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Playback</h3>
            </div>

            <div className="flex flex-col gap-5 sm:gap-6">
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-end gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                      Crossfade
                    </p>
                    <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                      Smoothly fades tracks into one another before ending
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[#1ed760] shrink-0 tabular-nums">
                    {settings.crossfade === 0 ? 'Off' : `${settings.crossfade}s`}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  step="1"
                  value={settings.crossfade}
                  aria-label="Crossfade duration in seconds"
                  onChange={(e) => updateSetting('crossfade', Number(e.target.value))}
                  className="w-full h-2 bg-[var(--bg-progress-track)] rounded-lg appearance-none cursor-pointer accent-[#1ed760]"
                />
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-medium">
                  <span>Off</span>
                  <span>6s</span>
                  <span>12s</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Gapless Playback
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Preloads the next track for instant, seamless transitions
                  </p>
                </div>
                <Toggle
                  checked={settings.gaplessPlayback}
                  onChange={(val) => updateSetting('gaplessPlayback', val)}
                  label="Gapless Playback"
                />
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Autoplay
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Keep playing the next track automatically when audio ends
                  </p>
                </div>
                <Toggle
                  checked={settings.autoplay}
                  onChange={(val) => updateSetting('autoplay', val)}
                  label="Autoplay"
                />
              </div>
            </div>
          </section>

          {/* --- AUDIO QUALITY SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500 shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
                  />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Audio Quality</h3>
            </div>

            <div className="flex flex-col gap-5 sm:gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                      Streaming Quality
                    </p>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#1ed760]/15 text-[#1ed760]">
                      {selectedQuality.bitrate}
                    </span>
                  </div>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    {selectedQuality.description}
                  </p>
                </div>
                <select
                  aria-label="Streaming Quality"
                  value={settings.streamingQuality}
                  onChange={(e) => updateSetting('streamingQuality', e.target.value)}
                  className="w-full sm:w-52 bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-xl p-2.5 md:p-3 outline-none border border-[var(--border-strong)] focus:border-[#1ed760] transition-colors cursor-pointer font-medium text-sm shrink-0"
                >
                  {STREAMING_QUALITY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Equalizer Preset
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Tailor Bass, Mid &amp; Treble response in real time
                  </p>
                  <div className="flex items-end gap-1.5 h-6 mt-2.5" aria-hidden="true">
                    {selectedEq.bars.map((heightPct, idx) => (
                      <div
                        key={idx}
                        className="w-2.5 rounded-full bg-purple-500/80 transition-all duration-300"
                        style={{ height: `${Math.max(20, heightPct)}%` }}
                      />
                    ))}
                    <span className="text-[11px] text-[var(--text-muted)] ml-2 font-medium">
                      {selectedEq.label}
                    </span>
                  </div>
                </div>
                <select
                  aria-label="Equalizer Preset"
                  value={settings.equalizerPreset}
                  onChange={(e) => updateSetting('equalizerPreset', e.target.value)}
                  className="w-full sm:w-52 bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-xl p-2.5 md:p-3 outline-none border border-[var(--border-strong)] focus:border-purple-500 transition-colors cursor-pointer font-medium text-sm shrink-0"
                >
                  {EQUALIZER_PRESET_OPTIONS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Normalize Volume
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Balance loudness levels consistently across all tracks
                  </p>
                </div>
                <Toggle
                  checked={settings.normalizeVolume}
                  onChange={(val) => updateSetting('normalizeVolume', val)}
                  label="Normalize Volume"
                />
              </div>
            </div>
          </section>

          {/* --- DATA & STORAGE SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-yellow-500/10 rounded-lg text-yellow-500 shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                  />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Data &amp; Storage</h3>
            </div>

            <div className="flex flex-col gap-5 sm:gap-6">
              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Download Over Wi-Fi Only
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Restrict track downloads when on cellular data
                    {networkHint ? ` • ${networkHint}` : ''}
                  </p>
                </div>
                <Toggle
                  checked={settings.wifiOnlyDownloads}
                  onChange={(val) => updateSetting('wifiOnlyDownloads', val)}
                  label="Download Over Wi-Fi Only"
                />
              </div>

              <div className="mt-1">
                <div className="flex flex-wrap justify-between items-end gap-2 mb-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Storage Usage
                  </p>
                  <p className="text-xs font-bold text-[var(--text-secondary)] tabular-nums">
                    {formatBytes(storageStats.totalUsedBytes)} / {formatBytes(storageStats.quotaBytes)}
                  </p>
                </div>
                <div className="w-full h-3 bg-[var(--bg-elevated)] rounded-full overflow-hidden flex border border-[var(--border-subtle)]">
                  {appPct > 0 && (
                    <div
                      className="h-full bg-yellow-500 transition-all duration-300"
                      style={{ width: `${appPct}%` }}
                    />
                  )}
                  {cachePct > 0 && (
                    <div
                      className="h-full bg-neutral-500 transition-all duration-300"
                      style={{ width: `${cachePct}%` }}
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500 shrink-0" />
                    <span>App Data ({formatBytes(storageStats.appDataBytes)})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-neutral-500 shrink-0" />
                    <span>Cache ({formatBytes(storageStats.cacheBytes)})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] shrink-0" />
                    <span>
                      Free ({formatBytes(Math.max(0, storageStats.quotaBytes - storageStats.totalUsedBytes))})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-t border-[var(--border-subtle)] pt-5 mt-1 gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Clear App Cache
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Clears temporary browser cache without removing your saved playlists or login.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isClearingCache}
                  onClick={handleClearCache}
                  className="w-full sm:w-auto px-5 py-2.5 border cursor-pointer border-[var(--border-strong)] rounded-full text-sm font-bold hover:bg-[var(--bg-elevated)] disabled:opacity-50 transition-colors shrink-0"
                >
                  {isClearingCache ? 'Clearing...' : 'Clear Cache'}
                </button>
              </div>
            </div>
          </section>

          {/* --- PRIVACY SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <div className="p-2 bg-red-500/10 rounded-lg text-red-500 shrink-0">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold">Privacy &amp; Social</h3>
            </div>

            <div className="flex flex-col gap-5 sm:gap-6">
              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Private Session
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Temporarily pause recording your listening history
                  </p>
                </div>
                <Toggle
                  checked={settings.privateSession}
                  onChange={(val) => {
                    updateSetting('privateSession', val);
                    if (onNotify) {
                      onNotify(
                        val
                          ? 'Private Session enabled — listening history paused.'
                          : 'Private Session ended.'
                      );
                    }
                  }}
                  label="Private Session"
                />
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-semibold text-sm sm:text-base md:text-lg text-[var(--text-primary)] leading-tight">
                    Public Playlists
                  </p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Allow others to discover playlists linked to your profile
                  </p>
                </div>
                <Toggle
                  checked={settings.publicPlaylists}
                  onChange={(val) => updateSetting('publicPlaylists', val)}
                  label="Public Playlists"
                />
              </div>
            </div>
          </section>

          {/* --- RESET & SESSION ACTIONS --- */}
          <section className="mt-1 mb-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
            <button
              type="button"
              onClick={handleResetAll}
              className="w-full sm:w-auto px-6 py-3 cursor-pointer bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] text-[var(--text-primary)] text-sm font-bold border border-[var(--border-strong)] rounded-full transition-all"
            >
              Reset Preferences
            </button>

            {user && (
              <button
                type="button"
                onClick={onLogout}
                className="w-full cursor-pointer sm:w-auto px-8 py-3 bg-red-500/10 text-red-500 text-sm font-bold border border-red-500/25 hover:bg-red-500 hover:text-white transition-all rounded-full shadow-lg"
              >
                Log Out of TEZ
              </button>
            )}
          </section>
        </div>
      </div>

      {/* ✨ EDIT PROFILE MODAL ✨ */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-md"
          onClick={() => !isSavingProfile && setShowEditModal(false)}
        >
          <div
            className="bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-2xl sm:rounded-3xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-8 shadow-2xl text-[var(--text-primary)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close modal"
                className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveChanges} className="flex flex-col gap-5 sm:gap-6">
              <div>
                <label className="block text-sm font-bold mb-2 text-[var(--text-secondary)]">
                  Display Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Taffique"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[var(--bg-elevated)] rounded-xl py-3 px-4 border border-[var(--border-subtle)] focus:border-[#1ed760] outline-none transition-all text-[var(--text-primary)] font-semibold"
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-2 text-[var(--text-secondary)]">
                  Profile Picture
                </label>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="w-16 h-16 rounded-full bg-[var(--bg-elevated-hover)] overflow-hidden shrink-0 border border-[var(--border-strong)] shadow-inner">
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                        </svg>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 flex-1 min-w-0">
                    <label className="px-4 py-2 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black text-xs sm:text-sm font-bold cursor-pointer transition-colors shadow-md">
                      Choose Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="sr-only"
                      />
                    </label>
                    {imagePreview && (
                      <button
                        type="button"
                        onClick={() => setImagePreview('')}
                        className="px-3.5 py-2 rounded-full border border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {profileError && (
                  <p className="text-xs text-red-400 font-semibold mt-2">{profileError}</p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-2 pt-5 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  disabled={isSavingProfile}
                  onClick={() => setShowEditModal(false)}
                  className="w-full cursor-pointer sm:w-auto px-6 py-3 sm:py-2.5 text-[var(--text-secondary)] font-bold hover:text-[var(--text-primary)] transition-colors rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full sm:w-auto px-8 py-3 cursor-pointer sm:py-2.5 bg-[#1ed760] text-black font-bold rounded-full hover:scale-[1.02] hover:bg-[#1fdf64] disabled:opacity-60 transition-all shadow-[0_0_20px_rgba(30,215,96,0.2)]"
                >
                  {isSavingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsView;
