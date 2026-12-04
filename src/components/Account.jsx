const Account = ({ user, userProfile, onClose, onLogout, onAdminClick }) => {
  const isAdmin = user && user.email === "mdtaffique@gmail.com";
  const displayName = userProfile?.name || user?.name || user?.username || 'Listener';
  const avatarUrl = userProfile?.avatarUrl || user?.avatarUrl || '';

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[var(--bg-modal)] w-full max-w-md p-6 sm:p-8 rounded-2xl border border-[var(--border-strong)] shadow-2xl relative text-center text-[var(--text-primary)]">

        <button onClick={onClose} aria-label="Close account" className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer p-1">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className="w-24 h-24 mx-auto rounded-full object-cover mb-4 shadow-lg border-2 border-[#1ed760]"
          />
        ) : (
          <div className="w-24 h-24 bg-[#1ed760] text-black mx-auto rounded-full flex items-center justify-center text-3xl font-bold mb-4 shadow-lg">
            {displayName ? displayName[0].toUpperCase() : '👤'}
          </div>
        )}

        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-1 truncate">@{displayName}</h2>
        <p className="text-[var(--text-secondary)] text-sm mb-6 truncate">{user.email}</p>

        <div className="border-t border-[var(--border-subtle)] pt-5 flex flex-col gap-3">
          {isAdmin && (
            <button
              onClick={() => {
                onAdminClick();
              }}
              className="w-full flex justify-center cursor-pointer items-center gap-2 text-[var(--text-primary)] text-sm font-bold bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] border border-[var(--border-strong)] px-4 py-3 rounded-full transition-all hover:scale-105"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4" />
              </svg>
              Add Naat
            </button>
          )}

          <button
            onClick={() => { onLogout(); onClose(); }}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold rounded-full py-3 transition-all cursor-pointer"
          >
            Log Out Account
          </button>
        </div>
      </div>
    </div>
  );
};

export default Account;
