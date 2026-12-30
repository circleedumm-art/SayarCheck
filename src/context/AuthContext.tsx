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
  updateProfile as updateFirebaseProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { DEMO_OWNER_ID } from '../data/seedData';
import {
  ensureDemoSeeded,
  getTeacherProfile,
  saveTeacherProfile,
} from '../services/storage';
import type { TeacherProfile } from '../types/sayarcheck';

const DEMO_SESSION_KEY = 'sayarcheck_demo_session_v1';

const DEMO_TEACHER: TeacherProfile = {
  uid: DEMO_OWNER_ID,
  email: 'teacher@sayarcheck.demo',
  displayName: 'Sayar Demo Teacher',
  isDemo: true,
};

export type TeacherProfileUpdate = Partial<
  Pick<TeacherProfile, 'displayName' | 'age' | 'gender'>
>;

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
  updateTeacherProfile: (updates: TeacherProfileUpdate) => Promise<TeacherProfile | null>;
}

function mergeStoredProfile(
  base: TeacherProfile,
  stored: Partial<TeacherProfile> | null
): TeacherProfile {
  if (!stored) return base;
  const displayName = stored.displayName || stored.name || base.displayName;
  return {
    ...base,
    ...stored,
    displayName,
    name: displayName,
    age: typeof stored.age === 'number' ? stored.age : base.age,
    gender: stored.gender === 'male' || stored.gender === 'female' ? stored.gender : base.gender,
    isDemo: base.isDemo,
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const hasDemoSession = localStorage.getItem(DEMO_SESSION_KEY) === 'true';
    if (hasDemoSession) {
      ensureDemoSeeded();
      setUser(DEMO_TEACHER);
      setLoading(false);
      getTeacherProfile(DEMO_OWNER_ID, true)
        .then((stored) => {
          if (!active || !stored) return;
          setUser((prev) => (prev ? mergeStoredProfile(prev, stored) : prev));
        })
        .catch(() => {
          // Keep the default demo teacher profile when storage is unavailable.
        });
      return () => {
        active = false;
      };
    }

    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const base: TeacherProfile = {
          uid: fbUser.uid,
          email: fbUser.email ?? '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Teacher',
          photoURL: fbUser.photoURL ?? undefined,
          isDemo: false,
        };
        setUser(base);
        setLoading(false);
        getTeacherProfile(base.uid, false)
          .then((stored) => {
            if (!active || !stored) return;
            setUser((prev) =>
              prev && prev.uid === base.uid ? mergeStoredProfile(prev, stored) : prev
            );
          })
          .catch(() => {
            // Fall back to the Firebase Auth profile if Firestore is unreachable.
          });
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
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
      await updateFirebaseProfile(cred.user, { displayName: name.trim() });
      setUser({
        uid: cred.user.uid,
        email: cred.user.email ?? email,
        displayName: name.trim(),
        name: name.trim(),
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

  const updateTeacherProfile = async (
    updates: TeacherProfileUpdate
  ): Promise<TeacherProfile | null> => {
    if (!user) return null;
    const displayName = (updates.displayName ?? user.displayName ?? '').trim();
    const next: TeacherProfile = {
      ...user,
      ...updates,
      displayName: displayName || user.displayName,
      name: displayName || user.displayName,
    };
    const saved = await saveTeacherProfile(next, Boolean(user.isDemo));
    setUser(saved);

    if (
      !saved.isDemo &&
      auth?.currentUser &&
      saved.displayName &&
      saved.displayName !== auth.currentUser.displayName
    ) {
      try {
        await updateFirebaseProfile(auth.currentUser, {
          displayName: saved.displayName,
        });
      } catch {
        // Profile is still persisted in Firestore even if Auth update fails.
      }
    }
    return saved;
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
        updateTeacherProfile,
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
