import { createContext, useContext, useEffect, useState } from 'react';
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
const LOCKOUT_MS = 60 * 1000; // 60 seconds
const REMEMBER_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SHORT_EXPIRY_MS = 4 * 60 * 60 * 1000; // 4 hours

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
              farmName: matched.farmName,
              jobTitle: matched.jobTitle,
              token: session.token,
              expiresAt: session.expiresAt,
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
      return {
        ok: false,
        error: `Too many failed attempts. Try again in ${secs}s.`,
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail) || !password) {
      return { ok: false, error: 'Please enter a valid email and password.' };
    }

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
      // Perform dummy hash to reduce timing disparity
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
      farmName: matched.farmName,
      jobTitle: matched.jobTitle,
      token: session.token,
      expiresAt: session.expiresAt,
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
      farmName: farmName.trim() || 'BlueTide Aquaculture',
      jobTitle: jobTitle.trim() || (role === 'owner' ? 'Farm Owner' : 'Farm Staff'),
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    const nextUsers = [...users, newUser];
    writeUsers(nextUsers);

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
      farmName: newUser.farmName,
      jobTitle: newUser.jobTitle,
      token: session.token,
      expiresAt: session.expiresAt,
    });

    return { ok: true, user: newUser };
  };

  const logout = () => {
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
        lockoutSeconds,
        failedAttempts: attempts.count,
        login,
        register,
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
