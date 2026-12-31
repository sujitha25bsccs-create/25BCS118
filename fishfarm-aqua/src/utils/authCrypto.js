const PBKDF2_ITERATIONS = 100000;

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

export function generateSalt() {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bytesToHex(salt);
}

export function generateSessionToken() {
  const token = new Uint8Array(32);
  crypto.getRandomValues(token);
  return bytesToHex(token);
}

export async function hashPassword(password, saltHex) {
  if (!window.crypto?.subtle) {
    throw new Error('Secure Web Crypto API is unavailable in this browser context.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(derivedBits));
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPassword(password, saltHex, expectedHash) {
  const hash = await hashPassword(password, saltHex);
  return safeEqual(hash, expectedHash);
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function evaluatePasswordStrength(password) {
  const rules = [
    { key: 'length', label: 'At least 8 characters', passed: password.length >= 8 },
    { key: 'upper', label: 'One uppercase letter', passed: /[A-Z]/.test(password) },
    { key: 'lower', label: 'One lowercase letter', passed: /[a-z]/.test(password) },
    { key: 'number', label: 'One number', passed: /\d/.test(password) },
    { key: 'symbol', label: 'One special character', passed: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = rules.filter((r) => r.passed).length;
  const label =
    score <= 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Good' : 'Strong';
  const color =
    score <= 2
      ? 'bg-rose-500'
      : score === 3
        ? 'bg-amber-400'
        : score === 4
          ? 'bg-ocean-500'
          : 'bg-mint-500';

  return { rules, score, label, color, isStrong: score >= 4 && password.length >= 8 };
}
