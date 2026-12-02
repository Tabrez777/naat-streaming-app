import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTheme } from '../context/useTheme';

// Reusable Toggle Component
const Toggle = ({ defaultChecked }) => (
  <label className="relative inline-flex items-center cursor-pointer">
    <input type="checkbox" className="sr-only peer" defaultChecked={defaultChecked} />
    <div className="w-11 h-6 bg-[var(--bg-progress-track)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1ed760]"></div>
  </label>
);

const THEME_OPTIONS = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'oled', label: 'OLED' },
];

const SettingsView = ({ user, userProfile, onUpdateProfile, onLogout }) => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [showEditModal, setShowEditModal] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [crossfade, setCrossfade] = useState(0);

  const accountName = user
    ? (userProfile?.name || user.username || user.email?.split('@')[0] || 'Listener')
    : 'Guest Listener';
  const accountEmail = user
    ? (user.email || '')
    : 'Sign in to sync playlists & save listening history';

  const handleOpenEditModal = () => {
    setDisplayName(userProfile?.name || user?.username || '');
    setImagePreview(userProfile?.avatarUrl || '');
    setShowEditModal(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSaveChanges = () => {
    onUpdateProfile({
      name: displayName.trim() || accountName,
      avatarUrl: imagePreview
    });
    setShowEditModal(false);
  };

  const sectionClass =
    'bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] p-5 md:p-6 rounded-2xl border border-[var(--border-card)] shadow-lg backdrop-blur-sm transition-all';

  return (
    <div
      className="flex-1 p-6 md:p-10 text-[var(--text-primary)] overflow-y-auto min-h-full pb-32 scrollbar-hide font-sans relative"
      style={{ background: 'var(--bg-main)' }}
    >
      <Helmet>
        <title>Settings | TEZ Music</title>
      </Helmet>
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl md:text-5xl font-black mb-2 text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="text-[var(--text-secondary)] mb-10">
          Manage your audio, profile, and application preferences.
        </p>

        <div className="flex flex-col gap-6 md:gap-10">

          {/* --- ACCOUNT SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-[#1ed760]/10 rounded-lg text-[#1ed760]">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Account</h3>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                {user && userProfile?.avatarUrl ? (
                  <img
                    src={userProfile.avatarUrl}
                    alt="Profile"
                    className="w-14 h-14 md:w-16 md:h-16 rounded-full object-cover shadow-lg border-2 border-[var(--border-strong)] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-[#1ed760] text-black font-black text-2xl flex items-center justify-center shadow-[0_0_15px_rgba(30,215,96,0.3)] shrink-0">
                    {accountName[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-lg md:text-xl truncate">{accountName}</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] truncate">{accountEmail}</p>
                </div>
              </div>

              {user ? (
                <button
                  onClick={handleOpenEditModal}
                  className="w-full cursor-pointer sm:w-auto px-6 py-2.5 bg-transparent border border-[var(--border-strong)] rounded-full text-sm font-bold hover:border-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-app)] transition-all shadow-md shrink-0"
                >
                  Edit Profile
                </button>
              ) : (
                <button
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
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-pink-500/10 rounded-lg text-pink-500">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Appearance</h3>
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Theme</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                    Choose your visual aesthetic (Dark, Light / White, or pure OLED)
                  </p>
                </div>
                <div
                  role="group"
                  aria-label="Theme selection"
                  className="flex w-full sm:w-auto bg-[var(--bg-segment)] p-1 rounded-lg shrink-0 border border-[var(--border-subtle)]"
                >
                  {THEME_OPTIONS.map((option) => {
                    const isActive = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setTheme(option.id)}
                        className={`flex-1 cursor-pointer sm:flex-none px-4 py-2 rounded-md text-sm font-bold transition-all text-center ${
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

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Hardware Acceleration</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Enable for smoother animations</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>
            </div>
          </section>

          {/* --- PLAYBACK SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Playback</h3>
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-end gap-4">
                  <div className="flex-1">
                    <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Crossfade</p>
                    <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Allows tracks to fade into one another</p>
                  </div>
                  <span className="text-sm font-bold text-[#1ed760] shrink-0">{crossfade === 0 ? 'Off' : `${crossfade}s`}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={crossfade}
                  onChange={(e) => setCrossfade(Number(e.target.value))}
                  className="w-full h-1.5 bg-[var(--bg-progress-track)] rounded-lg appearance-none cursor-pointer accent-[#1ed760]"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Gapless Playback</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Seamless transitions between consecutive tracks</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Autoplay</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Keep listening to similar tracks when your audio ends</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>
            </div>
          </section>

          {/* --- AUDIO QUALITY SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Audio Quality</h3>
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Streaming Quality</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Higher quality uses more network data</p>
                </div>
                <select className="w-full sm:w-48 bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-lg p-2.5 md:p-3 outline-none border border-[var(--border-strong)] focus:border-[#1ed760] transition-colors cursor-pointer font-medium text-sm md:text-base shrink-0">
                  <option>Automatic</option>
                  <option>Low (Data Saver)</option>
                  <option>Normal</option>
                  <option>High</option>
                  <option>Very High</option>
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Equalizer Preset</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Tailor the audio profile to your preference</p>
                </div>
                <select className="w-full sm:w-48 bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-lg p-2.5 md:p-3 outline-none border border-[var(--border-strong)] focus:border-purple-500 transition-colors cursor-pointer font-medium text-sm md:text-base shrink-0">
                  <option>Flat (Default)</option>
                  <option>Bass Boost</option>
                  <option>Acoustic</option>
                  <option>Vocal Booster</option>
                  <option>Electronic</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Normalize Volume</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Set the same perceived volume level for all tracks</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>
            </div>
          </section>

          {/* --- DATA & STORAGE SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-yellow-500/10 rounded-lg text-yellow-500">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Data & Storage</h3>
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Download Over Wi-Fi Only</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Save mobile data by restricting downloads</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>

              <div className="mt-2">
                <div className="flex justify-between items-end mb-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Storage Usage</p>
                  <p className="text-xs font-bold text-[var(--text-secondary)]">850 MB / 10 GB</p>
                </div>
                <div className="w-full h-3 bg-[var(--bg-elevated)] rounded-full overflow-hidden flex">
                  <div className="h-full bg-yellow-500 w-[8%]"></div>
                  <div className="h-full bg-neutral-500 w-[15%]"></div>
                </div>
                <div className="flex flex-wrap gap-3 md:gap-4 mt-3 text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-yellow-500"></div>Downloads</div>
                  <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-neutral-500"></div>Cache</div>
                  <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-strong)]"></div>Free</div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-5 mt-2 gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Clear App Cache</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Frees up storage. Won't delete your downloads.</p>
                </div>
                <button className="px-5 py-2.5 border cursor-pointer border-[var(--border-strong)] rounded-full text-sm font-bold hover:bg-[var(--bg-elevated)] transition-colors shrink-0">
                  Clear
                </button>
              </div>
            </div>
          </section>

          {/* --- PRIVACY SECTION --- */}
          <section className={sectionClass}>
            <div className="flex items-center gap-3 mb-5 md:mb-6">
              <div className="p-2 bg-red-500/10 rounded-lg text-red-500">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold">Privacy & Social</h3>
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Private Session</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Temporarily hide your listening activity</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={false} /></div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 pr-2">
                  <p className="font-semibold text-base md:text-lg text-[var(--text-primary)] leading-tight">Public Playlists</p>
                  <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-1 leading-snug">Allow others to see playlists on your profile</p>
                </div>
                <div className="shrink-0"><Toggle defaultChecked={true} /></div>
              </div>
            </div>
          </section>

          {/* --- SESSION ACTION --- */}
          {user && (
            <section className="mt-2 mb-10 text-center sm:text-left">
              <button
                onClick={onLogout}
                className="w-full cursor-pointer sm:w-auto px-8 py-3.5 md:py-3 bg-red-500/10 text-red-500 font-bold border border-red-500/20 hover:bg-red-500 hover:text-white transition-all rounded-full shadow-lg"
              >
                Log Out of TEZ
              </button>
            </section>
          )}

        </div>
      </div>

      {/* ✨ EDIT PROFILE MODAL ✨ */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-3xl w-full max-w-md p-8 shadow-2xl animate-fade-in-up text-[var(--text-primary)]">
            <h2 className="text-3xl font-black mb-8 text-[var(--text-primary)]">Edit Profile</h2>

            <form className="flex flex-col gap-6">
              <div>
                <label className="block text-sm font-bold mb-2 text-[var(--text-secondary)]">Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Taffique"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[var(--bg-elevated)] rounded-xl py-3.5 px-5 border border-[var(--border-subtle)] focus:border-[#1ed760] outline-none transition-all text-[var(--text-primary)] font-semibold"
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-2 text-[var(--text-secondary)]">Profile Picture</label>

                <div className="flex items-center gap-5 bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="w-16 h-16 rounded-full bg-[var(--bg-elevated-hover)] overflow-hidden shrink-0 border border-[var(--border-strong)] shadow-inner">
                    {imagePreview || userProfile?.avatarUrl ? (
                      <img src={imagePreview || userProfile.avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                        </svg>
                      </div>
                    )}
                  </div>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="w-full text-sm text-[var(--text-secondary)]
                      file:mr-4 file:py-2.5 file:px-5
                      file:rounded-full file:border-0
                      file:text-sm file:font-bold
                      file:bg-[#1ed760] file:text-black
                      hover:file:bg-[#1fdf64] file:cursor-pointer file:transition-colors file:shadow-md"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-3 mt-4 pt-6 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-full cursor-pointer sm:w-auto px-6 py-3 sm:py-2.5 text-[var(--text-secondary)] font-bold hover:text-[var(--text-primary)] transition-colors rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  className="w-full sm:w-auto px-8 py-3 cursor-pointer sm:py-2.5 bg-[#1ed760] text-black font-bold rounded-full hover:scale-105 hover:bg-[#1fdf64] transition-all shadow-[0_0_20px_rgba(30,215,96,0.2)]"
                >
                  Save Profile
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
