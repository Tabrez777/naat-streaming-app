import { useState } from 'react';

const Footer = () => {
  const [showAbout, setShowAbout] = useState(false);

  return (
    <footer className="mt-8 md:mt-12 pt-8 md:pt-12 pb-32 border-t border-[var(--border-subtle)] px-4 md:px-6 font-sans">

      {/* Top Section */}
      <div className="flex flex-col md:flex-row justify-between gap-10 md:gap-10 mb-12">

        {/* Brand Column */}
        <div className="flex flex-col gap-4 w-full md:w-1/3">
          <div className="flex items-center gap-2.5">
            <img src="/icons/icon-96x96.png" alt="TEZ Music Logo" className="w-8 h-8 rounded-lg object-cover" />
            <span className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">TEZ Music</span>
          </div>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Your ultimate destination for Naat-e-Paak, Qawwalis, and Quran Tilawat. Listen, explore, and connect with your faith.
          </p>
        </div>

        {/* Links Columns */}
        <div className="grid grid-cols-2 md:flex md:flex-row gap-8 md:gap-16 lg:gap-24 w-full md:w-auto">
          <div className="flex flex-col gap-4">
            <h5 className="text-[var(--text-primary)] font-bold mb-1">Company</h5>
            <button
              onClick={() => setShowAbout(true)}
              className="text-sm cursor-pointer text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors focus:outline-none w-max"
            >
              About
            </button>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">Jobs</a>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">For the Record</a>
          </div>

          <div className="flex flex-col gap-4">
            <h5 className="text-[var(--text-primary)] font-bold mb-1">Communities</h5>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">For Artists</a>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">Developers</a>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">Advertising</a>
          </div>

          <div className="flex flex-col gap-4 col-span-2 md:col-span-1">
            <h5 className="text-[var(--text-primary)] font-bold mb-1">Useful Links</h5>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">Support</a>
            <a href="#" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline transition-colors w-max">Free Mobile App</a>
          </div>
        </div>
      </div>

      {/* Bottom Section: Legal & Copyright */}
      <div className="flex flex-col-reverse md:flex-row justify-between items-start md:items-center pt-8 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)] gap-4 md:gap-0">
        <p>&copy; {new Date().getFullYear()} TEZ Music Platforms</p>
        <div className="flex flex-wrap gap-4">
          <a href="#" className="hover:text-[var(--text-primary)] transition-colors">Legal</a>
          <a href="#" className="hover:text-[var(--text-primary)] transition-colors">Privacy Center</a>
          <a href="#" className="hover:text-[var(--text-primary)] transition-colors">Privacy Policy</a>
          <a href="#" className="hover:text-[var(--text-primary)] transition-colors">Cookies</a>
          <a href="#" className="hover:text-[var(--text-primary)] transition-colors">About Ads</a>
        </div>
      </div>

      {/* The About Us Modal */}
      {showAbout && (
        <div className="fixed inset-0 z-[9999] flex cursor-pointer items-center justify-center bg-black/80 backdrop-blur-sm px-4">
          <div className="bg-[var(--bg-modal)] border border-[var(--border-strong)] p-6 md:p-8 rounded-2xl shadow-2xl w-full max-w-2xl transform transition-all relative cursor-auto">

            <button
              onClick={() => setShowAbout(false)}
              className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] p-2 rounded-full transition-colors focus:outline-none"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)] mb-6">About TEZ Music</h2>

            <div className="text-[var(--text-secondary)] space-y-4 text-sm md:text-base leading-relaxed max-h-[60vh] overflow-y-auto pr-2 scrollbar-hide">
              <p>Welcome to <strong className="text-[var(--text-primary)]">TEZ Music</strong>, a dedicated digital platform designed to bring you the highest quality Naats, Qawwalis, and Quran Tilawat.</p>
              <p>Our mission is to create a peaceful, ad-free, and immersive listening experience for communities around the world. We believe that spiritual audio should be easily accessible, beautifully organized, and available across all your devices.</p>
              <p>Built with modern web technologies, TEZ Music offers seamless playback, custom playlists, and Dark, Light, and OLED themes tailored for comfortable listening anytime.</p>
            </div>

            <div className="mt-8 flex justify-end">
              <button
                onClick={() => setShowAbout(false)}
                className="w-full md:w-auto px-8 py-3 rounded-full font-bold bg-[#1ed760] text-black hover:bg-[#1fdf64] hover:scale-105 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};

export default Footer;
