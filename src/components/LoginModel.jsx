import { useState } from 'react';
import { auth, db, googleProvider } from '../firebase';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { TezLogoMark } from './TezLogo';

const LoginModal = ({ onClose, onLoginSuccess, onSwitchToSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const fetchAndLoginUser = async (user) => {
    const userDocRef = doc(db, "users", user.uid);
    let userDoc = await getDoc(userDocRef);

    if (!userDoc.exists()) {
      const username = user.email.split('@')[0];
      const newUserData = {
        uid: user.uid,
        email: user.email,
        username: username,
        createdAt: new Date().toISOString(),
        favoriteNaats: [],
        playlists: []
      };
      await setDoc(userDocRef, newUserData);
      userDoc = await getDoc(userDocRef);
    }

    localStorage.setItem('userId', user.uid);
    onLoginSuccess(userDoc.data());
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await fetchAndLoginUser(userCredential.user);
    } catch {
      setError("Invalid email or password! ❌");
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await fetchAndLoginUser(result.user);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[var(--bg-modal)] w-full max-w-md p-8 rounded-2xl border border-[var(--border-strong)] shadow-2xl relative text-[var(--text-primary)]">

        <button onClick={onClose} aria-label="Close login" className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="text-center mb-8">
          <TezLogoMark className="w-12 h-12 rounded-xl mx-auto mb-3 shadow-md" decorative />
          <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Log in to TEZ Music</h2>
          <p className="text-[var(--text-secondary)]">Save your favorite Naats, history, and playlists.</p>
        </div>

        {error && <p className="text-red-500 text-sm text-center mb-4 font-semibold">{error}</p>}

        <div className='flex flex-col gap-3 mb-6'>
          <button onClick={handleGoogleLogin} className="w-full flex items-center justify-center gap-3 bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] font-bold rounded-full py-3 hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer">
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
        </div>

        <div className="flex items-center gap-4 mb-6">
          <div className="h-[1px] flex-1 bg-[var(--border-subtle)]"></div>
          <span className="text-[var(--text-secondary)] text-sm font-semibold">OR</span>
          <div className="h-[1px] flex-1 bg-[var(--border-subtle)]"></div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="block text-[var(--text-primary)] text-sm font-semibold mb-2">Email Address</label>
            <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] rounded-md py-3 px-4 focus:outline-none focus:ring-2 focus:ring-[#1ed760] border border-[var(--border-subtle)] transition-all" required />
          </div>

          <div>
            <label className="block text-[var(--text-primary)] text-sm font-semibold mb-2">Password</label>
            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] rounded-md py-3 px-4 focus:outline-none focus:ring-2 focus:ring-[#1ed760] border border-[var(--border-subtle)] transition-all" required />
          </div>

          <button type="submit" className="w-full bg-[#1ed760] text-black font-bold rounded-full py-3.5 mt-4 hover:scale-[1.02] hover:bg-[#1fdf64] transition-all cursor-pointer">
            Log In
          </button>
        </form>
        <p className="text-[var(--text-secondary)] text-sm text-center mt-6">
          Don't have an account?{' '}
          <button onClick={onSwitchToSignup} className="text-[#1ed760] hover:underline font-bold transition-all cursor-pointer">
            Sign up for free
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginModal;
