import { useState } from 'react';
import { db } from '../firebase';
import { getDocs, deleteDoc, doc, collection, addDoc } from 'firebase/firestore';

const AdminDashboard = ({ onAddSong, onBack }) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const [name, setName] = useState('');
  const [profession, setProfession] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notifyOnArtist, setNotifyOnArtist] = useState(true);

  const [updateTitle, setUpdateTitle] = useState('');
  const [updateType, setUpdateType] = useState('feature');
  const [updateDescription, setUpdateDescription] = useState('');
  const [updateRoute, setUpdateRoute] = useState('/');
  const [isPublishingUpdate, setIsPublishingUpdate] = useState(false);

  const handleAddTrack = (category) => {
    if (!title || !artist || !audioUrl) {
      alert('Please fill in the title, artist, and audio URL!');
      return;
    }

    const newSong = {
      title,
      artist,
      coverUrl,
      audioUrl,
      category,
      duration: parseInt(duration, 10) || 0,
    };

    onAddSong(newSong);

    setShowSuccess(true);
    setTitle('');
    setArtist('');
    setCoverUrl('');
    setAudioUrl('');
    setDuration('');

    setTimeout(() => setShowSuccess(false), 3000);
  };

  const handleRemoveDuplicates = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'songs'));
      const seenTitles = new Set();
      let deleteCount = 0;

      for (const document of querySnapshot.docs) {
        const songData = document.data();
        const safeTitle = (songData.title || 'Untitled').trim().toLowerCase();
        const safeCategory = (songData.category || 'naat').trim().toLowerCase();
        const uniqueKey = `${safeTitle}-${safeCategory}`;

        if (seenTitles.has(uniqueKey)) {
          console.log(`Deleting duplicate: ${songData.title}`);
          await deleteDoc(doc(db, 'songs', document.id));
          deleteCount++;
        } else {
          seenTitles.add(uniqueKey);
        }
      }

      alert(`Cleanup complete! Deleted ${deleteCount} duplicate tracks.`);
      window.location.reload();
    } catch (error) {
      console.error('Error deleting duplicates:', error);
      alert('Failed to clean up database.');
    }
  };

  const handleAddArtist = async (e) => {
    e.preventDefault();
    try {
      const artistRef = collection(db, 'artists');
      const createdDoc = await addDoc(artistRef, {
        name,
        profession,
        imageUrl,
        createdAt: new Date(),
      });

      if (notifyOnArtist) {
        await addDoc(collection(db, 'site_updates'), {
          title: `New Artist Added: ${name}`,
          description: profession
            ? `${name} (${profession}) is now available on TEZ Music.`
            : `${name} is now available on TEZ Music.`,
          changeType: 'announcement',
          actionPath: `/artist/${createdDoc.id}`,
          actionLabel: 'View Artist',
          createdAt: new Date(),
        });
      }

      alert('Artist added successfully! 🎉');
      setName('');
      setProfession('');
      setImageUrl('');
    } catch (error) {
      console.error('Error adding artist: ', error);
      alert('Failed to add artist.');
    }
  };

  const handlePublishSiteUpdate = async (e) => {
    e.preventDefault();
    if (!updateTitle.trim() || !updateDescription.trim()) {
      alert('Please enter both a title and description for the site update.');
      return;
    }

    setIsPublishingUpdate(true);
    try {
      await addDoc(collection(db, 'site_updates'), {
        title: updateTitle.trim(),
        description: updateDescription.trim(),
        changeType: updateType,
        actionPath: updateRoute || '/',
        actionLabel: updateRoute === '/settings' ? 'Open Settings' : 'Explore Site',
        createdAt: new Date(),
      });
      alert('Site update published to Notifications! 🔔');
      setUpdateTitle('');
      setUpdateDescription('');
      setUpdateType('feature');
      setUpdateRoute('/');
    } catch (error) {
      console.error('Error publishing site update:', error);
      alert('Failed to publish site update.');
    } finally {
      setIsPublishingUpdate(false);
    }
  };

  return (
    <div className="flex-1 bg-[var(--bg-surface)] rounded-lg p-4 sm:p-6 md:p-8 min-h-full pb-36 scrollbar-none overflow-y-auto text-[var(--text-primary)]">
      <div className="flex items-center gap-4 mb-6 sm:mb-8 border-b border-[var(--border-subtle)] pb-5 sm:pb-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="p-2 bg-[var(--bg-elevated)] rounded-full hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black">Admin Dashboard</h1>
          <p className="text-[var(--text-secondary)] text-xs sm:text-sm mt-1">
            Upload new Naats, add artists, and announce changes to the site.
          </p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
        <div className="flex-1 max-w-xl">
          <form className="flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-[var(--text-secondary)]">Naat Title</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tajdar-e-Haram"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-md py-3 px-4 focus:ring-2 focus:ring-[#1ed760] outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 text-[var(--text-secondary)]">Artist / Khawan</label>
                <input
                  required
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="e.g. Atif Aslam"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-md py-3 px-4 focus:ring-2 focus:ring-[#1ed760] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-[var(--text-secondary)]">Cover Image URL</label>
              <input
                required
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-md py-3 px-4 focus:ring-2 focus:ring-[#1ed760] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-[var(--text-secondary)]">
                Audio File URL (or Path)
              </label>
              <input
                required
                type="text"
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                placeholder="/audios/song_name.mp3"
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-md py-3 px-4 focus:ring-2 focus:ring-[#1ed760] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-[var(--text-secondary)]">
                Duration (in seconds)
              </label>
              <input
                required
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 180 (for 3 minutes)"
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-md py-3 px-4 focus:ring-2 focus:ring-[#1ed760] outline-none transition-all"
              />
            </div>

            <div className="w-64 hidden sm:block">
              <label className="block text-sm font-semibold mb-4 text-[var(--text-muted)] uppercase tracking-wider">
                Live Card Preview
              </label>
              <div className="bg-[var(--bg-card)] border border-[var(--border-card)] p-4 rounded-xl shadow-2xl transition-all duration-300 group">
                <div className="relative w-full aspect-square rounded-lg overflow-hidden mb-4 bg-[var(--bg-elevated)] shadow-lg">
                  {coverUrl ? (
                    <img src={coverUrl} alt="preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                      No Image
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-[var(--text-primary)] text-base font-semibold truncate">
                    {title || 'Song Title'}
                  </h3>
                  <p className="text-[var(--text-secondary)] text-sm truncate">
                    {artist || 'Artist Name'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:gap-4 mt-4 sm:mt-8">
              <button
                type="button"
                onClick={() => handleAddTrack('naat')}
                className="w-full py-3 bg-[#1ed760] text-black font-bold rounded-full hover:scale-[1.02] transition-transform cursor-pointer"
              >
                Upload as Naat (Main Section)
              </button>

              <button
                type="button"
                onClick={() => handleAddTrack('qawwali')}
                className="w-full py-3 border-2 border-[#1ed760] text-[#1ed760] font-bold rounded-full hover:bg-[#1ed760] hover:text-black transition-all cursor-pointer"
              >
                Upload as Qawwali (Other Songs Section)
              </button>

              <button
                type="button"
                onClick={() => handleAddTrack('tilawat')}
                className="w-full py-3 border-2 border-[var(--text-primary)] text-[var(--text-primary)] font-bold rounded-full hover:bg-[var(--text-primary)] hover:text-[var(--bg-app)] transition-all cursor-pointer"
              >
                Upload as Quran Tilawat
              </button>
            </div>

            {showSuccess && (
              <div className="bg-green-500/20 border border-green-500 text-green-500 px-4 py-3 rounded-md text-center font-medium animate-pulse mt-2">
                Successfully added to library!
              </div>
            )}
          </form>
        </div>

        <div className="flex-1 flex flex-col gap-6">
          {/* Add New Artist */}
          <div className="bg-[var(--bg-card)] border border-[var(--border-card)] p-5 sm:p-6 rounded-xl">
            <h2 className="text-xl font-bold mb-4">Add New Artist</h2>
            <form onSubmit={handleAddArtist} className="flex flex-col gap-4">
              <input
                required
                placeholder="Artist Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded"
              />
              <input
                required
                placeholder="Profession"
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded"
              />
              <input
                required
                placeholder="Image URL"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded"
              />

              <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notifyOnArtist}
                  onChange={(e) => setNotifyOnArtist(e.target.checked)}
                  className="accent-[#1ed760] w-4 h-4 rounded"
                />
                <span>Also announce in Site Notifications</span>
              </label>

              <button
                type="submit"
                className="bg-[#1ed760] text-black font-bold p-3 rounded-full hover:scale-[1.02] transition cursor-pointer"
              >
                Add Artist to Database
              </button>
            </form>
          </div>

          {/* Publish Site Change / Notification */}
          <div className="bg-[var(--bg-card)] border border-[var(--border-card)] p-5 sm:p-6 rounded-xl">
            <h2 className="text-xl font-bold mb-1">Publish Site Change / Update</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              Send an update directly to every listener&apos;s Notification Bell.
            </p>
            <form onSubmit={handlePublishSiteUpdate} className="flex flex-col gap-4">
              <input
                required
                placeholder="Update Title (e.g. Faster Audio Streaming)"
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  aria-label="Update Type"
                  value={updateType}
                  onChange={(e) => setUpdateType(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded text-sm"
                >
                  <option value="feature">New Feature</option>
                  <option value="improvement">Site Improvement</option>
                  <option value="fix">Bug Fix</option>
                  <option value="announcement">Announcement</option>
                </select>
                <select
                  aria-label="Destination Page"
                  value={updateRoute}
                  onChange={(e) => setUpdateRoute(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded text-sm"
                >
                  <option value="/">Link to Home</option>
                  <option value="/settings">Link to Settings</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder="Describe what changed on the site..."
                value={updateDescription}
                onChange={(e) => setUpdateDescription(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3 rounded resize-y"
              />
              <button
                type="submit"
                disabled={isPublishingUpdate}
                className="bg-sky-400 text-black font-bold p-3 rounded-full hover:bg-sky-300 disabled:opacity-60 transition cursor-pointer"
              >
                {isPublishingUpdate ? 'Publishing...' : 'Publish to Notifications'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="mt-10 sm:mt-12 pt-8 border-t border-[var(--border-subtle)]">
        <h3 className="text-red-500 font-bold mb-4">Danger Zone</h3>
        <button
          type="button"
          onClick={handleRemoveDuplicates}
          className="w-full py-3 bg-red-600/20 text-red-500 border border-red-600 font-bold rounded-full hover:bg-red-600 hover:text-white transition-all cursor-pointer"
        >
          Clean Up Database (Remove Duplicates)
        </button>
      </div>
    </div>
  );
};

export default AdminDashboard;
