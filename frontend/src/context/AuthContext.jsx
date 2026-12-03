import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  EmailAuthProvider,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../services/firebase';
import {
  ensureUserProfile,
  getUserProfile,
  updateUserProfileDoc,
} from '../services/firestoreService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  const refreshProfile = useCallback(async (uid) => {
    if (!uid) {
      setProfile(null);
      return null;
    }
    const data = await getUserProfile(uid);
    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }

    setPersistence(auth, browserLocalPersistence).catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const prof = await ensureUserProfile(firebaseUser);
          setProfile(prof);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const requireConfigured = () => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        'Firebase is not configured yet. Add your VITE_FIREBASE_* keys to frontend/.env.'
      );
    }
  };

  const register = async ({ name, email, password }) => {
    requireConfigured();
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name?.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    const prof = await ensureUserProfile(cred.user, {
      displayName: name?.trim() || '',
    });
    setProfile(prof);
    return cred.user;
  };

  const login = async ({ email, password }) => {
    requireConfigured();
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  };

  const loginWithGoogle = async () => {
    requireConfigured();
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  };

  const resetPassword = async (email) => {
    requireConfigured();
    await sendPasswordResetEmail(auth, email);
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    requireConfigured();
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('No signed-in email/password account found.');
    }
    const credential = EmailAuthProvider.credential(
      auth.currentUser.email,
      currentPassword
    );
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, newPassword);
  };

  const saveProfile = async (updates) => {
    requireConfigured();
    if (!auth.currentUser) {
      throw new Error('You must be signed in to update your profile.');
    }
    if (updates.displayName !== undefined || updates.photoURL !== undefined) {
      await updateProfile(auth.currentUser, {
        displayName:
          updates.displayName ?? auth.currentUser.displayName ?? undefined,
        photoURL: updates.photoURL ?? auth.currentUser.photoURL ?? undefined,
      });
    }
    const updated = await updateUserProfileDoc(auth.currentUser.uid, updates);
    setProfile(updated);
    setUser({ ...auth.currentUser });
    return updated;
  };

  const logout = async () => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isFirebaseConfigured,
        register,
        login,
        loginWithGoogle,
        resetPassword,
        changePassword,
        saveProfile,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
