import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { DEMO_OWNER_ID } from '../data/seedData';
import { ensureDemoSeeded } from '../services/storage';
import type { TeacherProfile } from '../types/sayarcheck';

const DEMO_SESSION_KEY = 'sayarcheck_demo_session_v1';

const DEMO_TEACHER: TeacherProfile = {
  uid: DEMO_OWNER_ID,
  email: 'teacher@sayarcheck.demo',
  displayName: 'Sayar Demo Teacher',
  isDemo: true,
};

interface AuthContextValue {
  user: TeacherProfile | null;
  loading: boolean;
  isDemo: boolean;
  firebaseReady: boolean;
  enterDemoMode: () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hasDemoSession = localStorage.getItem(DEMO_SESSION_KEY) === 'true';
    if (hasDemoSession) {
      ensureDemoSeeded();
      setUser(DEMO_TEACHER);
      setLoading(false);
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email ?? '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Teacher',
          photoURL: fbUser.photoURL ?? undefined,
          isDemo: false,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const enterDemoMode = () => {
    ensureDemoSeeded();
    localStorage.setItem(DEMO_SESSION_KEY, 'true');
    setUser(DEMO_TEACHER);
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (!auth) {
      throw new Error(
        'Firebase is not configured yet. Add VITE_FIREBASE_* keys or continue in Demo Mode.'
      );
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    if (!auth) {
      throw new Error(
        'Firebase is not configured yet. Add VITE_FIREBASE_* keys or continue in Demo Mode.'
      );
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
      setUser({
        uid: cred.user.uid,
        email: cred.user.email ?? email,
        displayName: name.trim(),
        photoURL: cred.user.photoURL ?? undefined,
        isDemo: false,
      });
    }
  };

  const signInWithGoogle = async () => {
    if (!auth || !googleProvider) {
      throw new Error(
        'Firebase is not configured yet. Add VITE_FIREBASE_* keys or continue in Demo Mode.'
      );
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    await signInWithPopup(auth, googleProvider);
  };

  const signOut = async () => {
    if (user?.isDemo) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      setUser(null);
      return;
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    if (auth) {
      await firebaseSignOut(auth);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemo: Boolean(user?.isDemo) || !isFirebaseConfigured,
        firebaseReady: isFirebaseConfigured,
        enterDemoMode,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
