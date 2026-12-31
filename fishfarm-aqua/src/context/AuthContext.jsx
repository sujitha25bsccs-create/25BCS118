import { createContext, useContext, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import {
  getUserProfile,
  resolveFarmId,
  saveUserProfile,
} from '../services/firestoreService';
import {
  evaluatePasswordStrength,
  generateSalt,
  generateSessionToken,
  hashPassword,
  validateEmail,
  verifyPassword,
} from '../utils/authCrypto';

const USERS_KEY = 'aquaflow_users_v1';
const SESSION_KEY = 'aquaflow_session_v1';
const ATTEMPTS_KEY = 'aquaflow_login_attempts_v1';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;
const REMEMBER_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;
const SHORT_EXPIRY_MS = 4 * 60 * 60 * 1000;

export const STAFF_INVITE_CODE = 'AQUA-2026';

export const DEMO_ACCOUNTS = [
  {
    name: 'Maya Lin',
    email: 'owner@aquaflow.farm',
    password: 'Owner@2026!',
    role: 'owner',
    farmName: 'BlueTide Aquaculture',
    jobTitle: 'Farm Owner',
  },
  {
    name: 'Arjun Patel',
    email: 'staff@aquaflow.farm',
    password: 'Staff@2026!',
    role: 'staff',
    farmName: 'BlueTide Aquaculture',
    jobTitle: 'Water Quality Technician',
  },
];

function mapFirebaseError(err) {
  switch (err?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 mixed characters.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function readAttempts() {
  try {
    const raw = sessionStorage.getItem(ATTEMPTS_KEY);
    return raw ? JSON.parse(raw) : { count: 0, lockedUntil: 0 };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function writeAttempts(data) {
  sessionStorage.setItem(ATTEMPTS_KEY, JSON.stringify(data));
}

function readActiveSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.token || !session?.expiresAt || Date.now() > session.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

async function seedDemoUsersIfEmpty() {
  const existing = readUsers();
  if (existing.length > 0) return existing;

  const seeded = [];
  for (const demo of DEMO_ACCOUNTS) {
    const salt = generateSalt();
    const passwordHash = await hashPassword(demo.password, salt);
    seeded.push({
      id: `usr-${demo.role}`,
      name: demo.name,
      email: demo.email.toLowerCase(),
      role: demo.role,
      farmId: resolveFarmId(demo.farmName),
      farmName: demo.farmName,
      jobTitle: demo.jobTitle,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    });
  }
  writeUsers(seeded);
  return seeded;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [attempts, setAttempts] = useState(() => readAttempts());
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    let active = true;

    // Mode 1: Real Firebase Authentication + Firestore User Profile
    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        if (!active) return;
        if (!fbUser) {
          setUser(null);
          setInitializing(false);
          return;
        }
        try {
          let profile = await getUserProfile(fbUser.uid);
          if (!profile) {
            profile = {
              name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Farm User',
              email: fbUser.email,
              role: 'owner',
              farmName: 'BlueTide Aquaculture',
              farmId: resolveFarmId('BlueTide Aquaculture'),
              jobTitle: 'Farm Owner',
            };
            await saveUserProfile(fbUser.uid, profile);
          }
          if (active) {
            setUser({
              id: fbUser.uid,
              name: profile.name || fbUser.displayName || fbUser.email,
              email: fbUser.email,
              role: profile.role || 'owner',
              farmId: profile.farmId || resolveFarmId(profile.farmName),
              farmName: profile.farmName || 'BlueTide Aquaculture',
              jobTitle: profile.jobTitle || 'Farm Member',
              provider: 'firebase',
            });
          }
        } catch {
          if (active) {
            setUser({
              id: fbUser.uid,
              name: fbUser.displayName || fbUser.email,
              email: fbUser.email,
              role: 'owner',
              farmId: resolveFarmId('BlueTide Aquaculture'),
              farmName: 'BlueTide Aquaculture',
              jobTitle: 'Farm Member',
              provider: 'firebase',
            });
          }
        } finally {
          if (active) setInitializing(false);
        }
      });
      return () => {
        active = false;
        unsubscribe();
      };
    }

    // Mode 2: Local Demo Fallback (when .env Firebase keys are not configured)
    (async () => {
      try {
        const users = await seedDemoUsersIfEmpty();
        const session = readActiveSession();
        if (active && session) {
          const matched = users.find((u) => u.id === session.userId);
          if (matched) {
            setUser({
              id: matched.id,
              name: matched.name,
              email: matched.email,
              role: matched.role,
              farmId: matched.farmId || resolveFarmId(matched.farmName),
              farmName: matched.farmName,
              jobTitle: matched.jobTitle,
              token: session.token,
              expiresAt: session.expiresAt,
              provider: 'local',
            });
          }
        }
      } catch {
        // Leave logged out if crypto/storage unavailable
      } finally {
        if (active) setInitializing(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!attempts.lockedUntil || attempts.lockedUntil <= Date.now()) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= attempts.lockedUntil) {
        const reset = { count: 0, lockedUntil: 0 };
        setAttempts(reset);
        writeAttempts(reset);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attempts.lockedUntil]);

  const lockoutSeconds =
    attempts.lockedUntil > nowTick
      ? Math.ceil((attempts.lockedUntil - nowTick) / 1000)
      : 0;

  const login = async ({ email, password, rememberMe = true }) => {
    if (attempts.lockedUntil > Date.now()) {
      const secs = Math.ceil((attempts.lockedUntil - Date.now()) / 1000);
      return { ok: false, error: `Too many failed attempts. Try again in ${secs}s.` };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail) || !password) {
      return { ok: false, error: 'Please enter a valid email and password.' };
    }

    // Firebase Auth Login
    if (isFirebaseConfigured && auth) {
      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const cleared = { count: 0, lockedUntil: 0 };
        setAttempts(cleared);
        writeAttempts(cleared);
        const profile = await getUserProfile(cred.user.uid);
        return {
          ok: true,
          user: {
            id: cred.user.uid,
            name: profile?.name || cred.user.displayName || cleanEmail,
            email: cred.user.email,
            role: profile?.role || 'owner',
          },
        };
      } catch (err) {
        return { ok: false, error: mapFirebaseError(err) };
      }
    }

    // Local Demo Login Fallback
    const users = await seedDemoUsersIfEmpty();
    const matched = users.find((u) => u.email === cleanEmail);

    const recordFailure = () => {
      const nextCount = attempts.count + 1;
      const next =
        nextCount >= MAX_FAILED_ATTEMPTS
          ? { count: nextCount, lockedUntil: Date.now() + LOCKOUT_MS }
          : { count: nextCount, lockedUntil: 0 };
      setAttempts(next);
      setNowTick(Date.now());
      writeAttempts(next);
      if (next.lockedUntil > 0) {
        return 'Account temporarily locked for 60s due to repeated failed attempts.';
      }
      const left = MAX_FAILED_ATTEMPTS - nextCount;
      return `Invalid email or password. ${left} attempt${left === 1 ? '' : 's'} remaining.`;
    };

    if (!matched) {
      await hashPassword(password, generateSalt());
      return { ok: false, error: recordFailure() };
    }

    const valid = await verifyPassword(password, matched.salt, matched.passwordHash);
    if (!valid) {
      return { ok: false, error: recordFailure() };
    }

    const cleared = { count: 0, lockedUntil: 0 };
    setAttempts(cleared);
    writeAttempts(cleared);

    const session = {
      userId: matched.id,
      token: generateSessionToken(),
      expiresAt: Date.now() + (rememberMe ? REMEMBER_EXPIRY_MS : SHORT_EXPIRY_MS),
    };

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (rememberMe ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));

    setUser({
      id: matched.id,
      name: matched.name,
      email: matched.email,
      role: matched.role,
      farmId: matched.farmId || resolveFarmId(matched.farmName),
      farmName: matched.farmName,
      jobTitle: matched.jobTitle,
      token: session.token,
      expiresAt: session.expiresAt,
      provider: 'local',
    });

    return { ok: true, user: matched };
  };

  const register = async ({
    name,
    email,
    password,
    confirmPassword,
    role,
    farmName,
    jobTitle,
    inviteCode,
  }) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanFarm = farmName.trim() || 'BlueTide Aquaculture';
    const farmId = resolveFarmId(cleanFarm);

    if (cleanName.length < 2) {
      return { ok: false, error: 'Please enter your full name.' };
    }
    if (!validateEmail(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid work email address.' };
    }
    if (role === 'staff' && inviteCode.trim().toUpperCase() !== STAFF_INVITE_CODE) {
      return {
        ok: false,
        error: `Invalid staff invite code. Use "${STAFF_INVITE_CODE}" for this demo.`,
      };
    }

    const strength = evaluatePasswordStrength(password);
    if (!strength.isStrong) {
      return {
        ok: false,
        error: 'Password must be 8+ characters and meet at least 4 complexity rules.',
      };
    }
    if (password !== confirmPassword) {
      return { ok: false, error: 'Passwords do not match.' };
    }

    // Firebase Auth Registration + Firestore Profile Write
    if (isFirebaseConfigured && auth) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        const profile = {
          name: cleanName,
          email: cleanEmail,
          role: role === 'owner' ? 'owner' : 'staff',
          farmId,
          farmName: cleanFarm,
          jobTitle: jobTitle.trim() || (role === 'owner' ? 'Farm Owner' : 'Farm Staff'),
          createdAt: new Date().toISOString(),
        };
        await saveUserProfile(cred.user.uid, profile);
        setUser({ id: cred.user.uid, ...profile, provider: 'firebase' });
        return { ok: true, user: { id: cred.user.uid, ...profile } };
      } catch (err) {
        return { ok: false, error: mapFirebaseError(err) };
      }
    }

    // Local Demo Registration Fallback
    const users = await seedDemoUsersIfEmpty();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);

    const newUser = {
      id: `usr-${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail,
      role: role === 'owner' ? 'owner' : 'staff',
      farmId,
      farmName: cleanFarm,
      jobTitle: jobTitle.trim() || (role === 'owner' ? 'Farm Owner' : 'Farm Staff'),
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    writeUsers([...users, newUser]);

    const session = {
      userId: newUser.id,
      token: generateSessionToken(),
      expiresAt: Date.now() + REMEMBER_EXPIRY_MS,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    setUser({
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      farmId: newUser.farmId,
      farmName: newUser.farmName,
      jobTitle: newUser.jobTitle,
      token: session.token,
      expiresAt: session.expiresAt,
      provider: 'local',
    });

    return { ok: true, user: newUser };
  };

  const resetPassword = async (email) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      return { ok: false, error: 'Enter a valid email address first.' };
    }
    if (!isFirebaseConfigured || !auth) {
      return {
        ok: false,
        error: 'Password reset emails require Firebase Auth (.env config).',
      };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseError(err) };
    }
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut error
      }
    }
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        isAuthenticated: Boolean(user),
        isFirebaseConfigured,
        lockoutSeconds,
        failedAttempts: attempts.count,
        login,
        register,
        resetPassword,
        logout,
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
