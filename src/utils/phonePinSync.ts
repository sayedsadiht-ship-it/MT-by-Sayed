import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  computeTotalsFromSyncDoc,
  extractActiveCategories,
  extractActiveNotes,
  extractActiveTransactions,
  mergeSyncDocuments,
  sanitizeSyncDocument,
  type DriveSyncDocument,
  type SyncTxRecord,
} from './googleDriveSync';
import { EMPTY_PIN_CONFIG } from './pinLock';
import { normalizeCustomCategories } from './categories';

const PHONE_AUTH_DOMAIN = 'moneytracker.local';

/**
 * Normalize a phone number to 7–15 ASCII digits.
 * Handles Bangladesh formats cleanly (+8801XXXXXXXXX / 8801XXXXXXXXX -> 01XXXXXXXXX)
 * so logging in from two phones with or without +88 always hits the same account.
 */
export function normalizePhoneDigits(raw: string): string {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

export function isValidPhoneDigits(digits: string): boolean {
  return /^[0-9]{7,15}$/.test(digits);
}

export function formatPhoneLabel(emailOrDigits: string | null | undefined): string {
  if (!emailOrDigits) return '';
  const m = String(emailOrDigits).match(/^p([0-9]{7,15})@moneytracker\.local$/i);
  if (m) return m[1];
  return normalizePhoneDigits(emailOrDigits);
}

export function phoneToAuthEmail(rawPhone: string): string {
  const digits = normalizePhoneDigits(rawPhone);
  return `p${digits}@${PHONE_AUTH_DOMAIN}`;
}

export function isPhoneAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return /^p[0-9]{7,15}@moneytracker\.local$/i.test(email.trim());
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Derive a deterministic strong Firebase Auth password (38 chars) from Phone + PIN.
 * Plaintext PIN is never stored anywhere.
 */
export async function derivePhoneAuthPassword(rawPhone: string, pin: string): Promise<string> {
  const digits = normalizePhoneDigits(rawPhone);
  const cleanPin = String(pin || '').replace(/\D+/g, '');
  const hash = await sha256Hex(`mt_phone_auth_v1:${digits}:${cleanPin}`);
  return `mt_v1_${hash.slice(0, 32)}`;
}

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function clampBalance(v: number): number {
  if (!Number.isFinite(v) || v < 0) return 0;
  return round2(Math.min(v, 1_000_000_000_000));
}

function safeId(raw: string): string {
  const s = String(raw || '').trim();
  return /^[a-zA-Z0-9_\-]{1,128}$/.test(s) ? s : '';
}

function sanitizePhotoData(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 100_000) return '';
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) ? trimmed : '';
}

function safePinLength(enabled: boolean, rawLen: unknown): number {
  if (!enabled) return 0;
  const n = Math.floor(Number(rawLen || 0));
  return n >= 4 && n <= 6 ? n : 0;
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.floor(val);
  if (typeof val === 'object' && val !== null) {
    const ts = val as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') return Math.floor(ts.toMillis());
    if (typeof ts.seconds === 'number') return Math.floor(ts.seconds * 1000);
  }
  return 0;
}

/**
 * Pull remote account state from Firestore for a Phone + PIN user,
 * merge safely with local state, and push local changes back if dirty.
 * Uses existing hardened /users/{uid}, /transactions, and /notes collections.
 */
export async function syncPhoneAccountWithFirestore(params: {
  db: Firestore;
  uid: string;
  localDoc: DriveSyncDocument;
  deviceId: string;
  dirty: boolean;
  isNewSignup?: boolean;
}): Promise<{ mergedDoc: DriveSyncDocument; uploaded: boolean }> {
  const { db, uid, localDoc, deviceId, dirty, isNewSignup } = params;
  const userRef = doc(db, 'users', uid);
  const txCol = collection(db, 'users', uid, 'transactions');
  const noteCol = collection(db, 'users', uid, 'notes');

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    console.error('[PhoneSync] getDoc(users/' + uid + ') failed:', err);
    throw err;
  }
  const remoteExists = userSnap.exists();

  if (!remoteExists) {
    const totals = computeTotalsFromSyncDoc(localDoc);
    const cats = extractActiveCategories(localDoc).slice(0, 50);
    const pin = localDoc.pinLock || EMPTY_PIN_CONFIG;
    const pinOn = Boolean(pin.pinEnabled && /^[a-f0-9]{64}$/.test(pin.pinHash || '') && /^[a-f0-9]{16,64}$/.test(pin.pinSalt || ''));
    const nowMs = Date.now();
    const nextSyncRev = Math.max(1, (localDoc.syncRev || 0) + 1);

    try {
      await setDoc(userRef, {
        ownerId: uid,
        name: String(localDoc.profile?.name || '').slice(0, 80),
        contact: String(localDoc.profile?.contact || '').slice(0, 120),
        photoData: sanitizePhotoData(localDoc.profile?.photo),
        balance: clampBalance(totals.balance),
        income: clampBalance(totals.income),
        spent: clampBalance(totals.spent),
        pinEnabled: pinOn,
        pinHash: pinOn ? pin.pinHash : '',
        pinSalt: pinOn ? pin.pinSalt : '',
        pinLength: safePinLength(pinOn, pin.pinLength),
        pinQuestion: String(pin.pinQuestion || '').slice(0, 160),
        pinAnswerHash: /^[a-f0-9]{64}$/.test(pin.pinAnswerHash || '') ? pin.pinAnswerHash : '',
        pinAnswerSalt: /^[a-f0-9]{16,64}$/.test(pin.pinAnswerSalt || '') ? pin.pinAnswerSalt : '',
        customCategories: cats,
        syncVersion: nextSyncRev,
        lastTxDeviceId: safeId(deviceId) || 'web-device',
        lastTxClientMs: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('[PhoneSync] setDoc(users/' + uid + ') failed:', err);
      throw err;
    }

    const activeTxs = extractActiveTransactions(localDoc);
    const activeNotes = extractActiveNotes(localDoc);
    if (activeTxs.length > 0 || activeNotes.length > 0) {
      const batch = writeBatch(db);
      for (const tx of activeTxs.slice(0, 200)) {
        const txId = safeId(tx.id);
        if (!txId || tx.amount <= 0) continue;
        batch.set(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          mode: tx.mode === 'add' ? 'add' : 'expense',
          amount: round2(tx.amount),
          category: tx.mode === 'expense' ? String(tx.category || 'Other').slice(0, 60) : '',
          note: String(tx.note || '').slice(0, 500),
          dateLabel: String(tx.date || 'Synced').slice(0, 60) || 'Synced',
          createdAt: serverTimestamp(),
        });
      }
      for (const n of activeNotes.slice(0, 100)) {
        const nId = safeId(n.id);
        if (!nId) continue;
        batch.set(doc(db, 'users', uid, 'notes', nId), {
          ownerId: uid,
          title: String(n.title || 'Untitled Note').slice(0, 120),
          body: String(n.body || '').slice(0, 5000),
          dateLabel: String(n.updatedAt || 'Synced').slice(0, 60) || 'Synced',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return {
      mergedDoc: { ...localDoc, syncRev: nextSyncRev, updatedAtMs: nowMs },
      uploaded: true,
    };
  }

  // Remote account exists — pull all its docs (enforce ownerId filter to match Firestore list rules)
  const uData = userSnap.data() as Record<string, unknown>;
  const remoteUpdatedMs = toTimestampMs(uData.updatedAt) || Number(uData.lastTxClientMs || 0) || 1;
  const remoteSyncRev = Math.max(0, Math.floor(Number(uData.syncVersion || 0)));

  const [txSnap, noteSnap] = await Promise.all([
    getDocs(query(txCol, where('ownerId', '==', uid))),
    getDocs(query(noteCol, where('ownerId', '==', uid))),
  ]);

  const remoteTransactions: Record<string, SyncTxRecord> = {};
  let sumTxInc = 0;
  let sumTxSpent = 0;
  txSnap.forEach((d) => {
    const t = d.data() as Record<string, unknown>;
    const amt = round2(Number(t.amount || 0));
    if (!Number.isFinite(amt) || amt <= 0) return;
    const mode: 'add' | 'expense' = t.mode === 'add' ? 'add' : 'expense';
    if (mode === 'add') sumTxInc = round2(sumTxInc + amt);
    else sumTxSpent = round2(sumTxSpent + amt);
    const createdMs = toTimestampMs(t.createdAt) || remoteUpdatedMs;
    remoteTransactions[d.id] = {
      id: d.id,
      mode,
      amount: amt,
      category: mode === 'expense' ? String(t.category || '').slice(0, 60) : '',
      note: String(t.note || '').slice(0, 500),
      date: String(t.dateLabel || '').slice(0, 60),
      createdAtMs: createdMs,
      updatedMs: createdMs,
      deviceId: String(uData.lastTxDeviceId || 'cloud'),
    };
  });

  const remoteNotes: Record<string, { id: string; title: string; body: string; updatedAt: string; updatedMs: number; deviceId: string }> = {};
  noteSnap.forEach((d) => {
    const n = d.data() as Record<string, unknown>;
    const uMs = toTimestampMs(n.updatedAt) || remoteUpdatedMs;
    remoteNotes[d.id] = {
      id: d.id,
      title: String(n.title || 'Untitled Note').slice(0, 120),
      body: String(n.body || '').slice(0, 5000),
      updatedAt: String(n.dateLabel || '').slice(0, 60),
      updatedMs: uMs,
      deviceId: 'cloud',
    };
  });

  const remoteCatsArr = normalizeCustomCategories(
    Array.isArray(uData.customCategories) ? (uData.customCategories as string[]) : []
  );
  const remoteCats: Record<string, { name: string; addedMs: number; updatedMs: number; deviceId: string }> = {};
  remoteCatsArr.forEach((c, idx) => {
    remoteCats[c.toLowerCase()] = {
      name: c,
      addedMs: idx + 1,
      updatedMs: remoteUpdatedMs,
      deviceId: 'cloud',
    };
  });

  const anchorInc = Math.max(0, round2(Number(uData.income || 0) - sumTxInc));
  const anchorSpent = Math.max(0, round2(Number(uData.spent || 0) - sumTxSpent));

  const remoteDoc = sanitizeSyncDocument(
    {
      schemaVersion: 1,
      syncRev: remoteSyncRev,
      updatedAtMs: remoteUpdatedMs,
      updatedByDevice: String(uData.lastTxDeviceId || 'cloud'),
      anchor: {
        income: clampBalance(anchorInc),
        spent: clampBalance(anchorSpent),
        updatedMs: remoteUpdatedMs,
        deviceId: 'cloud',
      },
      prunedTxIds: [],
      transactions: remoteTransactions,
      notes: remoteNotes,
      categories: remoteCats,
      profile: {
        name: String(uData.name || ''),
        contact: String(uData.contact || ''),
        photo: sanitizePhotoData(uData.photoData),
        updatedMs: remoteUpdatedMs,
        deviceId: 'cloud',
      },
      pinLock: {
        pinEnabled: Boolean(uData.pinEnabled),
        pinHash: String(uData.pinHash || ''),
        pinSalt: String(uData.pinSalt || ''),
        pinLength: Number(uData.pinLength || 0),
        pinQuestion: String(uData.pinQuestion || ''),
        pinAnswerHash: String(uData.pinAnswerHash || ''),
        pinAnswerSalt: String(uData.pinAnswerSalt || ''),
        updatedMs: remoteUpdatedMs,
        deviceId: 'cloud',
      },
    },
    deviceId
  );

  // If this device is not dirty (e.g. fresh login on second phone or quiet pull), remote is authoritative!
  if (!dirty && !isNewSignup) {
    return {
      mergedDoc: remoteDoc,
      uploaded: false,
    };
  }

  // Dirty local changes: merge safely (adds, edits, deletes), then push diff to Firestore
  const merged = mergeSyncDocuments(localDoc, remoteDoc, deviceId);
  const nextTotals = computeTotalsFromSyncDoc(merged);
  const nextCats = extractActiveCategories(merged).slice(0, 50);
  const nextPin = merged.pinLock || EMPTY_PIN_CONFIG;
  const nowMs = Date.now();
  const nextSyncRev = Math.max(remoteSyncRev, merged.syncRev || 0) + 1;

  // Apply transaction diffs (create, update, delete)
  const activeTxIds = new Set<string>();
  const txPromises: Promise<unknown>[] = [];
  for (const tx of extractActiveTransactions(merged)) {
    const txId = safeId(tx.id);
    if (!txId || tx.amount <= 0) continue;
    activeTxIds.add(txId);
    const r = remoteTransactions[txId];
    if (!r) {
      txPromises.push(
        setDoc(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          mode: tx.mode === 'add' ? 'add' : 'expense',
          amount: round2(tx.amount),
          category: tx.mode === 'expense' ? String(tx.category || 'Other').slice(0, 60) : '',
          note: String(tx.note || '').slice(0, 500),
          dateLabel: String(tx.date || 'Synced').slice(0, 60) || 'Synced',
          createdAt: serverTimestamp(),
        })
      );
    } else if (
      r.amount !== tx.amount ||
      r.category !== tx.category ||
      r.note !== tx.note ||
      r.date !== tx.date
    ) {
      txPromises.push(
        updateDoc(doc(db, 'users', uid, 'transactions', txId), {
          amount: round2(tx.amount),
          category: r.mode === 'expense' ? String(tx.category || 'Other').slice(0, 60) : '',
          note: String(tx.note || '').slice(0, 500),
          dateLabel: String(tx.date || r.date || 'Synced').slice(0, 60) || 'Synced',
        })
      );
    }
  }
  for (const remoteId of Object.keys(remoteTransactions)) {
    const localRec = localDoc.transactions[remoteId];
    if (localRec?.deletedAtMs && !activeTxIds.has(remoteId)) {
      txPromises.push(deleteDoc(doc(db, 'users', uid, 'transactions', remoteId)));
    }
  }

  // Apply note diffs
  const activeNoteIds = new Set<string>();
  for (const n of extractActiveNotes(merged)) {
    const nId = safeId(n.id);
    if (!nId) continue;
    activeNoteIds.add(nId);
    const r = remoteNotes[nId];
    if (!r) {
      txPromises.push(
        setDoc(doc(db, 'users', uid, 'notes', nId), {
          ownerId: uid,
          title: String(n.title || 'Untitled Note').slice(0, 120),
          body: String(n.body || '').slice(0, 5000),
          dateLabel: String(n.updatedAt || 'Synced').slice(0, 60) || 'Synced',
          updatedAt: serverTimestamp(),
        })
      );
    } else if (r.title !== n.title || r.body !== n.body) {
      txPromises.push(
        updateDoc(doc(db, 'users', uid, 'notes', nId), {
          title: String(n.title || 'Untitled Note').slice(0, 120),
          body: String(n.body || '').slice(0, 5000),
          dateLabel: String(n.updatedAt || r.updatedAt || 'Synced').slice(0, 60) || 'Synced',
          updatedAt: serverTimestamp(),
        })
      );
    }
  }
  for (const remoteId of Object.keys(remoteNotes)) {
    const localRec = localDoc.notes[remoteId];
    if (localRec?.deletedAtMs && !activeNoteIds.has(remoteId)) {
      txPromises.push(deleteDoc(doc(db, 'users', uid, 'notes', remoteId)));
    }
  }

  await Promise.all(txPromises);

  const nextPinOn = Boolean(
    nextPin.pinEnabled &&
      /^[a-f0-9]{64}$/.test(nextPin.pinHash || '') &&
      /^[a-f0-9]{16,64}$/.test(nextPin.pinSalt || '')
  );
  try {
    await updateDoc(userRef, {
      name: String(merged.profile?.name || '').slice(0, 80),
      contact: String(merged.profile?.contact || '').slice(0, 120),
      photoData: sanitizePhotoData(merged.profile?.photo),
      balance: clampBalance(nextTotals.balance),
      income: clampBalance(nextTotals.income),
      spent: clampBalance(nextTotals.spent),
      pinEnabled: nextPinOn,
      pinHash: nextPinOn ? nextPin.pinHash : '',
      pinSalt: nextPinOn ? nextPin.pinSalt : '',
      pinLength: safePinLength(nextPinOn, nextPin.pinLength),
      pinQuestion: String(nextPin.pinQuestion || '').slice(0, 160),
      pinAnswerHash: /^[a-f0-9]{64}$/.test(nextPin.pinAnswerHash || '') ? nextPin.pinAnswerHash : '',
      pinAnswerSalt: /^[a-f0-9]{16,64}$/.test(nextPin.pinAnswerSalt || '') ? nextPin.pinAnswerSalt : '',
      customCategories: nextCats,
      syncVersion: nextSyncRev,
      lastTxDeviceId: safeId(deviceId) || 'web-device',
      lastTxClientMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('[PhoneSync] updateDoc(users/' + uid + ') failed:', err);
    throw err;
  }

  return {
    mergedDoc: { ...merged, syncRev: nextSyncRev, updatedAtMs: nowMs },
    uploaded: true,
  };
}
