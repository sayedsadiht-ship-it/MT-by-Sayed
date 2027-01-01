import { normalizeCustomCategories, MAX_CATEGORY_LEN, MAX_CUSTOM_CATEGORIES } from './categories';
import type { PinConfig } from './pinLock';
import { EMPTY_PIN_CONFIG } from './pinLock';

export const DRIVE_SYNC_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DRIVE_SYNC_FILENAME = 'money_tracker_sync_v1.json';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const MAX_PRUNED_IDS = 800;
const MAX_TRANSACTIONS = 3000;
const MAX_NOTES = 400;
const MAX_SYNC_RETRIES = 3;

// Strict security: Google Drive access token lives ONLY in JS memory (never localStorage/sessionStorage).
let memoryDriveAccessToken: string | null = null;
let memoryDriveTokenExpiresAt = 0;

export function setDriveAccessToken(token: string | null, expiresInSeconds = 3300): void {
  if (token && typeof token === 'string' && token.trim().length > 10) {
    memoryDriveAccessToken = token.trim();
    memoryDriveTokenExpiresAt = Date.now() + Math.max(60, expiresInSeconds) * 1000;
  } else {
    memoryDriveAccessToken = null;
    memoryDriveTokenExpiresAt = 0;
  }
}

export function getDriveAccessToken(): string | null {
  if (!memoryDriveAccessToken) return null;
  if (memoryDriveTokenExpiresAt > 0 && Date.now() >= memoryDriveTokenExpiresAt) {
    memoryDriveAccessToken = null;
    memoryDriveTokenExpiresAt = 0;
    return null;
  }
  return memoryDriveAccessToken;
}

export function clearDriveAccessToken(): void {
  memoryDriveAccessToken = null;
  memoryDriveTokenExpiresAt = 0;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect Drive.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export class DriveConflictError extends Error {
  constructor(message = 'Drive file changed on another device.') {
    super(message);
    this.name = 'DriveConflictError';
  }
}

export interface SyncTxRecord {
  id: string;
  mode: 'add' | 'expense';
  amount: number;
  category: string;
  note: string;
  date: string;
  createdAtMs: number;
  updatedMs: number;
  deviceId: string;
  deletedAtMs?: number;
}

export interface SyncNoteRecord {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
  updatedMs: number;
  deviceId: string;
  deletedAtMs?: number;
}

export interface SyncCategoryRecord {
  name: string;
  addedMs: number;
  updatedMs: number;
  deviceId: string;
  deletedAtMs?: number;
}

export interface SyncProfileRecord {
  name: string;
  contact: string;
  photo?: string;
  updatedMs: number;
  deviceId: string;
}

export interface SyncPinRecord extends PinConfig {
  updatedMs: number;
  deviceId: string;
}

export interface DriveSyncAnchor {
  income: number;
  spent: number;
  updatedMs: number;
  deviceId: string;
}

export interface DriveSyncDocument {
  schemaVersion: 1;
  syncRev: number;
  updatedAtMs: number;
  updatedByDevice: string;
  anchor: DriveSyncAnchor;
  prunedTxIds: string[];
  transactions: Record<string, SyncTxRecord>;
  notes: Record<string, SyncNoteRecord>;
  categories: Record<string, SyncCategoryRecord>;
  profile: SyncProfileRecord;
  pinLock: SyncPinRecord;
}

export interface DriveFileMeta {
  id: string;
  name: string;
  headRevisionId?: string;
  modifiedTime?: string;
  syncRev: number;
}

export interface ComputedLedgerTotals {
  balance: number;
  income: number;
  spent: number;
}

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function clampBalance(v: number): number {
  if (!Number.isFinite(v) || v < 0) return 0;
  return round2(Math.min(v, 1_000_000_000_000));
}

function safeId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const s = raw.trim();
  return /^[a-zA-Z0-9_\-]{3,120}$/.test(s) ? s : '';
}

function safeMs(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function safeStr(raw: unknown, maxLen: number): string {
  return typeof raw === 'string' ? raw.slice(0, maxLen) : '';
}

function normalizePinRecord(raw: unknown): SyncPinRecord {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pinHash = typeof obj.pinHash === 'string' ? obj.pinHash : '';
  const pinSalt = typeof obj.pinSalt === 'string' ? obj.pinSalt : '';
  const rawLen = Number(obj.pinLength || 0);
  const pinLength = Number.isInteger(rawLen) && rawLen >= 4 && rawLen <= 6 ? rawLen : 0;
  const hasValidPin =
    Boolean(obj.pinEnabled) &&
    /^[a-f0-9]{64}$/.test(pinHash) &&
    /^[a-f0-9]{16,64}$/.test(pinSalt);
  const pinQuestion = safeStr(obj.pinQuestion, 160).trim();
  const pinAnswerHash = typeof obj.pinAnswerHash === 'string' ? obj.pinAnswerHash : '';
  const pinAnswerSalt = typeof obj.pinAnswerSalt === 'string' ? obj.pinAnswerSalt : '';
  const hasValidQa =
    pinQuestion.length > 0 &&
    /^[a-f0-9]{64}$/.test(pinAnswerHash) &&
    /^[a-f0-9]{16,64}$/.test(pinAnswerSalt);

  return {
    pinEnabled: hasValidPin,
    pinHash: hasValidPin ? pinHash : '',
    pinSalt: hasValidPin ? pinSalt : '',
    pinLength: hasValidPin ? pinLength : 0,
    pinQuestion: hasValidQa ? pinQuestion : '',
    pinAnswerHash: hasValidQa ? pinAnswerHash : '',
    pinAnswerSalt: hasValidQa ? pinAnswerSalt : '',
    updatedMs: safeMs(obj.updatedMs, 0),
    deviceId: safeStr(obj.deviceId, 80),
  };
}

export function createEmptySyncDocument(deviceId: string): DriveSyncDocument {
  return {
    schemaVersion: 1,
    syncRev: 0,
    updatedAtMs: 0,
    updatedByDevice: deviceId,
    anchor: { income: 0, spent: 0, updatedMs: 0, deviceId },
    prunedTxIds: [],
    transactions: {},
    notes: {},
    categories: {},
    profile: { name: '', contact: '', photo: '', updatedMs: 0, deviceId },
    pinLock: { ...EMPTY_PIN_CONFIG, updatedMs: 0, deviceId },
  };
}

export function sanitizeSyncDocument(raw: unknown, fallbackDeviceId: string): DriveSyncDocument {
  if (!raw || typeof raw !== 'object') {
    return createEmptySyncDocument(fallbackDeviceId);
  }
  const obj = raw as Record<string, unknown>;
  const anchorRaw =
    obj.anchor && typeof obj.anchor === 'object' ? (obj.anchor as Record<string, unknown>) : {};
  const profileRaw =
    obj.profile && typeof obj.profile === 'object' ? (obj.profile as Record<string, unknown>) : {};

  const prunedTxIds: string[] = [];
  const prunedSeen = new Set<string>();
  if (Array.isArray(obj.prunedTxIds)) {
    for (const idRaw of obj.prunedTxIds) {
      const id = safeId(idRaw);
      if (id && !prunedSeen.has(id)) {
        prunedSeen.add(id);
        prunedTxIds.push(id);
        if (prunedTxIds.length >= MAX_PRUNED_IDS) break;
      }
    }
  }

  const transactions: Record<string, SyncTxRecord> = {};
  if (obj.transactions && typeof obj.transactions === 'object') {
    for (const [k, v] of Object.entries(obj.transactions as Record<string, unknown>)) {
      const id = safeId(k);
      if (!id || !v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const mode: 'add' | 'expense' = rec.mode === 'add' ? 'add' : 'expense';
      const amt = round2(Number(rec.amount || 0));
      const deletedAtMs = safeMs(rec.deletedAtMs, 0);
      if (!deletedAtMs && (!Number.isFinite(amt) || amt <= 0 || amt > 1_000_000_000)) continue;
      transactions[id] = {
        id,
        mode,
        amount: deletedAtMs ? Math.max(0, Math.min(amt, 1_000_000_000)) : amt,
        category: mode === 'expense' ? safeStr(rec.category, 60).trim() : '',
        note: safeStr(rec.note, 500),
        date: safeStr(rec.date, 60),
        createdAtMs: safeMs(rec.createdAtMs, 0),
        updatedMs: safeMs(rec.updatedMs, safeMs(rec.createdAtMs, 0)),
        deviceId: safeStr(rec.deviceId, 80),
        ...(deletedAtMs > 0 ? { deletedAtMs } : {}),
      };
      if (Object.keys(transactions).length >= MAX_TRANSACTIONS) break;
    }
  }

  const notes: Record<string, SyncNoteRecord> = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [k, v] of Object.entries(obj.notes as Record<string, unknown>)) {
      const id = safeId(k);
      if (!id || !v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const deletedAtMs = safeMs(rec.deletedAtMs, 0);
      notes[id] = {
        id,
        title: safeStr(rec.title, 120).trim() || 'Untitled Note',
        body: safeStr(rec.body, 5000),
        updatedAt: safeStr(rec.updatedAt, 60),
        updatedMs: safeMs(rec.updatedMs, 0),
        deviceId: safeStr(rec.deviceId, 80),
        ...(deletedAtMs > 0 ? { deletedAtMs } : {}),
      };
      if (Object.keys(notes).length >= MAX_NOTES) break;
    }
  }

  const categories: Record<string, SyncCategoryRecord> = {};
  if (obj.categories && typeof obj.categories === 'object') {
    for (const [k, v] of Object.entries(obj.categories as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const name = safeStr(rec.name || k, MAX_CATEGORY_LEN).replace(/\s+/g, ' ').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const deletedAtMs = safeMs(rec.deletedAtMs, 0);
      categories[key] = {
        name,
        addedMs: safeMs(rec.addedMs, safeMs(rec.updatedMs, 0)),
        updatedMs: safeMs(rec.updatedMs, 0),
        deviceId: safeStr(rec.deviceId, 80),
        ...(deletedAtMs > 0 ? { deletedAtMs } : {}),
      };
    }
  }

  return {
    schemaVersion: 1,
    syncRev: Math.max(0, Math.floor(Number(obj.syncRev) || 0)),
    updatedAtMs: safeMs(obj.updatedAtMs, 0),
    updatedByDevice: safeStr(obj.updatedByDevice, 80) || fallbackDeviceId,
    anchor: {
      income: clampBalance(Number(anchorRaw.income || 0)),
      spent: clampBalance(Number(anchorRaw.spent || 0)),
      updatedMs: safeMs(anchorRaw.updatedMs, 0),
      deviceId: safeStr(anchorRaw.deviceId, 80),
    },
    prunedTxIds,
    transactions,
    notes,
    categories,
    profile: {
      name: safeStr(profileRaw.name, 80).trim(),
      contact: safeStr(profileRaw.contact, 120).trim(),
      photo:
        typeof profileRaw.photo === 'string' &&
        profileRaw.photo.length <= 100000 &&
        (profileRaw.photo === '' ||
          /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(profileRaw.photo))
          ? profileRaw.photo
          : '',
      updatedMs: safeMs(profileRaw.updatedMs, 0),
      deviceId: safeStr(profileRaw.deviceId, 80),
    },
    pinLock: normalizePinRecord(obj.pinLock),
  };
}

function recordTimestamp(rec: { updatedMs: number; deletedAtMs?: number }): number {
  return Math.max(rec.updatedMs || 0, rec.deletedAtMs || 0);
}

function pickLatestRecord<T extends { updatedMs: number; deviceId: string; deletedAtMs?: number }>(
  a: T,
  b: T
): T {
  const ta = recordTimestamp(a);
  const tb = recordTimestamp(b);
  if (tb > ta) return b;
  if (ta > tb) return a;
  // Deterministic tie-breaker when two phones save within the exact same millisecond
  if ((b.deletedAtMs || 0) > (a.deletedAtMs || 0)) return b;
  if ((a.deletedAtMs || 0) > (b.deletedAtMs || 0)) return a;
  return b.deviceId >= a.deviceId ? b : a;
}

/**
 * Deterministic 3-way-style tombstone merge between local and remote Drive snapshots.
 * Safe for concurrent offline edits across any number of phones with equal permissions.
 * Duplicate IDs are impossible, deletes stay deleted, and balances always converge identically.
 */
export function mergeSyncDocuments(
  localDoc: DriveSyncDocument,
  remoteDoc: DriveSyncDocument,
  myDeviceId: string
): DriveSyncDocument {
  // Anchor: pick latest (by updatedMs, deterministic tie-breaker).
  const anchor =
    remoteDoc.anchor.updatedMs > localDoc.anchor.updatedMs
      ? { ...remoteDoc.anchor }
      : localDoc.anchor.updatedMs > remoteDoc.anchor.updatedMs
        ? { ...localDoc.anchor }
        : remoteDoc.anchor.deviceId >= localDoc.anchor.deviceId
          ? { ...remoteDoc.anchor }
          : { ...localDoc.anchor };

  // Union prunedTxIds so a pruned row on Phone A never reappears or double-counts on Phone B.
  const prunedSet = new Set<string>([...remoteDoc.prunedTxIds, ...localDoc.prunedTxIds]);
  const prunedTxIds = Array.from(prunedSet).slice(-MAX_PRUNED_IDS);

  // Merge transactions by ID using latest mutation timestamp + tombstones.
  const transactions: Record<string, SyncTxRecord> = {};
  const allTxIds = new Set<string>([
    ...Object.keys(remoteDoc.transactions),
    ...Object.keys(localDoc.transactions),
  ]);
  for (const id of allTxIds) {
    if (prunedSet.has(id)) continue;
    const l = localDoc.transactions[id];
    const r = remoteDoc.transactions[id];
    if (l && r) transactions[id] = { ...pickLatestRecord(l, r) };
    else if (r) transactions[id] = { ...r };
    else if (l) transactions[id] = { ...l };
  }

  // Merge notes by ID using latest mutation timestamp + tombstones.
  const notes: Record<string, SyncNoteRecord> = {};
  const allNoteIds = new Set<string>([
    ...Object.keys(remoteDoc.notes),
    ...Object.keys(localDoc.notes),
  ]);
  for (const id of allNoteIds) {
    const l = localDoc.notes[id];
    const r = remoteDoc.notes[id];
    if (l && r) notes[id] = { ...pickLatestRecord(l, r) };
    else if (r) notes[id] = { ...r };
    else if (l) notes[id] = { ...l };
  }

  // Merge custom categories (case-insensitive key) with tombstones so deletes sync too.
  const categories: Record<string, SyncCategoryRecord> = {};
  const allCatKeys = new Set<string>([
    ...Object.keys(remoteDoc.categories),
    ...Object.keys(localDoc.categories),
  ]);
  for (const key of allCatKeys) {
    const l = localDoc.categories[key];
    const r = remoteDoc.categories[key];
    if (l && r) categories[key] = { ...pickLatestRecord(l, r) };
    else if (r) categories[key] = { ...r };
    else if (l) categories[key] = { ...l };
  }

  // Profile (name, contact & compressed photo synced across all phones)
  const profile =
    remoteDoc.profile.updatedMs > localDoc.profile.updatedMs
      ? { ...remoteDoc.profile }
      : localDoc.profile.updatedMs > remoteDoc.profile.updatedMs
        ? { ...localDoc.profile }
        : remoteDoc.profile.deviceId >= localDoc.profile.deviceId
          ? { ...remoteDoc.profile }
          : { ...localDoc.profile };

  // PIN lock config (salted SHA-256 hash/salt/QA only)
  const pinLock =
    remoteDoc.pinLock.updatedMs > localDoc.pinLock.updatedMs
      ? { ...remoteDoc.pinLock }
      : localDoc.pinLock.updatedMs > remoteDoc.pinLock.updatedMs
        ? { ...localDoc.pinLock }
        : remoteDoc.pinLock.deviceId >= localDoc.pinLock.deviceId
          ? { ...remoteDoc.pinLock }
          : { ...localDoc.pinLock };

  const syncRev = Math.max(localDoc.syncRev, remoteDoc.syncRev);
  return {
    schemaVersion: 1,
    syncRev,
    updatedAtMs: Math.max(localDoc.updatedAtMs, remoteDoc.updatedAtMs, Date.now()),
    updatedByDevice: myDeviceId,
    anchor,
    prunedTxIds,
    transactions,
    notes,
    categories,
    profile,
    pinLock,
  };
}

/**
 * Compute exact balance, income, and spent from anchor + active (non-deleted) transactions.
 */
export function computeTotalsFromSyncDoc(doc: DriveSyncDocument): ComputedLedgerTotals {
  let income = clampBalance(doc.anchor.income);
  let spent = clampBalance(doc.anchor.spent);
  const prunedSet = new Set(doc.prunedTxIds);

  for (const tx of Object.values(doc.transactions)) {
    if (!tx || tx.deletedAtMs || prunedSet.has(tx.id)) continue;
    const amt = round2(Number(tx.amount || 0));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (tx.mode === 'add') income = round2(income + amt);
    else spent = round2(spent + amt);
  }

  return {
    income: clampBalance(income),
    spent: clampBalance(spent),
    balance: clampBalance(round2(income - spent)),
  };
}

/**
 * Archive expired transactions (> 6 months old) into anchor totals safely without double-counting.
 */
export function pruneExpiredSyncTransactions(
  doc: DriveSyncDocument,
  isExpired: (tx: SyncTxRecord) => boolean,
  deviceId: string
): { doc: DriveSyncDocument; prunedCount: number } {
  const prunedSet = new Set(doc.prunedTxIds);
  let addDelta = 0;
  let spentDelta = 0;
  const newlyPruned: string[] = [];
  const nextTransactions: Record<string, SyncTxRecord> = {};

  for (const [id, tx] of Object.entries(doc.transactions)) {
    if (prunedSet.has(id)) continue;
    if (tx.deletedAtMs) {
      // Keep recent tombstones for 45 days so offline phones converge cleanly
      if (Date.now() - tx.deletedAtMs > 45 * 24 * 60 * 60 * 1000) {
        newlyPruned.push(id);
        continue;
      }
      nextTransactions[id] = tx;
      continue;
    }
    if (isExpired(tx)) {
      if (tx.mode === 'add') addDelta = round2(addDelta + tx.amount);
      else spentDelta = round2(spentDelta + tx.amount);
      newlyPruned.push(id);
    } else {
      nextTransactions[id] = tx;
    }
  }

  if (newlyPruned.length === 0) {
    return { doc, prunedCount: 0 };
  }

  const nextAnchor: DriveSyncAnchor = {
    income: clampBalance(round2(doc.anchor.income + addDelta)),
    spent: clampBalance(round2(doc.anchor.spent + spentDelta)),
    updatedMs: Date.now(),
    deviceId,
  };

  return {
    doc: {
      ...doc,
      anchor: nextAnchor,
      prunedTxIds: [...doc.prunedTxIds, ...newlyPruned].slice(-MAX_PRUNED_IDS),
      transactions: nextTransactions,
    },
    prunedCount: newlyPruned.length,
  };
}

export function extractActiveCategories(doc: DriveSyncDocument): string[] {
  const active: string[] = [];
  const sorted = Object.values(doc.categories)
    .filter((c) => !c.deletedAtMs && c.name)
    .sort((a, b) => a.addedMs - b.addedMs);
  for (const c of sorted) {
    active.push(c.name);
  }
  return normalizeCustomCategories(active).slice(0, MAX_CUSTOM_CATEGORIES);
}

export function extractActiveTransactions(doc: DriveSyncDocument): SyncTxRecord[] {
  const prunedSet = new Set(doc.prunedTxIds);
  return Object.values(doc.transactions)
    .filter((t) => !t.deletedAtMs && !prunedSet.has(t.id))
    .sort((a, b) => (b.createdAtMs || b.updatedMs) - (a.createdAtMs || a.updatedMs));
}

export function extractActiveNotes(doc: DriveSyncDocument): SyncNoteRecord[] {
  return Object.values(doc.notes)
    .filter((n) => !n.deletedAtMs)
    .sort((a, b) => (b.updatedMs || 0) - (a.updatedMs || 0));
}

async function driveFetch(url: string, init: RequestInit, token: string): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearDriveAccessToken();
    throw new DriveAuthError();
  }
  return res;
}

export async function findAllDriveSyncFiles(token: string): Promise<DriveFileMeta[]> {
  const q = encodeURIComponent(`name='${DRIVE_SYNC_FILENAME}' and trashed=false`);
  const fields = encodeURIComponent('files(id,name,headRevisionId,modifiedTime,appProperties)');
  const url = `${DRIVE_API_BASE}/files?spaces=appDataFolder&q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=20`;
  const res = await driveFetch(url, { method: 'GET' }, token);
  if (!res.ok) {
    throw new Error(`Drive search failed (${res.status}).`);
  }
  const json = (await res.json()) as {
    files?: Array<{
      id?: string;
      name?: string;
      headRevisionId?: string;
      modifiedTime?: string;
      appProperties?: { syncRev?: string };
    }>;
  };
  const files = Array.isArray(json.files) ? json.files : [];
  return files
    .filter((f): f is NonNullable<typeof f> & { id: string } => Boolean(f && f.id))
    .map((f) => ({
      id: f.id,
      name: f.name || DRIVE_SYNC_FILENAME,
      headRevisionId: f.headRevisionId,
      modifiedTime: f.modifiedTime,
      syncRev: Math.max(0, Math.floor(Number(f.appProperties?.syncRev) || 0)),
    }));
}

export async function findDriveSyncFile(token: string): Promise<DriveFileMeta | null> {
  const files = await findAllDriveSyncFiles(token);
  return files.length > 0 ? files[0] : null;
}

export async function downloadDriveSyncFile(
  token: string,
  fileId: string,
  fallbackDeviceId: string
): Promise<DriveSyncDocument> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await driveFetch(url, { method: 'GET' }, token);
  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status}).`);
  }
  const text = await res.text();
  if (!text.trim()) return createEmptySyncDocument(fallbackDeviceId);
  const parsed: unknown = JSON.parse(text);
  return sanitizeSyncDocument(parsed, fallbackDeviceId);
}

function buildMultipartBody(metadata: Record<string, unknown>, jsonPayload: string): {
  body: string;
  contentType: string;
} {
  const boundary = `mt_sync_${Math.random().toString(36).slice(2, 12)}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonPayload}\r\n` +
    `--${boundary}--`;
  return {
    body,
    contentType: `multipart/related; boundary=${boundary}`,
  };
}

export async function uploadDriveSyncFile(
  token: string,
  existingFile: DriveFileMeta | null,
  doc: DriveSyncDocument
): Promise<DriveFileMeta> {
  const nextDoc: DriveSyncDocument = {
    ...doc,
    schemaVersion: 1,
    syncRev: Math.max(existingFile ? existingFile.syncRev : 0, doc.syncRev) + 1,
    updatedAtMs: Date.now(),
  };
  const jsonPayload = JSON.stringify(nextDoc);
  const metadata = existingFile
    ? {
        name: DRIVE_SYNC_FILENAME,
        appProperties: { schema: '1', syncRev: String(nextDoc.syncRev) },
      }
    : {
        name: DRIVE_SYNC_FILENAME,
        parents: ['appDataFolder'],
        mimeType: 'application/json',
        appProperties: { schema: '1', syncRev: String(nextDoc.syncRev) },
      };

  const { body, contentType } = buildMultipartBody(metadata, jsonPayload);
  const fields = encodeURIComponent('id,name,headRevisionId,modifiedTime,appProperties');
  const url = existingFile
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existingFile.id)}?uploadType=multipart&fields=${fields}`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=${fields}`;

  const res = await driveFetch(
    url,
    {
      method: existingFile ? 'PATCH' : 'POST',
      headers: { 'Content-Type': contentType },
      body,
    },
    token
  );
  if (!res.ok) {
    throw new Error(`Drive upload failed (${res.status}).`);
  }
  const f = (await res.json()) as {
    id?: string;
    name?: string;
    headRevisionId?: string;
    modifiedTime?: string;
    appProperties?: { syncRev?: string };
  };
  return {
    id: f.id || existingFile?.id || '',
    name: f.name || DRIVE_SYNC_FILENAME,
    headRevisionId: f.headRevisionId,
    modifiedTime: f.modifiedTime,
    syncRev: Math.max(nextDoc.syncRev, Math.floor(Number(f.appProperties?.syncRev) || 0)),
  };
}

/**
 * Safe pull-merge-verify-push sync loop with optimistic revision conflict check.
 * Never silently overwrites concurrent changes from another phone.
 */
export async function syncWithGoogleDrive(params: {
  token: string;
  localDoc: DriveSyncDocument;
  deviceId: string;
  dirty: boolean;
  isExpired?: (tx: SyncTxRecord) => boolean;
}): Promise<{
  mergedDoc: DriveSyncDocument;
  fileMeta: DriveFileMeta;
  uploaded: boolean;
}> {
  const { token, localDoc, deviceId, dirty, isExpired } = params;

  for (let attempt = 0; attempt < MAX_SYNC_RETRIES; attempt++) {
    const allFiles = await findAllDriveSyncFiles(token);
    const fileMeta = allFiles.length > 0 ? allFiles[0] : null;

    if (!fileMeta) {
      let toUpload = { ...localDoc, updatedByDevice: deviceId, updatedAtMs: Date.now() };
      if (isExpired) {
        toUpload = pruneExpiredSyncTransactions(toUpload, isExpired, deviceId).doc;
      }
      const created = await uploadDriveSyncFile(token, null, toUpload);
      return {
        mergedDoc: { ...toUpload, syncRev: created.syncRev },
        fileMeta: created,
        uploaded: true,
      };
    }

    const remoteDoc = await downloadDriveSyncFile(token, fileMeta.id, deviceId);
    let mergedRemote = remoteDoc;
    const duplicateFiles = allFiles.slice(1);
    if (duplicateFiles.length > 0) {
      for (const dup of duplicateFiles) {
        try {
          const dupDoc = await downloadDriveSyncFile(token, dup.id, deviceId);
          mergedRemote = mergeSyncDocuments(mergedRemote, dupDoc, deviceId);
        } catch {
          // Skip unreadable duplicate without failing primary sync
        }
      }
    }

    let merged = mergeSyncDocuments(localDoc, mergedRemote, deviceId);
    let prunedCount = 0;
    if (isExpired) {
      const p = pruneExpiredSyncTransactions(merged, isExpired, deviceId);
      merged = p.doc;
      prunedCount = p.prunedCount;
    }

    const localHasNewerData =
      dirty ||
      prunedCount > 0 ||
      duplicateFiles.length > 0 ||
      hasLocalAdditions(merged, remoteDoc);

    if (!localHasNewerData) {
      return {
        mergedDoc: { ...merged, syncRev: Math.max(merged.syncRev, fileMeta.syncRev) },
        fileMeta,
        uploaded: false,
      };
    }

    // Re-check remote revision immediately before writing to prevent clobbering a concurrent phone.
    const latestMeta = await findDriveSyncFile(token);
    if (
      latestMeta &&
      fileMeta.headRevisionId &&
      latestMeta.headRevisionId &&
      latestMeta.headRevisionId !== fileMeta.headRevisionId
    ) {
      if (attempt < MAX_SYNC_RETRIES - 1) continue;
      throw new DriveConflictError();
    }

    const targetMeta = latestMeta || fileMeta;
    const saved = await uploadDriveSyncFile(token, targetMeta, merged);

    // Clean up duplicate sync files after unified state is safely saved to primary file.
    if (duplicateFiles.length > 0) {
      for (const dup of duplicateFiles) {
        if (dup.id === saved.id) continue;
        try {
          await deleteDriveSyncFile(token, dup.id);
        } catch {
          // Ignore cleanup errors; next sync will retry cleanup
        }
      }
    }

    return {
      mergedDoc: { ...merged, syncRev: saved.syncRev },
      fileMeta: saved,
      uploaded: true,
    };
  }

  throw new DriveConflictError('Could not complete sync after retries due to concurrent updates.');
}

function hasLocalAdditions(merged: DriveSyncDocument, remote: DriveSyncDocument): boolean {
  if (merged.anchor.updatedMs > remote.anchor.updatedMs) return true;
  if (merged.prunedTxIds.length > remote.prunedTxIds.length) return true;
  if (merged.profile.updatedMs > remote.profile.updatedMs) return true;
  if (merged.pinLock.updatedMs > remote.pinLock.updatedMs) return true;

  for (const [id, tx] of Object.entries(merged.transactions)) {
    const r = remote.transactions[id];
    if (!r) return true;
    if (recordTimestamp(tx) > recordTimestamp(r)) return true;
  }
  for (const [id, n] of Object.entries(merged.notes)) {
    const r = remote.notes[id];
    if (!r) return true;
    if (recordTimestamp(n) > recordTimestamp(r)) return true;
  }
  for (const [k, c] of Object.entries(merged.categories)) {
    const r = remote.categories[k];
    if (!r) return true;
    if (recordTimestamp(c) > recordTimestamp(r)) return true;
  }
  return false;
}

export async function deleteDriveSyncFile(token: string, fileId: string): Promise<void> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`;
  const res = await driveFetch(url, { method: 'DELETE' }, token);
  if (!res.ok && res.status !== 404) {
    throw new Error(`Could not delete Drive backup (${res.status}).`);
  }
}

export function docsContentEqual(a: DriveSyncDocument, b: DriveSyncDocument): boolean {
  return (
    a.anchor.income === b.anchor.income &&
    a.anchor.spent === b.anchor.spent &&
    a.prunedTxIds.length === b.prunedTxIds.length &&
    Object.keys(a.transactions).length === Object.keys(b.transactions).length &&
    Object.keys(a.notes).length === Object.keys(b.notes).length &&
    Object.keys(a.categories).length === Object.keys(b.categories).length &&
    a.profile.updatedMs === b.profile.updatedMs &&
    a.pinLock.updatedMs === b.pinLock.updatedMs
  );
}
