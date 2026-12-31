# Firebase Authentication & Firestore Setup

AquaFlow supports **Firebase Authentication** and **Cloud Firestore** real-time storage out of the box. When no `.env` config is provided, the app runs seamlessly in **Local Demo Mode** using salted Web Crypto PBKDF2 auth and `localStorage`.

## 1. Create a Firebase Project

1. Open the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Under **Build → Authentication → Sign-in method**, enable **Email/Password**.
3. Under **Build → Firestore Database**, click **Create database** in production mode.
4. Register a **Web app** (`</>`) in Project Settings and copy its `firebaseConfig` values.

## 2. Configure Environment Variables

Copy `.env.example` to `.env` inside `fishfarm-aqua/`:

```bash
cp .env.example .env
```

Paste your Firebase config values into `.env`:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

> `.env` is already listed in `.gitignore` so secrets will not be committed.

## 3. Deploy Firestore Security Rules

In the Firebase Console under **Firestore Database → Rules**, paste the contents of [`firestore.rules`](./firestore.rules) and click **Publish**.

## 4. Run the App

Restart your Vite dev server so the new environment variables load:

```bash
npm.cmd run dev
```

Once connected:
- The login screen displays **Firebase Auth Connected** and enables real **Email/Password Sign In**, **Registration**, and **Forgot password?** emails.
- The top header displays a live **Cloud Synced** badge, and every pond, water reading, feeding log, health record, growth sample, expense, harvest, and staff change syncs automatically to Firestore (`farms/{farmId}`) in real time.
