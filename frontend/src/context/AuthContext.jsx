import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase';

const AuthContext = createContext(null);

async function ensureUserProfile(firebaseUser) {
  const fallbackProfile = {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    displayName: firebaseUser.displayName || 'Google User',
    role: 'analyst',
    organization: 'Social Media Analytics',
  };

  if (!db) return fallbackProfile;

  const userRef = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    return snap.data();
  }

  const newProfile = {
    ...fallbackProfile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(userRef, newProfile);
  return fallbackProfile;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    // Complete any pending Google redirect sign-in
    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          const prof = await ensureUserProfile(result.user);
          setProfile(prof);
        }
      })
      .catch((err) => {
        console.error('Google redirect sign-in error:', err);
      });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const prof = await ensureUserProfile(firebaseUser);
          setProfile(prof);
        } catch (err) {
          console.error('Failed to load/create Firestore user profile:', err);
          setProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || 'Google User',
            role: 'analyst',
            organization: 'Social Media Analytics',
          });
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function loginWithGoogle() {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error(
        'Firebase is not configured. Check frontend/.env for Firebase Web SDK keys.'
      );
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(auth, provider);
      const prof = await ensureUserProfile(cred.user);
      setProfile(prof);
      return cred.user;
    } catch (err) {
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  }

  async function logout() {
    if (!auth) return;
    await signOut(auth);
  }

  async function updateUserProfile(updates) {
    if (!user || !db) return;
    const safeUpdates = {
      displayName: updates.displayName ?? profile?.displayName,
      organization: updates.organization ?? profile?.organization,
      updatedAt: serverTimestamp(),
    };

    await updateDoc(doc(db, 'users', user.uid), safeUpdates);
    const merged = {
      ...profile,
      displayName: safeUpdates.displayName,
      organization: safeUpdates.organization,
    };
    setProfile(merged);
    return merged;
  }

  async function getAuthHeaders() {
    if (!auth?.currentUser) {
      throw new Error('Authentication required. Please sign in with Google.');
    }
    const token = await auth.currentUser.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isFirebaseConfigured,
        isAdmin: profile?.role === 'admin',
        loginWithGoogle,
        logout,
        updateUserProfile,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
