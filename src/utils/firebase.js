// Official Google Firebase Realtime Database Integration for Love8 Ultra / Love32
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase, ref, set, update, onValue, off, get, push, query, limitToLast, orderByChild, endAt, remove, onChildAdded } from 'firebase/database';

const FIREBASE_CONFIG_STORAGE_KEY = 'love8_firebase_official_config';
const FIREBASE_ROOM_STORAGE_KEY = 'love8_firebase_room_code';

export const DEFAULT_ROOM_CODE = 'LOVE-6344';

// Normalize partner codes (e.g. "4634" -> "LOVE-4634", "love4634" -> "LOVE-4634", "love-4634" -> "LOVE-4634")
export const normalizePartnerCode = (input) => {
  if (!input) return '';
  let clean = input.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d{4,5}$/.test(clean)) {
    return `LOVE-${clean}`;
  }
  if (/^LOVE\d{4,5}$/.test(clean)) {
    return clean.replace('LOVE', 'LOVE-');
  }
  return clean;
};

// Real Google Firebase Configuration from Firebase Console
export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAw5BtnkyUlCWzc3u3mLudMWe_s77CUgWU",
  authDomain: "love32-ultra-cloud.firebaseapp.com",
  databaseURL: "https://love32-ultra-cloud-default-rtdb.firebaseio.com",
  projectId: "love32-ultra-cloud",
  storageBucket: "love32-ultra-cloud.firebasestorage.app",
  messagingSenderId: "639422743580",
  appId: "1:639422743580:web:6842f838f07b90b8664bd9"
};

export const getFirebaseConfig = () => {
  let config = DEFAULT_FIREBASE_CONFIG;
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (raw) {
      config = { ...DEFAULT_FIREBASE_CONFIG, ...JSON.parse(raw) };
    }
  } catch (e) {}
  config.databaseURL = 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';
  return config;
};

export const saveFirebaseConfig = (config) => {
  try {
    localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (e) {}
};

export const getSavedRoomCode = () => {
  try {
    const raw = localStorage.getItem(FIREBASE_ROOM_STORAGE_KEY);
    if (raw && raw.trim()) return raw.trim().toUpperCase();
  } catch (e) {}
  return DEFAULT_ROOM_CODE;
};

export const saveRoomCode = (code) => {
  try {
    localStorage.setItem(FIREBASE_ROOM_STORAGE_KEY, code.trim().toUpperCase());
  } catch (e) {}
};

// Initialize Firebase App
let firebaseApp = null;
let firebaseDb = null;

export const initFirebase = (customConfig) => {
  const config = customConfig || getFirebaseConfig();
  try {
    if (getApps().length === 0) {
      firebaseApp = initializeApp(config);
    } else {
      firebaseApp = getApp();
    }
    firebaseDb = getDatabase(firebaseApp, config.databaseURL);
    return { app: firebaseApp, db: firebaseDb };
  } catch (err) {
    console.warn('[Firebase] Init notice:', err.message);
    return null;
  }
};

// Cloud Account Management across multiple devices
export const encodeEmailKey = (email) => {
  return (email || '').toLowerCase().trim().replace(/[\.\#\$\[\]]/g, '_');
};

export const saveAccountToFirebase = async (account) => {
  if (!account || !account.email) return;
  const key = encodeEmailKey(account.email);
  const payload = {
    email: account.email.toLowerCase().trim(),
    password: account.password,
    name: account.name || 'Partner',
    avatar: account.avatar || '🤴',
    updatedAt: Date.now(),
  };
  const config = getFirebaseConfig();
  const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

  // 1. Direct REST PUT (instant cross-device cloud persistence)
  try {
    await fetch(`${baseUrl}/accounts/${key}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.warn('[Firebase REST] Save account notice:', err.message);
  }

  // 2. Firebase SDK
  if (!firebaseDb) initFirebase();
  if (firebaseDb) {
    try {
      const accountRef = ref(firebaseDb, `accounts/${key}`);
      await set(accountRef, payload);
    } catch (err) {
      console.warn('[Firebase SDK] Save account notice:', err.message);
    }
  }
};

export const fetchAccountFromFirebase = async (email) => {
  if (!email) return null;
  const key1 = encodeEmailKey(email);
  const key2 = (email || '').toLowerCase().trim().replace(/[\.\#\$\[\]\@]/g, '_');
  const config = getFirebaseConfig();
  const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

  // 1. Direct REST query (fastest, ultra-reliable cross-device HTTP GET)
  for (const k of [key1, key2]) {
    try {
      const res = await fetch(`${baseUrl}/accounts/${encodeURIComponent(k)}.json`, { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object' && data.email) {
          return data;
        }
      }
    } catch (err) {
      console.warn('[Firebase REST] Fetch account notice:', err.message);
    }
  }

  // 2. Firebase SDK fallback
  if (!firebaseDb) initFirebase();
  if (firebaseDb) {
    for (const k of [key1, key2]) {
      try {
        const accountRef = ref(firebaseDb, `accounts/${k}`);
        const snapshot = await get(accountRef);
        if (snapshot.exists()) {
          return snapshot.val();
        }
      } catch (err) {
        console.warn('[Firebase SDK] Fetch account notice:', err.message);
      }
    }
  }
  return null;
};

export const updatePasswordInFirebase = async (email, newPassword) => {
  if (!email || !newPassword) return;
  const key = encodeEmailKey(email);
  const config = getFirebaseConfig();
  const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

  try {
    await fetch(`${baseUrl}/accounts/${key}/password.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newPassword)
    });
  } catch (e) {}

  if (!firebaseDb) initFirebase();
  if (firebaseDb) {
    try {
      const passRef = ref(firebaseDb, `accounts/${key}/password`);
      await set(passRef, newPassword);
    } catch (err) {
      console.warn('[Firebase SDK] Update password notice:', err.message);
    }
  }
};

// Fetch current room state from Firebase Realtime Database
export const fetchRoomStateFromFirebase = async (roomCode) => {
  if (!roomCode) return null;
  const code = normalizePartnerCode(roomCode);
  const config = getFirebaseConfig();
  const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

  // 1. Direct REST query (instant, 100% reliable)
  try {
    const res = await fetch(`${baseUrl}/couples/${encodeURIComponent(code)}/state.json`, { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        return data;
      }
    }
  } catch (err) {
    console.warn('[Firebase REST] Fetch room state error:', err.message);
  }

  // 2. Firebase SDK fallback
  if (!firebaseDb) initFirebase();
  if (firebaseDb) {
    try {
      const stateRef = ref(firebaseDb, `couples/${code}/state`);
      const snap = await get(stateRef);
      if (snap.exists()) {
        return snap.val();
      }
    } catch (e) {}
  }
  return null;
};

// Real-Time Firebase Sync Service
class FirebaseSyncService {
  constructor() {
    this.roomCode = normalizePartnerCode(getSavedRoomCode());
    this.stateRef = null;
    this.eventRef = null;
    this.isConnected = false;
    this.init();
  }

  init(customConfig) {
    initFirebase(customConfig);
    this.isConnected = Boolean(firebaseDb);
  }

  setRoom(roomCode) {
    if (!roomCode) return;
    this.roomCode = normalizePartnerCode(roomCode);
    saveRoomCode(this.roomCode);
  }

  // Subscribe to real-time couple state in Firebase
  subscribeState(roomCode, onStateChange) {
    this.roomCode = normalizePartnerCode(roomCode || this.roomCode);
    saveRoomCode(this.roomCode);

    if (!firebaseDb) {
      this.init();
    }

    if (!firebaseDb) {
      console.warn('[Firebase] Database not initialized');
      return () => {};
    }

    try {
      this.stateRef = ref(firebaseDb, `couples/${this.roomCode}/state`);
      const unsubscribe = onValue(this.stateRef, (snapshot) => {
        if (snapshot.exists()) {
          const val = snapshot.val();
          if (val && typeof val === 'object') {
            onStateChange(val);
          }
        }
      }, (error) => {
        console.warn('[Firebase] State subscription warning:', error.message);
      });

      return () => {
        if (this.stateRef) {
          off(this.stateRef);
        }
      };
    } catch (e) {
      console.warn('[Firebase] Subscribe failed:', e);
      return () => {};
    }
  }

  // Subscribe to real-time live events (Heartbeat, Kiss, Screen Bomb, Partner Joined)
  subscribeEvents(roomCode, onEvent) {
    this.roomCode = normalizePartnerCode(roomCode || this.roomCode);
    saveRoomCode(this.roomCode);

    if (!firebaseDb) {
      this.init();
    }
    if (!firebaseDb) return () => {};

    try {
      // Read every event from the queue (not just the latest one), so events sent in quick succession
      // (e.g. screen share offer + ICE candidates) are not overwritten before the partner receives them.
      const eventsRef = ref(firebaseDb, `couples/${this.roomCode}/events`);
      const seenKeys = new Set();
      const unsubscribe = onChildAdded(query(eventsRef, orderByChild('timestamp'), limitToLast(30)), (snapshot) => {
        if (seenKeys.has(snapshot.key)) return;
        seenKeys.add(snapshot.key);
        if (seenKeys.size > 500) {
          seenKeys.clear();
          seenKeys.add(snapshot.key);
        }
        const event = snapshot.val();
        if (event && event.timestamp && Date.now() - event.timestamp < 15000) {
          onEvent(event);
        }
      });

      return () => {
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    } catch (e) {
      return () => {};
    }
  }

  // Push complete or partial state update to Firebase Realtime Database
  async updateState(newState, targetRoom) {
    const room = normalizePartnerCode(targetRoom || this.roomCode || getSavedRoomCode());
    if (!room) return;
    this.roomCode = room;
    saveRoomCode(room);

    const config = getFirebaseConfig();
    const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

    // 1. Direct REST PUT (bulletproof HTTP)
    try {
      await fetch(`${baseUrl}/couples/${encodeURIComponent(room)}/state.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newState),
      });
    } catch (err) {
      console.warn('[Firebase REST] UpdateState error:', err.message);
    }

    // 2. Firebase SDK
    if (!firebaseDb) this.init();
    if (firebaseDb) {
      try {
        const stateRef = ref(firebaseDb, `couples/${room}/state`);
        await set(stateRef, newState);
      } catch (err) {
        console.warn('[Firebase SDK] UpdateState warning:', err.message);
      }
    }
  }

  // Send real-time event to Firebase (Heartbeat, Kiss, Screen Bomb, Partner Joined)
  async pushEvent(type, senderName, payload = {}, targetRoom) {
    const room = normalizePartnerCode(targetRoom || this.roomCode || getSavedRoomCode());
    if (!room) return;
    this.roomCode = room;
    saveRoomCode(room);

    const eventObj = {
      type,
      senderName,
      payload,
      timestamp: Date.now(),
    };

    const config = getFirebaseConfig();
    const baseUrl = config.databaseURL || 'https://love32-ultra-cloud-default-rtdb.firebaseio.com';

    // 1. Direct REST PUT
    try {
      await fetch(`${baseUrl}/couples/${encodeURIComponent(room)}/latestEvent.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventObj),
      });
    } catch (err) {}

    // 2. Firebase SDK: keep latest event, and append to the events queue
    if (!firebaseDb) this.init();
    if (firebaseDb) {
      try {
        const eventRef = ref(firebaseDb, `couples/${room}/latestEvent`);
        await set(eventRef, eventObj);
      } catch (err) {
        console.warn('[Firebase SDK] PushEvent warning:', err.message);
      }

      try {
        const queueRef = ref(firebaseDb, `couples/${room}/events`);
        await push(queueRef, eventObj);

        // Clean up old queue entries so the list does not grow forever
        const cutoff = Date.now() - 60000;
        const old = await get(query(queueRef, orderByChild('timestamp'), endAt(cutoff), limitToLast(50)));
        if (old.exists()) {
          const removals = [];
          old.forEach((child) => {
            removals.push(remove(child.ref));
          });
          await Promise.all(removals);
        }
      } catch (err) {
        console.warn('[Firebase SDK] Event queue warning:', err.message);
      }
    }
  }
}

export const firebaseSync = new FirebaseSyncService();
