import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import TezLogo from './TezLogo';

const Sidebar = ({ playlists = [], setPlaylists, onPlaylistSelect, activeTab, setActiveTab, isOpen, onClose, user }) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");

  // Resizable sidebar logic
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    return parseInt(localStorage.getItem('sidebarWidth')) || 256;
  });

  const handleMouseDown = (e) => {
    e.preventDefault();
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleMouseMove = (e) => {
    let newWidth = e.clientX;
    if (newWidth < 200) newWidth = 200;
    if (newWidth > 500) newWidth = 500;
    setSidebarWidth(newWidth);
  };

  const handleMouseUp = () => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  };

  useEffect(() => {
    localStorage.setItem('sidebarWidth', sidebarWidth);
  }, [sidebarWidth]);

  const navigate = useNavigate();
  const location = useLocation();
  const isAuthViewOpen = location.pathname === '/login' || location.pathname === '/signup' || location.pathname === '/account';

  const syncToFirebase = async (updatedPlaylists) => {
    setPlaylists(updatedPlaylists);
    if (user?.uid) {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { playlists: updatedPlaylists });
    }
  };

  const handleSavePlaylist = (e) => {
    if (e.key === 'Enter' && newPlaylistName.trim() !== "") {
      if (!user) {
        alert("Please login to create playlists!");
        setIsCreating(false);
        setNewPlaylistName("");
        return;
      }
      const newPlaylist = {
        id: Date.now(),
        name: newPlaylistName.trim(),
        trackCount: 0,
        songs: [],
      };
      syncToFirebase([newPlaylist, ...playlists]);
      setNewPlaylistName("");
      setIsCreating(false);
    }
    if (e.key === 'Escape') {
      setIsCreating(false);
      setNewPlaylistName("");
    }
  };

  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, playlist: null });
  const [renameModal, setRenameModal] = useState({ isOpen: false, playlistId: null, newName: "" });

  useEffect(() => {
    const handleClickOutside = () => {
      setContextMenu((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleRightClick = (e, playlist) => {
    e.preventDefault();
    let safeX = e.clientX;
    let safeY = e.clientY;
    if (e.clientX > window.innerWidth - 200) safeX = e.clientX - 200;
    if (e.clientY > window.innerHeight - 250) safeY = e.clientY - 180;
    setContextMenu({ visible: true, x: safeX, y: safeY, playlist: playlist });
  };

  const handlePin = () => {
    const updated = playlists.map(p => p.id === contextMenu.playlist.id ? { ...p, isPinned: !p.isPinned } : p);
    syncToFirebase(updated);
  };

  const handleRename = () => {
    setRenameModal({ isOpen: true, playlistId: contextMenu.playlist.id, newName: contextMenu.playlist.name });
    setContextMenu({ ...contextMenu, visible: false });
  };

  const submitRename = () => {
    if (!renameModal.newName || renameModal.newName.trim() === "") {
      setRenameModal({ isOpen: false, playlistId: null, newName: "" });
      return;
    }
    const updated = playlists.map(p => p.id === renameModal.playlistId ? { ...p, name: renameModal.newName } : p);
    syncToFirebase(updated);
    setRenameModal({ isOpen: false, playlistId: null, newName: "" });
  };

  const handleDelete = () => {
    const confirmDelete = window.confirm(`Are you sure you want to delete "${contextMenu.playlist.name}"?`);
    if (!confirmDelete) return;
    const updated = playlists.filter(p => p.id !== contextMenu.playlist.id);
    syncToFirebase(updated);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`https://tez-music-app.web.app/playlist/${contextMenu.playlist.id}`);
    alert("Playlist link copied to clipboard!");
  };

  const sortedPlaylists = [...playlists].sort((a, b) => (b.isPinned === true) - (a.isPinned === true));

  return (
    <>
      {/* ✨ Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[10000] md:hidden"
          onClick={onClose}
        />
      )}

      {/* ✨ Mobile Drawer + Desktop Resizable Sidebar */}
      <aside
        className={`h-[100dvh] md:h-full text-[var(--text-primary)] flex flex-col pt-3 pb-28 md:pb-6 select-none fixed md:relative top-0 left-0 z-[10001] md:z-20 bg-[var(--bg-app)] md:bg-transparent overflow-hidden transition-[translate,transform] duration-300 ease-in-out ${
          isOpen
            ? 'translate-x-0 w-64 px-4'
            : '-translate-x-full w-64 px-4 md:translate-x-0'
        } ${
          isAuthViewOpen
            ? 'md:w-0 md:px-0 md:opacity-0 md:border-none'
            : 'md:w-[var(--sidebar-width)]'
        }`}
        style={{
          '--sidebar-width': `${sidebarWidth}px`,
          borderRight: isAuthViewOpen ? 'none' : '1px solid var(--border-subtle)',
        }}
      >
        {/* Drag handle for resizing (Desktop only) */}
        {!isAuthViewOpen && (
          <div
            className="absolute top-0 right-0 w-[5px] h-full cursor-col-resize hover:bg-[var(--border-strong)] transition-colors z-50 hidden md:block"
            onMouseDown={handleMouseDown}
          />
        )}

        {/* 🧭 Main Navigation Links */}
        <div className="flex flex-col gap-1 mb-2">
          <div className="flex items-center gap-4 px-2 mb-4 h-12 flex-shrink-0 md:hidden">
            <button
              onClick={onClose}
              className="text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] p-2 rounded-full transition duration-200 focus:outline-none"
              aria-label="Close sidebar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
                onClose();
              }}
              aria-label="TEZ Music Home"
              className="flex items-center cursor-pointer no-underline"
            >
              <TezLogo
                sizeClass="w-7 h-7 rounded-lg"
                textClassName="text-xl font-extrabold tracking-tight font-sans text-[var(--text-primary)]"
                gapClass="gap-2"
              />
            </a>
          </div>

          <button
            onClick={() => { navigate('/'); setActiveTab("Home"); onPlaylistSelect(null); onClose(); }}
            className={`flex cursor-pointer items-center gap-6 px-4 py-3 rounded-xl text-sm font-medium transition-colors duration-150 ${
              activeTab === 'Home'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M4 10V21h6v-6h4v6h6V10l-8-7z" /></svg>
            Home
          </button>

          <button
            onClick={() => { navigate('/settings'); setActiveTab('Settings'); onClose(); }}
            className={`flex cursor-pointer items-center gap-6 px-4 py-3 rounded-xl text-sm font-medium transition-colors duration-150 ${
              activeTab === 'Settings'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22l-1.92 3.32c-.12.22-.07.49.12.61l2.03 1.58c-.04.3-.06.63-.06.94s.02.64.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .43-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.49-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
            </svg>
            Setting
          </button>
        </div>

        <hr className="border-[var(--border-subtle)] my-2 mx-2" />

        <div className="px-2 py-2">
          {!isCreating ? (
            <button
              onClick={() => {
                if (!user) {
                  alert("Please login to create playlists!");
                  return;
                }
                setIsCreating(true);
              }}
              className="w-full cursor-pointer flex items-center justify-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] text-[var(--text-primary)] text-sm font-medium py-2.5 px-4 rounded-full transition-colors duration-200 border border-[var(--border-subtle)]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
              New playlist
            </button>
          ) : (
            <input
              autoFocus
              type="text"
              placeholder="Playlist name... (Press Enter)"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyDown={handleSavePlaylist}
              onBlur={() => setIsCreating(false)}
              className="w-full px-4 py-2 text-sm bg-[var(--bg-input)] text-[var(--text-primary)] rounded-full border border-[var(--border-strong)] focus:outline-none focus:border-[#1ed760] transition-colors"
            />
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-2 flex flex-col gap-4 mt-3 scrollbar-hide">
          {!user ? (
            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-center flex flex-col gap-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Listening as Guest</p>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Sign in to save your listening history and create playlists.
              </p>
              <button
                onClick={() => { onClose(); navigate('/login'); }}
                className="mt-1 py-1.5 px-4 rounded-full bg-[#1ed760] text-black text-xs font-bold hover:bg-[#1fdf64] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : (
            sortedPlaylists.map((playlist) => (
              <div
                key={playlist.id}
                onClick={() => { navigate(`/playlist/${playlist.id}`); onPlaylistSelect(playlist); onClose(); }}
                onContextMenu={(e) => handleRightClick(e, playlist)}
                className="flex items-center gap-3 p-2 hover:bg-[var(--bg-elevated)] rounded-md cursor-pointer transition group"
              >
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium text-[var(--text-primary)] transition-colors truncate w-full pr-2">
                    {playlist.isPinned ? "📌 " : ""}{playlist.name}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Playlist • {playlist.songs ? playlist.songs.length : 0} tracks
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Context Menu */}
        {contextMenu.visible && (
          <div
            className="fixed z-[9999] w-48 bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-lg shadow-2xl overflow-hidden py-1 text-sm text-[var(--text-secondary)]"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <button onClick={handlePin} className="w-full text-left px-4 py-2 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition">
              {contextMenu.playlist?.isPinned ? "Unpin Playlist" : "Pin Playlist"}
            </button>
            <button onClick={handleRename} className="w-full text-left px-4 py-2 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition">Rename</button>
            <button onClick={handleShare} className="w-full text-left px-4 py-2 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition border-b border-[var(--border-subtle)]">Share Link</button>
            <button onClick={handleDelete} className="w-full text-left px-4 py-2 hover:bg-[var(--bg-elevated)] text-red-500 hover:text-red-400 transition">Delete</button>
          </div>
        )}
      </aside>

      {/* Rename Modal */}
      {renameModal.isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
          <div className="bg-[var(--bg-modal)] border border-[var(--border-strong)] p-6 rounded-2xl shadow-2xl w-full max-w-xs sm:max-w-sm transform transition-all">
            <h3 className="text-xl font-bold text-[var(--text-primary)] mb-4 text-center">Rename Playlist</h3>
            <input
              autoFocus
              type="text"
              value={renameModal.newName}
              onChange={(e) => setRenameModal({ ...renameModal, newName: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && submitRename()}
              className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] px-4 py-3 rounded-xl border border-[var(--border-strong)] focus:outline-none focus:border-[#1ed760] transition-colors"
              placeholder="Playlist name..."
            />
            <div className="flex gap-3 mt-6">
              <button onClick={() => setRenameModal({ isOpen: false, playlistId: null, newName: "" })} className="flex-1 py-2.5 rounded-full font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors">Cancel</button>
              <button onClick={submitRename} className="flex-1 py-2.5 rounded-full font-bold bg-[#1ed760] text-black hover:bg-[#1fdf64] hover:scale-105 transition-all">Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
