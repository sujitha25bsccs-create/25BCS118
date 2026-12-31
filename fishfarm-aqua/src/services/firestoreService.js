import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';

const DEFAULT_FARM_ID = 'bluetide-main';

export function resolveFarmId(farmName = '') {
  const slug = String(farmName)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || DEFAULT_FARM_ID;
}

export async function getUserProfile(uid) {
  if (!isFirebaseConfigured || !db || !uid) return null;
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

export async function saveUserProfile(uid, profile) {
  if (!isFirebaseConfigured || !db || !uid) return;
  const ref = doc(db, 'users', uid);
  await setDoc(
    ref,
    {
      ...profile,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function loadFarmState(farmId) {
  if (!isFirebaseConfigured || !db || !farmId) return null;
  const ref = doc(db, 'farms', farmId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  return data?.state || null;
}

export async function saveFarmState(farmId, state, updatedByUid = null) {
  if (!isFirebaseConfigured || !db || !farmId) return;
  const ref = doc(db, 'farms', farmId);
  await setDoc(
    ref,
    {
      state,
      updatedBy: updatedByUid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeToFarmState(farmId, onData, onError) {
  if (!isFirebaseConfigured || !db || !farmId) return () => {};
  const ref = doc(db, 'farms', farmId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.state) onData(data.state);
      } else {
        onData(null);
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}
