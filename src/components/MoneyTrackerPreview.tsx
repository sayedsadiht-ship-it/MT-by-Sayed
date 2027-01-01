import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  ArrowLeft,
  Calculator,
  Camera,
  Clock,
  Cloud,
  CloudOff,
  Delete,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  StickyNote,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { auth, db, googleProvider } from '../firebase';
import {
  clearDriveAccessToken,
  computeTotalsFromSyncDoc,
  createEmptySyncDocument,
  deleteDriveSyncFile,
  DriveAuthError,
  DriveConflictError,
  extractActiveCategories,
  extractActiveNotes,
  extractActiveTransactions,
  findDriveSyncFile,
  getDriveAccessToken,
  sanitizeSyncDocument,
  setDriveAccessToken,
  syncWithGoogleDrive,
  type DriveSyncDocument,
  type SyncTxRecord,
} from '../utils/googleDriveSync';
import {
  derivePhoneAuthPassword,
  formatPhoneLabel,
  isPhoneAuthEmail,
  isValidPhoneDigits,
  normalizePhoneDigits,
  phoneToAuthEmail,
  syncPhoneAccountWithFirestore,
} from '../utils/phonePinSync';
import { ADMIN_EMAIL, AdminPanelModal } from './AdminPanelModal';
import { CalculatorModal } from './CalculatorModal';
import { NotesModal, type NoteItem } from './NotesModal';
import {
  BAZAR_SUBCATEGORIES,
  DEFAULT_CATEGORIES,
  formatStoredCategory,
  formatTransportNote,
  getCategoryAccent,
  loadCustomCategories,
  MAX_CATEGORY_LEN,
  MAX_CUSTOM_CATEGORIES,
  MAX_ROUTE_ADDR_LEN,
  normalizeCustomCategories,
  parseStoredCategory,
  parseTransportNote,
  saveCustomCategories,
} from '../utils/categories';
import {
  EMPTY_PIN_CONFIG,
  generateSaltHex,
  hashAnswer,
  hashPin,
  isPinConfigActive,
  isQaConfigured,
  isValidPinFormat,
  type PinConfig,
  verifyAnswer,
  verifyPin,
} from '../utils/pinLock';

export interface UserProfile {
  name: string;
  contact: string;
  photo?: string;
}

export interface TransactionItem {
  id?: string;
  mode: 'add' | 'expense';
  amount: number;
  category?: string;
  note: string;
  date: string;
  createdAtMs?: number;
}

export interface TrackerData {
  balance: number;
  income: number;
  spent: number;
  history: TransactionItem[];
  profile?: UserProfile;
  pinLock?: PinConfig;
}

const STORAGE_KEY = 'moneyTrackerData_offline_local';
const PHOTO_STORAGE_KEY = 'moneyTrackerPhoto_local';
const THEME_KEY = 'moneyTrackerTheme_local';
const PIN_SCOPE_KEY = 'moneyTrackerPinScope_local';
const DEVICE_ID_KEY = 'moneyTrackerDeviceId_local';
const PENDING_OPS_KEY = 'moneyTrackerPendingOps_local';
const SYNC_META_KEY = 'moneyTrackerSyncMeta_local';
const NOTES_KEY = 'moneyTrackerNotes_local';
const PIN_LOCKOUT_KEY = 'moneyTrackerPinLockout_local';
const DRIVE_DOC_KEY = 'moneyTrackerDriveDoc_local';
const DRIVE_DIRTY_KEY = 'moneyTrackerDriveDirty_local';
const DRIVE_LAST_SYNC_KEY = 'moneyTrackerDriveLastSync_local';
const PIN_GRANT_TTL_MS = 3 * 60 * 1000;

function readDriveDirty(): boolean {
  try {
    return localStorage.getItem(DRIVE_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

function saveDriveDirty(dirty: boolean) {
  try {
    if (dirty) localStorage.setItem(DRIVE_DIRTY_KEY, '1');
    else localStorage.removeItem(DRIVE_DIRTY_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

function readDriveLastSyncMs(): number {
  try {
    const raw = Number(localStorage.getItem(DRIVE_LAST_SYNC_KEY) || 0);
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

function saveDriveLastSyncMs(ms: number) {
  try {
    if (ms > 0) localStorage.setItem(DRIVE_LAST_SYNC_KEY, String(Math.floor(ms)));
    else localStorage.removeItem(DRIVE_LAST_SYNC_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalDriveDoc(
  deviceId: string,
  legacyData: TrackerData,
  legacyNotes: NoteItem[],
  legacyCats: string[]
): DriveSyncDocument {
  try {
    const raw = localStorage.getItem(DRIVE_DOC_KEY);
    if (raw) {
      return sanitizeSyncDocument(JSON.parse(raw), deviceId);
    }
  } catch {
    // Fall through to seed from legacy local cache
  }
  const seeded = createEmptySyncDocument(deviceId);
  const now = Date.now();
  let histAdd = 0;
  let histSpent = 0;
  for (const item of legacyData.history) {
    const amt = round2(Number(item.amount || 0));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const id =
      item.id && /^[a-zA-Z0-9_\-]{3,120}$/.test(item.id)
        ? item.id
        : `tx_${item.createdAtMs || now}_${Math.random().toString(36).slice(2, 8)}`;
    const mode: 'add' | 'expense' = item.mode === 'add' ? 'add' : 'expense';
    if (mode === 'add') histAdd = round2(histAdd + amt);
    else histSpent = round2(histSpent + amt);
    const ts = item.createdAtMs && Number.isFinite(item.createdAtMs) ? item.createdAtMs : now;
    seeded.transactions[id] = {
      id,
      mode,
      amount: amt,
      category: mode === 'expense' ? String(item.category || '').slice(0, 60) : '',
      note: String(item.note || '').slice(0, 500),
      date: String(item.date || '').slice(0, 60),
      createdAtMs: ts,
      updatedMs: ts,
      deviceId,
    };
  }
  // Preserve historical totals from pre-migration / older-than-6-month entries.
  const anchorIncome = Math.max(0, round2(Number(legacyData.income || 0) - histAdd));
  const anchorSpent = Math.max(0, round2(Number(legacyData.spent || 0) - histSpent));
  seeded.anchor = {
    income: clampBalance(anchorIncome),
    spent: clampBalance(anchorSpent),
    updatedMs: anchorIncome > 0 || anchorSpent > 0 ? now : 0,
    deviceId,
  };
  for (const n of legacyNotes) {
    if (!n?.id || !/^[a-zA-Z0-9_\-]{3,120}$/.test(n.id)) continue;
    seeded.notes[n.id] = {
      id: n.id,
      title: String(n.title || 'Untitled Note').slice(0, 120),
      body: String(n.body || '').slice(0, 5000),
      updatedAt: String(n.updatedAt || '').slice(0, 60),
      updatedMs: n.updatedMs || now,
      deviceId,
    };
  }
  for (const cat of legacyCats) {
    const cleaned = cat.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_LEN);
    if (!cleaned) continue;
    seeded.categories[cleaned.toLowerCase()] = {
      name: cleaned,
      addedMs: now,
      updatedMs: now,
      deviceId,
    };
  }
  seeded.profile = {
    name: String(legacyData.profile?.name || '').trim().slice(0, 80),
    contact: String(legacyData.profile?.contact || '').trim().slice(0, 120),
    updatedMs: legacyData.profile?.name || legacyData.profile?.contact ? now : 0,
    deviceId,
  };
  const safePin = normalizePinConfig(legacyData.pinLock);
  seeded.pinLock = {
    ...safePin,
    updatedMs: safePin.pinEnabled || safePin.pinQuestion ? now : 0,
    deviceId,
  };
  return seeded;
}

function saveLocalDriveDoc(doc: DriveSyncDocument) {
  try {
    localStorage.setItem(DRIVE_DOC_KEY, JSON.stringify(doc));
  } catch {
    // Ignore storage quota errors
  }
}

function loadPinLockout(): { fails: number; until: number; strikes: number } {
  try {
    const raw = localStorage.getItem(PIN_LOCKOUT_KEY);
    if (!raw) return { fails: 0, until: 0, strikes: 0 };
    const p = JSON.parse(raw);
    const fails = typeof p?.fails === 'number' && p.fails >= 0 && p.fails < 5 ? Math.floor(p.fails) : 0;
    const until = typeof p?.until === 'number' && Number.isFinite(p.until) ? Math.max(0, p.until) : 0;
    const strikes = typeof p?.strikes === 'number' && p.strikes >= 0 ? Math.min(5, Math.floor(p.strikes)) : 0;
    return { fails, until: until > Date.now() ? until : 0, strikes };
  } catch {
    return { fails: 0, until: 0, strikes: 0 };
  }
}

function savePinLockout(fails: number, until: number, strikes: number) {
  try {
    localStorage.setItem(PIN_LOCKOUT_KEY, JSON.stringify({ fails, until, strikes }));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: NoteItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const body: string = typeof entry.body === 'string' ? entry.body.slice(0, 5000) : '';
      const rawTitle: string =
        typeof entry.title === 'string' ? entry.title.trim().slice(0, 120) : '';
      if (!rawTitle && !body.trim()) continue;
      const firstLine = (body.split('\n').find((l: string) => l.trim()) || '').trim().slice(0, 48);
      const updatedMs =
        typeof entry.updatedMs === 'number' && Number.isFinite(entry.updatedMs)
          ? entry.updatedMs
          : Date.now();
      const id =
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id.trim()
          : `note_${updatedMs}_${Math.random().toString(36).slice(2, 8)}`;
      const updatedAt =
        typeof entry.updatedAt === 'string' && entry.updatedAt.trim()
          ? entry.updatedAt
          : getDhakaTimestamp();
      items.push({
        id,
        title: rawTitle || firstLine || 'Untitled Note',
        body,
        updatedAt,
        updatedMs,
      });
    }
    items.sort((a, b) => b.updatedMs - a.updatedMs);
    return items;
  } catch {
    return [];
  }
}

interface PendingOp {
  id: string;
  opType?: 'create' | 'edit' | 'delete';
  txId?: string;
  mode: 'add' | 'expense';
  amount: number;
  category: string;
  note: string;
  dateLabel: string;
  clientCreatedAtMs: number;
  baseVersion: number;
  deviceId: string;
}

interface SyncMeta {
  syncVersion: number;
  firstWinsMode: boolean;
  policyVersion?: number;
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,120}$/.test(existing)) return existing;
    const created = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

function makeTxId(): string {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readPendingOps(): PendingOp[] {
  try {
    const raw = localStorage.getItem(PENDING_OPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (op): op is PendingOp =>
        Boolean(op) &&
        typeof op.id === 'string' &&
        /^[a-zA-Z0-9_\-]+$/.test(op.id) &&
        (op.mode === 'add' || op.mode === 'expense') &&
        (op.opType === 'delete' || (Number.isFinite(Number(op.amount)) && Number(op.amount) > 0))
    );
  } catch {
    return [];
  }
}

function savePendingOps(ops: PendingOp[]) {
  try {
    localStorage.setItem(PENDING_OPS_KEY, JSON.stringify(ops));
  } catch {
    // Ignore storage quota errors
  }
}

function readSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const pv = Number(parsed?.policyVersion) || 1;
      return {
        syncVersion: Math.max(0, Math.floor(Number(parsed?.syncVersion) || 0)),
        // Migrate legacy default (v1) to equal multi-phone merge (false) so no phone's entries get dropped.
        firstWinsMode: pv >= 2 ? parsed?.firstWinsMode === true : false,
        policyVersion: 2,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { syncVersion: 0, firstWinsMode: false, policyVersion: 2 };
}

function saveSyncMeta(meta: SyncMeta) {
  try {
    localStorage.setItem(
      SYNC_META_KEY,
      JSON.stringify({
        syncVersion: Math.max(0, Math.floor(Number(meta.syncVersion) || 0)),
        firstWinsMode: Boolean(meta.firstWinsMode),
        policyVersion: 2,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function applyPendingOverlay(
  base: { balance: number; income: number; spent: number; history: TransactionItem[] },
  ops: PendingOp[]
): { balance: number; income: number; spent: number; history: TransactionItem[] } {
  if (!ops.length) return base;
  let balance = base.balance;
  let income = base.income;
  let spent = base.spent;
  let history = base.history.map((item) => ({ ...item }));
  let changed = false;

  for (const op of ops) {
    const kind = op.opType || 'create';
    if (kind === 'create') {
      if (history.some((h) => h.id === op.id)) continue;
      if (op.mode === 'add') {
        balance = round2(balance + op.amount);
        income = round2(income + op.amount);
      } else {
        balance = Math.max(0, round2(balance - op.amount));
        spent = round2(spent + op.amount);
      }
      history.push({
        id: op.id,
        mode: op.mode,
        amount: op.amount,
        category: op.mode === 'expense' ? op.category : undefined,
        note: op.note,
        date: op.dateLabel,
        createdAtMs: op.clientCreatedAtMs,
      });
      changed = true;
    } else if (kind === 'edit') {
      const targetId = op.txId || op.id;
      const idx = history.findIndex((h) => h.id === targetId);
      if (idx === -1) continue;
      const prev = history[idx];
      const delta = round2(op.amount - prev.amount);
      if (prev.mode === 'add') {
        balance = Math.max(0, round2(balance + delta));
        income = Math.max(0, round2(income + delta));
      } else {
        balance = Math.max(0, round2(balance - delta));
        spent = Math.max(0, round2(spent + delta));
      }
      history[idx] = {
        ...prev,
        amount: op.amount,
        category: prev.mode === 'expense' ? op.category : undefined,
        note: op.note,
        date: op.dateLabel,
      };
      changed = true;
    } else if (kind === 'delete') {
      const targetId = op.txId || op.id;
      const idx = history.findIndex((h) => h.id === targetId);
      if (idx === -1) continue;
      const prev = history[idx];
      if (prev.mode === 'add') {
        balance = Math.max(0, round2(balance - prev.amount));
        income = Math.max(0, round2(income - prev.amount));
      } else {
        balance = round2(balance + prev.amount);
        spent = Math.max(0, round2(spent - prev.amount));
      }
      history.splice(idx, 1);
      changed = true;
    }
  }

  if (!changed) return base;
  history.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return {
    balance: clampBalance(balance),
    income: clampBalance(income),
    spent: clampBalance(spent),
    history,
  };
}

interface PinScope {
  lockApp: boolean;
  lockBalance: boolean;
}

function readPinScope(): PinScope {
  try {
    const raw = localStorage.getItem(PIN_SCOPE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lockApp: parsed?.lockApp !== false,
        lockBalance: parsed?.lockBalance !== false,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { lockApp: true, lockBalance: true };
}

function savePinScope(scope: PinScope) {
  try {
    localStorage.setItem(PIN_SCOPE_KEY, JSON.stringify(scope));
  } catch {
    // Ignore storage quota errors
  }
}
const EMPTY_DATA: TrackerData = {
  balance: 0,
  income: 0,
  spent: 0,
  history: [],
  pinLock: EMPTY_PIN_CONFIG,
};

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function formatMoney(n: number): string {
  return '৳' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
}

function getDhakaNowParts(): { date: string; time: string } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return {
      date: `${get('year')}-${get('month')}-${get('day')}`,
      time: `${hour}:${get('minute')}`,
    };
  } catch {
    const pad = (v: number) => String(v).padStart(2, '0');
    return {
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    };
  }
}

function getDhakaTimestamp(customDate?: string, customTime?: string): string {
  const fallback = getDhakaNowParts();
  const dateStr =
    customDate && /^\d{4}-\d{2}-\d{2}$/.test(customDate) ? customDate : fallback.date;
  const timeStr =
    customTime && /^\d{2}:\d{2}$/.test(customTime) ? customTime : fallback.time;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm)).toLocaleString('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

const MONTH_NAME_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseTxDateParts(dateLabel?: string, fallbackMs?: number): { date: string; time: string } {
  if (dateLabel) {
    const match = String(dateLabel)
      .trim()
      .match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})(?:,\s*(\d{1,2}):(\d{2})\s*(am|pm)?)?/i);
    if (match) {
      const dd = match[1].padStart(2, '0');
      const monKey = match[2].slice(0, 3).toLowerCase();
      const mm = MONTH_NAME_MAP[monKey];
      const yyyy = match[3];
      if (mm) {
        let hour = match[4] ? Number(match[4]) : 12;
        const minute = match[5] ? match[5].padStart(2, '0') : '00';
        const mer = (match[6] || '').toLowerCase();
        if (mer === 'pm' && hour < 12) hour += 12;
        if (mer === 'am' && hour === 12) hour = 0;
        const hh = String(Math.max(0, Math.min(23, hour))).padStart(2, '0');
        return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${minute}` };
      }
    }
  }
  if (fallbackMs && Number.isFinite(fallbackMs)) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date(fallbackMs));
      const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
      const h = get('hour') === '24' ? '00' : get('hour');
      return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${h}:${get('minute')}` };
    } catch {
      // Fallback below
    }
  }
  return getDhakaNowParts();
}

function getMonthKeyFromTx(tx: TransactionItem): string {
  const parts = parseTxDateParts(tx.date, tx.createdAtMs);
  return parts.date.slice(0, 7);
}

function formatMonthHeading(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!yStr || mIdx < 0 || mIdx > 11) return monthKey;
  return `${FULL_MONTH_NAMES[mIdx]} ${yStr}`;
}

function formatMonthShort(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!yStr || mIdx < 0 || mIdx > 11) return monthKey;
  return `${SHORT_MONTH_NAMES[mIdx]} ${yStr}`;
}

function getRollingSixMonthCutoff(): string {
  const nowParts = getDhakaNowParts();
  const [curYear, curMonth] = nowParts.date.split('-').map(Number);
  // Keep current month + previous 5 calendar months (6 months total).
  // Example: Jan -> keeps Aug..Jan (removes Jul); Feb -> keeps Sep..Feb (removes Aug).
  const d = new Date(Date.UTC(curYear, curMonth - 1 - 5, 1));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function isTxExpired(tx: TransactionItem, cutoffMonth: string): boolean {
  const mk = getMonthKeyFromTx(tx);
  return /^\d{4}-\d{2}$/.test(mk) && mk < cutoffMonth;
}

function getMonthOptions(): string[] {
  const keys: string[] = [];
  const nowParts = getDhakaNowParts();
  const [curYear, curMonth] = nowParts.date.split('-').map(Number);
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(curYear, curMonth - 1 - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    keys.push(`${y}-${m}`);
  }
  return keys;
}

function normalizePinConfig(raw: unknown): PinConfig {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const pinEnabled = Boolean(obj.pinEnabled);
    const pinHash = typeof obj.pinHash === 'string' ? obj.pinHash : '';
    const pinSalt = typeof obj.pinSalt === 'string' ? obj.pinSalt : '';
    const rawLen = Number(obj.pinLength || 0);
    const pinLength =
      Number.isInteger(rawLen) && rawLen >= 4 && rawLen <= 6 ? rawLen : 0;
    const pinQuestion =
      typeof obj.pinQuestion === 'string' ? obj.pinQuestion.trim().slice(0, 160) : '';
    const pinAnswerHash = typeof obj.pinAnswerHash === 'string' ? obj.pinAnswerHash : '';
    const pinAnswerSalt = typeof obj.pinAnswerSalt === 'string' ? obj.pinAnswerSalt : '';
    const hasValidQa =
      pinQuestion.length > 0 &&
      /^[a-f0-9]{64}$/.test(pinAnswerHash) &&
      /^[a-f0-9]{16,64}$/.test(pinAnswerSalt);

    const hasValidPin =
      pinEnabled &&
      /^[a-f0-9]{64}$/.test(pinHash) &&
      /^[a-f0-9]{16,64}$/.test(pinSalt);

    return {
      pinEnabled: hasValidPin,
      pinHash: hasValidPin ? pinHash : '',
      pinSalt: hasValidPin ? pinSalt : '',
      pinLength: hasValidPin ? pinLength : 0,
      pinQuestion: hasValidQa ? pinQuestion : '',
      pinAnswerHash: hasValidQa ? pinAnswerHash : '',
      pinAnswerSalt: hasValidQa ? pinAnswerSalt : '',
    };
  }
  return EMPTY_PIN_CONFIG;
}

function readLocalPhoto(): string {
  try {
    const direct = localStorage.getItem(PHOTO_STORAGE_KEY);
    if (direct && direct.startsWith('data:image/')) return direct;
  } catch {
    return '';
  }
  return '';
}

function saveLocalPhoto(photo: string) {
  try {
    if (photo && photo.startsWith('data:image/')) {
      localStorage.setItem(PHOTO_STORAGE_KEY, photo);
    } else {
      localStorage.removeItem(PHOTO_STORAGE_KEY);
    }
  } catch {
    // Ignore local storage quota errors
  }
}

function readStoredData(): TrackerData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const localPhoto = readLocalPhoto();
      return localPhoto
        ? { ...EMPTY_DATA, profile: { name: '', contact: '', photo: localPhoto } }
        : EMPTY_DATA;
    }
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.history) && Number.isFinite(Number(parsed.balance))) {
      const embeddedPhoto =
        parsed.profile &&
        typeof parsed.profile.photo === 'string' &&
        parsed.profile.photo.startsWith('data:image/')
          ? parsed.profile.photo
          : '';
      const photo = embeddedPhoto || readLocalPhoto();
      return {
        balance: round2(parsed.balance),
        income: round2(parsed.income || 0),
        spent: round2(parsed.spent || 0),
        history: parsed.history,
        profile: {
          name: String(parsed.profile?.name || '').trim().slice(0, 80),
          contact: String(parsed.profile?.contact || '').trim().slice(0, 120),
          photo,
        },
        pinLock: normalizePinConfig(parsed.pinLock),
      };
    }
  } catch {
    return EMPTY_DATA;
  }
  return EMPTY_DATA;
}

function getProfileInitial(name?: string): string {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '';
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const encode = (size: number, q: number) => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          return canvas.toDataURL('image/jpeg', q);
        };
        let url = encode(160, 0.72);
        if (!url) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        if (url.length > 85000) url = encode(128, 0.6);
        if (url.length > 98000) url = encode(96, 0.55);
        resolve(url);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function clampBalance(v: number): number {
  if (!Number.isFinite(v) || v < 0) return 0;
  return round2(Math.min(v, 1_000_000_000_000));
}

type PageTab = 'home' | 'history';
type FilterTab = 'All' | 'Added' | 'Expense';
type SyncState = 'offline' | 'syncing' | 'synced' | 'needs_reconnect' | 'error';
type PinMode = 'idle' | 'set' | 'change' | 'disable';

export function MoneyTrackerPreview() {
  const initialStored = useRef<TrackerData>(readStoredData());

  const [data, setData] = useState<TrackerData>(initialStored.current);
  const [page, setPage] = useState<PageTab>('home');
  const [filter, setFilter] = useState<FilterTab>('All');
  const [addOpen, setAddOpen] = useState(false);
  const [balanceAction, setBalanceAction] = useState<'add' | 'less'>('add');

  const [addAmount, setAddAmount] = useState('');
  const [addDate, setAddDate] = useState(() => getDhakaNowParts().date);
  const [addTime, setAddTime] = useState(() => getDhakaNowParts().time);
  const [addNote, setAddNote] = useState('');
  const [addError, setAddError] = useState('');

  const [expenseAmount, setExpenseAmount] = useState('');
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    loadCustomCategories()
  );
  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];
  const [category, setCategory] = useState('');
  const [bazarSub, setBazarSub] = useState('');
  const [transportStart, setTransportStart] = useState('');
  const [transportDest, setTransportDest] = useState('');
  const [customCatOpen, setCustomCatOpen] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');
  const [customCatError, setCustomCatError] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getDhakaNowParts().date);
  const [expenseTime, setExpenseTime] = useState(() => getDhakaNowParts().time);
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseError, setExpenseError] = useState('');

  const addCustomCategory = (rawValue: string, target: 'add' | 'edit') => {
    const cleaned = rawValue.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_LEN);
    const setErr = target === 'add' ? setCustomCatError : setEditCustomCatError;
    if (!cleaned) {
      setErr('Enter a category name.');
      return;
    }
    const lower = cleaned.toLowerCase();
    if (lower.startsWith('bazar - ') || lower === '__custom__') {
      setErr('Choose a different category name.');
      return;
    }
    const existingDefault = DEFAULT_CATEGORIES.find((c) => c.toLowerCase() === lower);
    if (existingDefault) {
      if (target === 'add') {
        setCategory(existingDefault);
        setCustomCatOpen(false);
        setCustomCatInput('');
        setCustomCatError('');
        setExpenseError('');
      } else {
        setEditCategory(existingDefault);
        setEditCustomCatOpen(false);
        setEditCustomCatInput('');
        setEditCustomCatError('');
        setEditError('');
      }
      return;
    }
    const existingCustom = customCategories.find((c) => c.toLowerCase() === lower);
    if (existingCustom) {
      if (target === 'add') {
        setCategory(existingCustom);
        setCustomCatOpen(false);
        setCustomCatInput('');
        setCustomCatError('');
        setExpenseError('');
      } else {
        setEditCategory(existingCustom);
        setEditCustomCatOpen(false);
        setEditCustomCatInput('');
        setEditCustomCatError('');
        setEditError('');
      }
      return;
    }
    if (customCategories.length >= MAX_CUSTOM_CATEGORIES) {
      setErr(`Maximum ${MAX_CUSTOM_CATEGORIES} custom categories allowed.`);
      return;
    }
    const next = [...customCategories, cleaned];
    setCustomCategories(next);
    saveCustomCategories(next);
    void syncCustomCategoryChange('add', cleaned);
    if (target === 'add') {
      setCategory(cleaned);
      setBazarSub('');
      setCustomCatOpen(false);
      setCustomCatInput('');
      setCustomCatError('');
      setExpenseError('');
    } else {
      setEditCategory(cleaned);
      setEditBazarSub('');
      setEditCustomCatOpen(false);
      setEditCustomCatInput('');
      setEditCustomCatError('');
      setEditError('');
    }
  };

  const removeCustomCategory = (name: string) => {
    const next = customCategories.filter((c) => c !== name);
    setCustomCategories(next);
    saveCustomCategories(next);
    void syncCustomCategoryChange('remove', name);
    if (category === name) setCategory('');
    if (editCategory === name) setEditCategory('');
  };

  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [notes, setNotes] = useState<NoteItem[]>(() => loadLocalNotes());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) !== 'light';
    } catch {
      return true;
    }
  });

  const handleSaveNote = (input: { id: string | null; title: string; body: string }): string => {
    const body = input.body.slice(0, 5000);
    const rawTitle = input.title.trim().slice(0, 120);
    const firstLine = (body.split('\n').find((l) => l.trim()) || '').trim().slice(0, 48);
    const title = rawTitle || firstLine || 'Untitled Note';
    const updatedAt = getDhakaTimestamp();
    const updatedMs = Date.now();
    const savedId =
      input.id && input.id.trim()
        ? input.id.trim()
        : `note_${updatedMs}_${Math.random().toString(36).slice(2, 8)}`;

    setNotes((prev) => {
      const exists = prev.some((n) => n.id === savedId);
      const next = exists
        ? prev.map((n) => (n.id === savedId ? { ...n, title, body, updatedAt, updatedMs } : n))
        : [{ id: savedId, title, body, updatedAt, updatedMs }, ...prev];
      next.sort((a, b) => b.updatedMs - a.updatedMs);
      try {
        localStorage.setItem(NOTES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });

    if (/^[a-zA-Z0-9_\-]{3,120}$/.test(savedId)) {
      mutateDriveDoc((doc) => {
        doc.notes[savedId] = {
          id: savedId,
          title,
          body,
          updatedAt: updatedAt.slice(0, 60),
          updatedMs,
          deviceId: deviceIdRef.current,
        };
      });
    }

    return savedId;
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      try {
        localStorage.setItem(NOTES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });

    if (/^[a-zA-Z0-9_\-]{3,120}$/.test(id)) {
      const nowMs = Date.now();
      mutateDriveDoc((doc) => {
        const existing = doc.notes[id];
        doc.notes[id] = {
          id,
          title: existing?.title || 'Deleted Note',
          body: '',
          updatedAt: getDhakaTimestamp().slice(0, 60),
          updatedMs: nowMs,
          deviceId: deviceIdRef.current,
          deletedAtMs: nowMs,
        };
      });
    }
  };
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState(initialStored.current.profile?.name || '');
  const [profileContact, setProfileContact] = useState(
    initialStored.current.profile?.contact || ''
  );
  const [profilePhoto, setProfilePhoto] = useState(initialStored.current.profile?.photo || '');
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Firebase Auth & Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('offline');
  const [driveConnected, setDriveConnected] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const [driveLastSyncMs, setDriveLastSyncMs] = useState<number>(() => readDriveLastSyncMs());
  const [confirmResetDriveOpen, setConfirmResetDriveOpen] = useState(false);
  const [resetDriveBusy, setResetDriveBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [phoneLoginInput, setPhoneLoginInput] = useState('');
  const [phonePinInput, setPhonePinInput] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [netLabel, setNetLabel] = useState<string>(() => {
    try {
      const conn = (navigator as Navigator & { connection?: { type?: string } }).connection;
      if (conn?.type === 'wifi') return 'Wi-Fi';
      if (conn?.type === 'cellular') return 'Mobile Data';
    } catch {
      // Ignore unsupported connection API
    }
    return 'Online';
  });
  const [pendingOps, setPendingOps] = useState<PendingOp[]>(() => readPendingOps());
  const [firstWinsMode, setFirstWinsMode] = useState<boolean>(() => readSyncMeta().firstWinsMode);
  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const pendingOpsRef = useRef<PendingOp[]>(pendingOps);
  pendingOpsRef.current = pendingOps;
  const firstWinsRef = useRef<boolean>(firstWinsMode);
  firstWinsRef.current = firstWinsMode;
  const syncVersionRef = useRef<number>(readSyncMeta().syncVersion);
  const flushInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const driveDocRef = useRef<DriveSyncDocument>(
    readLocalDriveDoc(deviceIdRef.current, initialStored.current, notes, customCategories)
  );
  const driveDirtyRef = useRef<boolean>(readDriveDirty());
  const userRef = useRef<FirebaseUser | null>(user);
  userRef.current = user;
  const onlineRef = useRef<boolean>(online);
  onlineRef.current = online;
  const customCategoriesRef = useRef<string[]>(customCategories);
  customCategoriesRef.current = customCategories;
  const notesRef = useRef<NoteItem[]>(notes);
  notesRef.current = notes;
  const dataRef = useRef<TrackerData>(data);
  dataRef.current = data;

  function applyDriveDocToUi(merged: DriveSyncDocument) {
    const cutoff = getRollingSixMonthCutoff();
    const activeTxs = extractActiveTransactions(merged).filter(
      (tx) => !isTxExpired({ id: tx.id, mode: tx.mode, amount: tx.amount, category: tx.category, note: tx.note, date: tx.date, createdAtMs: tx.createdAtMs }, cutoff)
    );
    const totals = computeTotalsFromSyncDoc(merged);
    const history: TransactionItem[] = activeTxs.map((t) => ({
      id: t.id,
      mode: t.mode,
      amount: t.amount,
      ...(t.mode === 'expense' && t.category ? { category: t.category } : {}),
      note: t.note,
      date: t.date,
      createdAtMs: t.createdAtMs,
    }));

    const activeUser = userRef.current;
    const activeAccountInfo = activeUser
      ? isPhoneAuthEmail(activeUser.email)
        ? formatPhoneLabel(activeUser.email)
        : activeUser.email || ''
      : '';
    const hasRemoteProfile = (merged.profile.updatedMs || 0) > 0;
    const syncedPhoto = hasRemoteProfile
      ? merged.profile.photo || ''
      : merged.profile.photo || dataRef.current.profile?.photo || readLocalPhoto();
    const syncedName = hasRemoteProfile
      ? merged.profile.name || ''
      : merged.profile.name || dataRef.current.profile?.name || '';
    const syncedContact =
      merged.profile.contact || activeAccountInfo || dataRef.current.profile?.contact || '';
    saveLocalPhoto(syncedPhoto);
    const nextPin = normalizePinConfig(merged.pinLock);
    const nextData: TrackerData = {
      balance: totals.balance,
      income: totals.income,
      spent: totals.spent,
      history,
      profile: {
        name: syncedName,
        contact: syncedContact,
        photo: syncedPhoto,
      },
      pinLock: nextPin,
    };
    dataRef.current = nextData;
    setData(nextData);
    writeLocalCache(nextData);

    const nextNotes: NoteItem[] = extractActiveNotes(merged).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      updatedAt: n.updatedAt || getDhakaTimestamp(),
      updatedMs: n.updatedMs || Date.now(),
    }));
    notesRef.current = nextNotes;
    setNotes(nextNotes);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(nextNotes));
    } catch {
      // Ignore storage quota errors
    }

    const nextCats = extractActiveCategories(merged);
    customCategoriesRef.current = nextCats;
    setCustomCategories(nextCats);
    saveCustomCategories(nextCats);

    const activeUid = userRef.current?.uid;
    if (
      activeUid &&
      isPinConfigActive(nextPin) &&
      pinScopeRef.current.lockApp &&
      unlockedUidRef.current !== activeUid
    ) {
      pinPurposeRef.current = 'app';
      setIsLocked(true);
    }
  }

  function mutateDriveDoc(mutator: (doc: DriveSyncDocument) => void, triggerSync = true) {
    const nextDoc: DriveSyncDocument = {
      ...driveDocRef.current,
      anchor: { ...driveDocRef.current.anchor },
      prunedTxIds: [...driveDocRef.current.prunedTxIds],
      transactions: { ...driveDocRef.current.transactions },
      notes: { ...driveDocRef.current.notes },
      categories: { ...driveDocRef.current.categories },
      profile: { ...driveDocRef.current.profile },
      pinLock: { ...driveDocRef.current.pinLock },
    };
    mutator(nextDoc);
    nextDoc.updatedAtMs = Date.now();
    nextDoc.updatedByDevice = deviceIdRef.current;
    driveDocRef.current = nextDoc;
    saveLocalDriveDoc(nextDoc);
    driveDirtyRef.current = true;
    saveDriveDirty(true);

    if (triggerSync && userRef.current && onlineRef.current && canCloudSync(userRef.current)) {
      void flushPendingQueue(false);
    } else if (userRef.current && !onlineRef.current) {
      setSyncState('offline');
    } else if (userRef.current && !canCloudSync(userRef.current)) {
      setDriveConnected(false);
      setSyncState('needs_reconnect');
    }
  }

  async function syncCustomCategoryChange(action: 'add' | 'remove', catName: string) {
    const cleaned = catName.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_LEN);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    const nowMs = Date.now();
    mutateDriveDoc((doc) => {
      if (action === 'add') {
        const prev = doc.categories[key];
        doc.categories[key] = {
          name: cleaned,
          addedMs: prev && !prev.deletedAtMs ? prev.addedMs : nowMs,
          updatedMs: nowMs,
          deviceId: deviceIdRef.current,
        };
      } else {
        const prev = doc.categories[key];
        doc.categories[key] = {
          name: prev?.name || cleaned,
          addedMs: prev?.addedMs || nowMs,
          updatedMs: nowMs,
          deviceId: deviceIdRef.current,
          deletedAtMs: nowMs,
        };
      }
    });
  }

  // PIN Lock state
  const [pinScope, setPinScope] = useState<PinScope>(() => readPinScope());
  const pinScopeRef = useRef<PinScope>(pinScope);
  pinScopeRef.current = pinScope;
  const [isLocked, setIsLocked] = useState<boolean>(
    () => isPinConfigActive(initialStored.current.pinLock) && readPinScope().lockApp
  );
  const [splashStage, setSplashStage] = useState<'visible' | 'leaving' | 'done'>('visible');
  const [balancePinOpen, setBalancePinOpen] = useState(false);

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => setSplashStage('leaving'), 680);
    const doneTimer = window.setTimeout(() => setSplashStage('done'), 1050);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);
  const unlockedUidRef = useRef<string | null>(null);
  const [pinEntry, setPinEntry] = useState('');
  const [pinUnlockError, setPinUnlockError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(() => loadPinLockout().fails);
  const [cooldownUntil, setCooldownUntil] = useState(() => loadPinLockout().until);
  const pinStrikesRef = useRef<number>(loadPinLockout().strikes);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [lockView, setLockView] = useState<'keypad' | 'forgot' | 'newPin'>('keypad');
  const [pinShake, setPinShake] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetNewPin, setResetNewPin] = useState('');
  const [resetConfirmPin, setResetConfirmPin] = useState('');
  const [forgotAnswerInput, setForgotAnswerInput] = useState('');
  const [forgotQaError, setForgotQaError] = useState('');
  const [forgotQaBusy, setForgotQaBusy] = useState(false);
  const verifySeqRef = useRef(0);
  const clearPinTimerRef = useRef<number | null>(null);
  const pinPurposeRef = useRef<'app' | 'balance' | 'editTx' | 'deleteTx' | 'resetDrive'>('app');
  const pinGrantRef = useRef<{
    purpose: 'balance' | 'editTx' | 'deleteTx' | 'resetDrive';
    txId?: string;
    expiresAt: number;
  } | null>(null);
  const [pinPopupTitle, setPinPopupTitle] = useState('PIN to Edit Balance');
  const pendingTxTargetRef = useRef<TransactionItem | null>(null);

  function issuePinGrant(
    purpose: 'balance' | 'editTx' | 'deleteTx' | 'resetDrive',
    txId?: string
  ) {
    pinGrantRef.current = {
      purpose,
      txId,
      expiresAt: Date.now() + PIN_GRANT_TTL_MS,
    };
  }

  function clearPinGrant() {
    pinGrantRef.current = null;
  }

  function consumePinGrant(
    purpose: 'balance' | 'editTx' | 'deleteTx' | 'resetDrive',
    txId?: string
  ): boolean {
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      pinGrantRef.current = null;
      return false;
    }
    const g = pinGrantRef.current;
    pinGrantRef.current = null;
    if (!g) return false;
    if (g.purpose !== purpose) return false;
    if (Date.now() > g.expiresAt) return false;
    if ((purpose === 'editTx' || purpose === 'deleteTx') && g.txId !== txId) return false;
    return true;
  }
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [activeMonthKey, setActiveMonthKey] = useState<string>(() =>
    getDhakaNowParts().date.slice(0, 7)
  );
  const pruningIdsRef = useRef<Set<string>>(new Set());
  const [pinRequiredModalOpen, setPinRequiredModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editBazarSub, setEditBazarSub] = useState('');
  const [editTransportStart, setEditTransportStart] = useState('');
  const [editTransportDest, setEditTransportDest] = useState('');
  const [editCustomCatOpen, setEditCustomCatOpen] = useState(false);
  const [editCustomCatInput, setEditCustomCatInput] = useState('');
  const [editCustomCatError, setEditCustomCatError] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState('');
  const [deletingTx, setDeletingTx] = useState<TransactionItem | null>(null);
  const [deleteError, setDeleteError] = useState('');

  // PIN Settings form state inside Profile Modal
  const [pinMode, setPinMode] = useState<PinMode>('idle');
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinFormError, setPinFormError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  // Custom Recovery Q&A form state inside Profile Modal
  const [qaOpen, setQaOpen] = useState(false);
  const [qaQuestionInput, setQaQuestionInput] = useState('');
  const [qaAnswerInput, setQaAnswerInput] = useState('');
  const [qaError, setQaError] = useState('');
  const [qaBusy, setQaBusy] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setCooldownLeft(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownLeft(rem);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  useEffect(() => {
    return () => {
      if (clearPinTimerRef.current !== null) {
        window.clearTimeout(clearPinTimerRef.current);
      }
    };
  }, []);

  // Keep rolling 6-month history window automatically up to date across month rollovers
  useEffect(() => {
    const runLocalRolloverPrune = () => {
      const nowMonth = getDhakaNowParts().date.slice(0, 7);
      const cutoff = getRollingSixMonthCutoff();
      setActiveMonthKey((prev) => (prev === nowMonth ? prev : nowMonth));
      setSelectedMonth((prev) => (prev !== 'all' && prev < cutoff ? 'all' : prev));

      const currentHistory = dataRef.current.history;
      const kept = currentHistory.filter((tx) => !isTxExpired(tx, cutoff));
      if (kept.length !== currentHistory.length) {
        // Archive expired history rows into the Drive sync anchor so totals never change.
        const expired = currentHistory.filter((tx) => isTxExpired(tx, cutoff));
        mutateDriveDoc((syncDoc) => {
          const prunedSet = new Set(syncDoc.prunedTxIds);
          let addDelta = 0;
          let spentDelta = 0;
          const addedIds: string[] = [];
          for (const tx of expired) {
            if (!tx.id || prunedSet.has(tx.id)) continue;
            if (tx.mode === 'add') addDelta = round2(addDelta + tx.amount);
            else spentDelta = round2(spentDelta + tx.amount);
            delete syncDoc.transactions[tx.id];
            addedIds.push(tx.id);
          }
          if (addedIds.length > 0) {
            syncDoc.anchor = {
              income: clampBalance(round2(syncDoc.anchor.income + addDelta)),
              spent: clampBalance(round2(syncDoc.anchor.spent + spentDelta)),
              updatedMs: Date.now(),
              deviceId: deviceIdRef.current,
            };
            syncDoc.prunedTxIds = [...syncDoc.prunedTxIds, ...addedIds].slice(-800);
          }
        });
        const next: TrackerData = { ...dataRef.current, history: kept };
        dataRef.current = next;
        setData(next);
        writeLocalCache(next);
      }
    };

    runLocalRolloverPrune();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runLocalRolloverPrune();
        if (userRef.current && onlineRef.current && canCloudSync(userRef.current)) {
          void flushPendingQueue(false);
        }
      }
    };
    const handleFocus = () => {
      runLocalRolloverPrune();
      if (userRef.current && onlineRef.current && canCloudSync(userRef.current)) {
        void flushPendingQueue(false);
      }
    };
    const pollTimer = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        userRef.current &&
        onlineRef.current &&
        canCloudSync(userRef.current)
      ) {
        void flushPendingQueue(false);
      }
    }, 20_000);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Track Wi-Fi / Mobile Data online/offline status & auto-sync on reconnect
  useEffect(() => {
    const readNetLabel = () => {
      try {
        const conn = (navigator as Navigator & { connection?: { type?: string } }).connection;
        if (conn?.type === 'wifi') return 'Wi-Fi';
        if (conn?.type === 'cellular') return 'Mobile Data';
      } catch {
        // Ignore unsupported connection API
      }
      return 'Online';
    };
    const handleOnline = () => {
      setOnline(true);
      onlineRef.current = true;
      setNetLabel(readNetLabel());
      if (userRef.current) {
        if (canCloudSync(userRef.current)) void flushPendingQueue(false);
        else setSyncState('needs_reconnect');
      }
    };
    const handleOffline = () => {
      setOnline(false);
      onlineRef.current = false;
      setSyncState('offline');
    };
    const conn = (
      navigator as Navigator & {
        connection?: EventTarget & { type?: string };
      }
    ).connection;
    const handleConnChange = () => {
      const nowOnline = navigator.onLine !== false;
      setOnline(nowOnline);
      onlineRef.current = nowOnline;
      setNetLabel(readNetLabel());
      if (nowOnline && userRef.current) {
        if (canCloudSync(userRef.current)) void flushPendingQueue(false);
        else setSyncState('needs_reconnect');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    conn?.addEventListener?.('change', handleConnChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      conn?.removeEventListener?.('change', handleConnChange);
    };
  }, []);

  // Listen to Firebase Auth state (used for Google identity + Admin access)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setAccountError('');
      if (!currentUser) {
        clearDriveAccessToken();
        setDriveConnected(false);
        setSyncState('offline');
        unlockedUidRef.current = null;
      } else {
        const isPhone = isPhoneAuthEmail(currentUser.email);
        const ready = isPhone || Boolean(getDriveAccessToken());
        setDriveConnected(ready);
        if (!onlineRef.current) setSyncState('offline');
        else if (!ready) setSyncState('needs_reconnect');
        else void flushPendingQueue(false);
      }
    });
    return unsubscribe;
  }, []);

  function writeLocalCache(next: TrackerData) {
    try {
      const localPhoto = next.profile?.photo ?? dataRef.current.profile?.photo ?? readLocalPhoto();
      const cachePayload: TrackerData = {
        ...next,
        profile: {
          name: (next.profile?.name || '').trim().slice(0, 80),
          contact: (next.profile?.contact || '').trim().slice(0, 120),
          photo: localPhoto,
        },
        pinLock: normalizePinConfig(next.pinLock),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachePayload));
      saveLocalPhoto(localPhoto);
    } catch {
      // Ignore storage quota issues
    }
  }

  function persistLocal(next: TrackerData, message?: string) {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      if (next.profile?.photo !== undefined) {
        saveLocalPhoto(next.profile.photo);
      }
      if (message) setNotice(message);
    } catch {
      setNotice('Could not save data. Free up browser storage.');
    }
  }

  function updatePendingQueue(nextOps: PendingOp[]) {
    pendingOpsRef.current = nextOps;
    savePendingOps(nextOps);
    setPendingOps(nextOps);
  }

  function updateSyncVersion(nextVer: number) {
    const safeVer = Math.max(0, Math.floor(Number(nextVer) || 0));
    syncVersionRef.current = safeVer;
    saveSyncMeta({ syncVersion: safeVer, firstWinsMode: firstWinsRef.current });
  }

  function toggleFirstWinsMode() {
    setFirstWinsMode((prev) => {
      const next = !prev;
      firstWinsRef.current = next;
      saveSyncMeta({ syncVersion: syncVersionRef.current, firstWinsMode: next });
      return next;
    });
  }

  function canCloudSync(u: FirebaseUser | null | undefined): boolean {
    if (!u) return false;
    return isPhoneAuthEmail(u.email) || Boolean(getDriveAccessToken());
  }

  async function flushPendingQueue(manualTrigger = false, isNewSignup = false) {
    const currentUser = userRef.current;
    if (!currentUser) return;
    const isPhone = isPhoneAuthEmail(currentUser.email);
    if (!onlineRef.current) {
      setSyncState('offline');
      if (manualTrigger) {
        setNotice('You are offline — changes will auto-sync when online.');
      }
      return;
    }

    if (isPhone) {
      if (flushInFlightRef.current) {
        syncQueuedRef.current = true;
        return;
      }
      flushInFlightRef.current = true;
      syncQueuedRef.current = false;
      setSyncState('syncing');
      setAccountError('');
      try {
        const result = await syncPhoneAccountWithFirestore({
          db,
          uid: currentUser.uid,
          localDoc: driveDocRef.current,
          deviceId: deviceIdRef.current,
          dirty: driveDirtyRef.current || pendingOpsRef.current.length > 0,
          isNewSignup,
        });
        driveDocRef.current = result.mergedDoc;
        saveLocalDriveDoc(result.mergedDoc);
        driveDirtyRef.current = false;
        saveDriveDirty(false);
        updateSyncVersion(result.mergedDoc.syncRev);
        updatePendingQueue([]);

        const nowMs = Date.now();
        setDriveLastSyncMs(nowMs);
        saveDriveLastSyncMs(nowMs);
        applyDriveDocToUi(result.mergedDoc);
        setDriveConnected(true);
        setSyncState(onlineRef.current ? 'synced' : 'offline');
        if (manualTrigger) {
          setNotice(result.uploaded ? 'Synced to cloud!' : 'All data is up to date.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setSyncState(onlineRef.current ? 'error' : 'offline');
        if (manualTrigger) {
          setAccountError(msg || 'Cloud sync paused — will retry automatically.');
        }
      } finally {
        flushInFlightRef.current = false;
        if (syncQueuedRef.current && onlineRef.current && canCloudSync(userRef.current)) {
          syncQueuedRef.current = false;
          window.setTimeout(() => void flushPendingQueue(false), 250);
        }
      }
      return;
    }

    const token = getDriveAccessToken();
    if (!token) {
      setDriveConnected(false);
      setSyncState('needs_reconnect');
      if (manualTrigger) {
        setNotice('Tap "Reconnect Google Drive" to resume sync.');
      }
      return;
    }
    if (flushInFlightRef.current) {
      syncQueuedRef.current = true;
      return;
    }

    flushInFlightRef.current = true;
    syncQueuedRef.current = false;
    setSyncState('syncing');
    setAccountError('');

    try {
      const cutoff = getRollingSixMonthCutoff();
      const result = await syncWithGoogleDrive({
        token,
        localDoc: driveDocRef.current,
        deviceId: deviceIdRef.current,
        dirty: driveDirtyRef.current || pendingOpsRef.current.length > 0,
        isExpired: (tx: SyncTxRecord) =>
          isTxExpired(
            {
              id: tx.id,
              mode: tx.mode,
              amount: tx.amount,
              category: tx.category,
              note: tx.note,
              date: tx.date,
              createdAtMs: tx.createdAtMs,
            },
            cutoff
          ),
      });

      driveDocRef.current = result.mergedDoc;
      saveLocalDriveDoc(result.mergedDoc);
      driveDirtyRef.current = false;
      saveDriveDirty(false);
      updateSyncVersion(result.fileMeta.syncRev);
      updatePendingQueue([]);

      const nowMs = Date.now();
      setDriveLastSyncMs(nowMs);
      saveDriveLastSyncMs(nowMs);
      applyDriveDocToUi(result.mergedDoc);

      setDriveConnected(true);
      setSyncState(onlineRef.current ? 'synced' : 'offline');
      if (manualTrigger) {
        setNotice(result.uploaded ? 'Synced with Google Drive.' : 'Google Drive is up to date.');
      }
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveConnected(false);
        setSyncState('needs_reconnect');
        setAccountError('Google Drive session expired. Tap Reconnect Drive to continue.');
      } else if (error instanceof DriveConflictError) {
        setSyncState('error');
        if (manualTrigger) {
          setNotice('Another device updated Drive at the same time. Retrying...');
        }
        syncQueuedRef.current = true;
      } else {
        setSyncState(onlineRef.current ? 'error' : 'offline');
        if (manualTrigger) {
          setNotice('Could not sync with Google Drive yet — will retry automatically.');
        }
      }
    } finally {
      flushInFlightRef.current = false;
      if (syncQueuedRef.current && onlineRef.current && canCloudSync(userRef.current)) {
        syncQueuedRef.current = false;
        window.setTimeout(() => void flushPendingQueue(false), 250);
      }
    }
  }

  async function handlePhonePinAuth(mode: 'login' | 'signup') {
    setAccountError('');
    if (!onlineRef.current) {
      setAccountError('Connect to Wi-Fi or Mobile Data first.');
      return;
    }
    const digits = normalizePhoneDigits(phoneLoginInput);
    if (!isValidPhoneDigits(digits)) {
      setAccountError('Enter a valid phone number (7–15 digits).');
      return;
    }
    const cleanPin = phonePinInput.replace(/\D+/g, '');
    if (!isValidPinFormat(cleanPin)) {
      setAccountError('Enter a 4–6 digit numeric PIN.');
      return;
    }
    setAuthBusy(true);
    try {
      const synthEmail = phoneToAuthEmail(digits);
      const derivedPass = await derivePhoneAuthPassword(digits, cleanPin);

      // Build matching local salted SHA-256 PIN lock so the SAME PIN unlocks edits/deletes
      const salt = generateSaltHex();
      const pinHash = await hashPin(cleanPin, salt);
      const samePinCfg: PinConfig = {
        ...EMPTY_PIN_CONFIG,
        pinEnabled: true,
        pinHash,
        pinSalt: salt,
        pinLength: cleanPin.length,
      };

      // Default: use the exact same account PIN for App Lock + Balance/Transaction Edit Lock
      updatePinScope({ lockApp: true, lockBalance: true });

      let signedInUser: FirebaseUser;
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, synthEmail, derivedPass);
        signedInUser = cred.user;
        await signedInUser.getIdToken(true);
        const existingPhoto = dataRef.current.profile?.photo || readLocalPhoto();
        const nextProfile = {
          name: dataRef.current.profile?.name || '',
          contact: digits,
          photo: existingPhoto,
        };
        const nextPin = samePinCfg;
        const nextLocal: TrackerData = {
          ...dataRef.current,
          profile: nextProfile,
          pinLock: nextPin,
        };
        dataRef.current = nextLocal;
        setData(nextLocal);
        writeLocalCache(nextLocal);
        const docSnap = { ...driveDocRef.current };
        docSnap.profile = {
          name: nextProfile.name,
          contact: nextProfile.contact,
          photo: nextProfile.photo,
          updatedMs: Date.now(),
          deviceId: deviceIdRef.current,
        };
        docSnap.pinLock = {
          pinEnabled: nextPin.pinEnabled,
          pinHash: nextPin.pinHash,
          pinSalt: nextPin.pinSalt,
          pinLength: nextPin.pinLength ?? 0,
          pinQuestion: nextPin.pinQuestion ?? '',
          pinAnswerHash: nextPin.pinAnswerHash ?? '',
          pinAnswerSalt: nextPin.pinAnswerSalt ?? '',
          updatedMs: Date.now(),
          deviceId: deviceIdRef.current,
        };
        driveDocRef.current = docSnap;
        saveLocalDriveDoc(docSnap);
        driveDirtyRef.current = true;
        saveDriveDirty(true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, synthEmail, derivedPass);
        signedInUser = cred.user;
        await signedInUser.getIdToken(true);
        // Fresh phone login: pull remote profile, photo, name, PIN, balance & history first!
        driveDocRef.current = createEmptySyncDocument(deviceIdRef.current);
        saveLocalDriveDoc(driveDocRef.current);
        driveDirtyRef.current = false;
        saveDriveDirty(false);
        updatePendingQueue([]);
        const nextLocal: TrackerData = {
          ...dataRef.current,
          profile: {
            name: '',
            contact: digits,
            photo: '',
          },
          pinLock: samePinCfg,
        };
        saveLocalPhoto('');
        dataRef.current = nextLocal;
        setData(nextLocal);
        writeLocalCache(nextLocal);
      }

      userRef.current = signedInUser;
      setUser(signedInUser);
      setDriveConnected(true);
      setPhonePinInput('');
      setProfileContact(digits);
      unlockedUidRef.current = signedInUser.uid;
      await flushPendingQueue(true, mode === 'signup');
      setNotice(
        mode === 'signup'
          ? 'Account created! Same PIN locks app & edits.'
          : 'Logged in! All data, name & photo synced.'
      );
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setAccountError('This phone number already has an account. Tap "Login".');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAccountError('Wrong phone number or PIN. Check digits or tap "Create Account".');
      } else if (code === 'auth/operation-not-allowed') {
        setAccountError('Enable Email/Password sign-in once in Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/too-many-requests') {
        setAccountError('Too many attempts. Please wait a minute and try again.');
      } else {
        setAccountError('Could not connect. Check internet and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setAccountError('');
    setAuthBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = cred?.accessToken || null;
      if (accessToken) {
        setDriveAccessToken(accessToken, 3300);
        setDriveConnected(true);
        setNotice('Connected to Google Drive. Syncing...');
        await flushPendingQueue(false);
      } else {
        setDriveConnected(false);
        setSyncState('needs_reconnect');
        setAccountError('Could not get Google Drive permission. Tap Reconnect Drive to grant access.');
      }
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAccountError('Sign-in popup was closed.');
      } else if (code === 'auth/popup-blocked') {
        setAccountError('Popup blocked by browser. Allow popups and try again.');
      } else {
        setAccountError('Could not sign in with Google. Try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleReconnectDrive() {
    if (!userRef.current) {
      await handleGoogleSignIn();
      return;
    }
    setAccountError('');
    setAuthBusy(true);
    try {
      const result = await reauthenticateWithPopup(userRef.current, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = cred?.accessToken || null;
      if (accessToken) {
        setDriveAccessToken(accessToken, 3300);
        setDriveConnected(true);
        setNotice('Google Drive reconnected. Syncing...');
        await flushPendingQueue(true);
      } else {
        setAccountError('Drive access token was not returned. Please try again.');
      }
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAccountError('Drive reconnect popup was closed.');
      } else if (code === 'auth/user-mismatch') {
        setAccountError('Please select the same Google account.');
      } else {
        setAccountError('Could not reconnect Google Drive. Try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  function requestResetDriveBackup() {
    setAccountError('');
    if (!getDriveAccessToken()) {
      setAccountError('Reconnect Google Drive first before resetting cloud backup.');
      return;
    }
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      setPinRequiredModalOpen(true);
      return;
    }
    openPinVerificationPopup('resetDrive', 'PIN to Reset Cloud Sync');
  }

  async function handleResetDriveBackup() {
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      clearPinGrant();
      setConfirmResetDriveOpen(false);
      setPinRequiredModalOpen(true);
      return;
    }
    if (!consumePinGrant('resetDrive')) {
      setConfirmResetDriveOpen(false);
      openPinVerificationPopup('resetDrive', 'PIN to Reset Cloud Sync');
      return;
    }
    const token = getDriveAccessToken();
    if (!token) {
      setConfirmResetDriveOpen(false);
      setAccountError('Reconnect Google Drive first before resetting cloud backup.');
      return;
    }
    setResetDriveBusy(true);
    setAccountError('');
    try {
      const fileMeta = await findDriveSyncFile(token);
      if (fileMeta?.id) {
        await deleteDriveSyncFile(token, fileMeta.id);
      }
      setConfirmResetDriveOpen(false);
      driveDirtyRef.current = true;
      saveDriveDirty(true);
      setNotice('Old Drive backup removed. Uploading fresh local copy...');
      await flushPendingQueue(true);
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveConnected(false);
        setSyncState('needs_reconnect');
        setAccountError('Google Drive session expired. Reconnect to continue.');
      } else {
        setAccountError('Could not reset Google Drive backup.');
      }
    } finally {
      setResetDriveBusy(false);
    }
  }

  async function handleSignOut() {
    setAuthBusy(true);
    setAccountError('');
    try {
      clearDriveAccessToken();
      await signOut(auth);
      setDriveConnected(false);
      setSyncState('offline');
      setIsLocked(false);
      setPinEntry('');
      setPinUnlockError('');
      setPinMode('idle');
      setNotice('Signed out. Offline mode active.');
    } catch {
      setAccountError('Could not sign out right now.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      clearPinGrant();
      setAddOpen(false);
      setPinRequiredModalOpen(true);
      return;
    }
    if (!consumePinGrant('balance')) {
      setAddOpen(false);
      openPinVerificationPopup('balance', 'PIN to Edit Balance');
      setPinUnlockError('PIN verification expired. Enter PIN again.');
      return;
    }
    const n = Number(addAmount);
    if (!Number.isFinite(n) || n <= 0) {
      issuePinGrant('balance');
      setAddError('Enter a valid amount.');
      return;
    }
    const amount = round2(n);
    if (amount > 1_000_000_000) {
      issuePinGrant('balance');
      setAddError('Amount exceeds maximum limit.');
      return;
    }
    const isLess = balanceAction === 'less';
    if (isLess && amount > data.balance) {
      issuePinGrant('balance');
      setAddError('Insufficient balance!');
      return;
    }
    const rawNote = addNote.trim().slice(0, 500);
    const note = rawNote || (isLess ? 'Balance reduced' : 'Balance added');
    const dateLabel = getDhakaTimestamp(addDate, addTime).slice(0, 60);
    const nextBalance = clampBalance(
      round2(isLess ? data.balance - amount : data.balance + amount)
    );
    const nextIncome = isLess ? data.income : clampBalance(round2(data.income + amount));
    const nextSpent = isLess ? clampBalance(round2(data.spent + amount)) : data.spent;
    const txMode: 'add' | 'expense' = isLess ? 'expense' : 'add';
    const txCategory = isLess ? 'Less Balance' : '';
    const txId = makeTxId();
    const nowMs = Date.now();

    const next: TrackerData = {
      ...data,
      balance: nextBalance,
      income: nextIncome,
      spent: nextSpent,
      history: [
        {
          id: txId,
          mode: txMode,
          amount,
          ...(isLess ? { category: txCategory } : {}),
          note,
          date: dateLabel,
          createdAtMs: nowMs,
        },
        ...data.history,
      ],
    };
    persistLocal(next);

    mutateDriveDoc((syncDoc) => {
      syncDoc.transactions[txId] = {
        id: txId,
        mode: txMode,
        amount,
        category: txCategory,
        note,
        date: dateLabel,
        createdAtMs: nowMs,
        updatedMs: nowMs,
        deviceId: deviceIdRef.current,
      };
    });

    if (user) {
      const op: PendingOp = {
        id: txId,
        mode: txMode,
        amount,
        category: txCategory,
        note,
        dateLabel,
        clientCreatedAtMs: nowMs,
        baseVersion: syncVersionRef.current,
        deviceId: deviceIdRef.current,
      };
      updatePendingQueue([...pendingOpsRef.current, op]);
      if (onlineRef.current && canCloudSync(userRef.current)) {
        setSavingTx(true);
        void flushPendingQueue().finally(() => setSavingTx(false));
      }
    }

    const nowParts = getDhakaNowParts();
    setAddAmount('');
    setAddDate(nowParts.date);
    setAddTime(nowParts.time);
    setAddNote('');
    setAddError('');
    setAddOpen(false);
    setFilter(isLess ? 'Expense' : 'Added');
    setNotice(
      user
        ? !onlineRef.current
          ? 'Saved offline — will auto-sync when online.'
          : !canCloudSync(userRef.current)
            ? 'Saved locally — reconnect cloud sync.'
            : isLess
              ? 'Balance reduced & syncing...'
              : 'Balance added & syncing...'
        : isLess
          ? 'Balance reduced.'
          : 'Balance added.'
    );
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(expenseAmount);
    if (!Number.isFinite(n) || n <= 0) {
      setExpenseError('Enter a valid amount.');
      return;
    }
    if (!category || category === '__custom__') {
      setExpenseError('Please select an expense category.');
      return;
    }
    if (category === 'Bazar' && !bazarSub) {
      setExpenseError('Please select a Bazar subcategory.');
      return;
    }
    if (category === 'Transportation') {
      if (!transportStart.trim() || !transportDest.trim()) {
        setExpenseError('Please enter both Start and Destination addresses.');
        return;
      }
    }
    const amount = round2(n);
    if (amount > 1_000_000_000) {
      setExpenseError('Amount exceeds maximum limit.');
      return;
    }
    if (amount > data.balance) {
      setExpenseError('Insufficient balance!');
      return;
    }
    const safeCategory = formatStoredCategory(category, bazarSub);
    const note =
      category === 'Transportation'
        ? formatTransportNote(transportStart, transportDest, expenseNote)
        : expenseNote.trim().slice(0, 500);
    const dateLabel = getDhakaTimestamp(expenseDate, expenseTime).slice(0, 60);
    const nextBalance = clampBalance(round2(data.balance - amount));
    const nextSpent = clampBalance(round2(data.spent + amount));
    const txId = makeTxId();
    const nowMs = Date.now();

    const next: TrackerData = {
      ...data,
      balance: nextBalance,
      income: data.income,
      spent: nextSpent,
      history: [
        {
          id: txId,
          mode: 'expense',
          amount,
          category: safeCategory,
          note,
          date: dateLabel,
          createdAtMs: nowMs,
        },
        ...data.history,
      ],
    };
    persistLocal(next);

    mutateDriveDoc((syncDoc) => {
      syncDoc.transactions[txId] = {
        id: txId,
        mode: 'expense',
        amount,
        category: safeCategory,
        note,
        date: dateLabel,
        createdAtMs: nowMs,
        updatedMs: nowMs,
        deviceId: deviceIdRef.current,
      };
    });

    if (user) {
      const op: PendingOp = {
        id: txId,
        mode: 'expense',
        amount,
        category: safeCategory,
        note,
        dateLabel,
        clientCreatedAtMs: nowMs,
        baseVersion: syncVersionRef.current,
        deviceId: deviceIdRef.current,
      };
      updatePendingQueue([...pendingOpsRef.current, op]);
      if (onlineRef.current && canCloudSync(userRef.current)) {
        setSavingTx(true);
        void flushPendingQueue().finally(() => setSavingTx(false));
      }
    }

    const nowParts = getDhakaNowParts();
    setExpenseAmount('');
    setCategory('');
    setBazarSub('');
    setTransportStart('');
    setTransportDest('');
    setCustomCatOpen(false);
    setCustomCatInput('');
    setCustomCatError('');
    setExpenseDate(nowParts.date);
    setExpenseTime(nowParts.time);
    setExpenseNote('');
    setExpenseError('');
    setFilter('Expense');
    setNotice(
      user
        ? !onlineRef.current
          ? 'Saved offline — will auto-sync when online.'
          : !canCloudSync(userRef.current)
            ? 'Saved locally — reconnect cloud sync.'
            : 'Expense saved & syncing...'
        : 'Expense saved.'
    );
  }

  function openProfileModal() {
    setMenuOpen(false);
    setProfileName(data.profile?.name || '');
    const activeAccount = user
      ? isPhoneAuthEmail(user.email)
        ? formatPhoneLabel(user.email)
        : user.email || ''
      : '';
    setProfileContact(activeAccount || data.profile?.contact || '');
    setProfilePhoto(data.profile?.photo || '');
    setAccountError('');
    setPinMode('idle');
    setPinFormError('');
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setQaOpen(false);
    setQaQuestionInput(data.pinLock?.pinQuestion || '');
    setQaAnswerInput('');
    setQaError('');
    setProfileOpen(true);
  }

  async function handleProfilePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setProfilePhoto(dataUrl);
    } catch {
      setNotice('Could not load image.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const safeName = profileName.trim().slice(0, 80);
    const activeAccount = user
      ? isPhoneAuthEmail(user.email)
        ? formatPhoneLabel(user.email)
        : user.email || ''
      : '';
    const safeContact = (activeAccount || profileContact.trim()).slice(0, 120);
    const safePhoto =
      profilePhoto && profilePhoto.length <= 100_000 ? profilePhoto : '';

    // Save locally AND sync compressed photo + name across all phones
    saveLocalPhoto(safePhoto);

    const nowMs = Date.now();
    mutateDriveDoc((syncDoc) => {
      syncDoc.profile = {
        name: safeName,
        contact: safeContact,
        photo: safePhoto,
        updatedMs: nowMs,
        deviceId: deviceIdRef.current,
      };
    });

    const next: TrackerData = {
      ...data,
      profile: {
        name: safeName,
        contact: safeContact,
        photo: safePhoto,
      },
    };
    setProfileOpen(false);
    persistLocal(
      next,
      user && onlineRef.current && canCloudSync(userRef.current)
        ? 'Profile saved & syncing...'
        : 'Profile saved.'
    );
  }

  async function savePinConfig(nextPin: PinConfig, successMessage: string) {
    const existing = normalizePinConfig(dataRef.current.pinLock);
    const mergedPin: PinConfig = {
      pinEnabled: nextPin.pinEnabled,
      pinHash: nextPin.pinEnabled ? nextPin.pinHash : '',
      pinSalt: nextPin.pinEnabled ? nextPin.pinSalt : '',
      pinLength: nextPin.pinEnabled ? nextPin.pinLength || 0 : 0,
      pinQuestion:
        nextPin.pinQuestion !== undefined ? nextPin.pinQuestion : existing.pinQuestion || '',
      pinAnswerHash:
        nextPin.pinAnswerHash !== undefined
          ? nextPin.pinAnswerHash
          : existing.pinAnswerHash || '',
      pinAnswerSalt:
        nextPin.pinAnswerSalt !== undefined
          ? nextPin.pinAnswerSalt
          : existing.pinAnswerSalt || '',
    };

    const nowMs = Date.now();
    mutateDriveDoc((syncDoc) => {
      syncDoc.pinLock = {
        ...mergedPin,
        updatedMs: nowMs,
        deviceId: deviceIdRef.current,
      };
    });

    const nextData: TrackerData = { ...dataRef.current, pinLock: mergedPin };
    persistLocal(nextData, successMessage);
    if (mergedPin.pinEnabled && user) {
      unlockedUidRef.current = user.uid;
    }
    setPinMode('idle');
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinFormError('');
  }

  async function handleSaveQa() {
    setQaError('');
    const question = qaQuestionInput.trim().slice(0, 160);
    const answer = qaAnswerInput.trim();
    if (question.length < 3) {
      setQaError('Write a security question (at least 3 characters).');
      return;
    }
    if (!answer) {
      setQaError('Enter your secret answer.');
      return;
    }
    setQaBusy(true);
    try {
      const salt = generateSaltHex();
      const digest = await hashAnswer(answer, salt);
      const existing = normalizePinConfig(dataRef.current.pinLock);
      const updatedPin: PinConfig = {
        ...existing,
        pinQuestion: question,
        pinAnswerHash: digest,
        pinAnswerSalt: salt,
      };
      const nowMs = Date.now();
      mutateDriveDoc((syncDoc) => {
        syncDoc.pinLock = {
          ...updatedPin,
          updatedMs: nowMs,
          deviceId: deviceIdRef.current,
        };
      });
      const nextData: TrackerData = {
        ...dataRef.current,
        pinLock: updatedPin,
      };
      persistLocal(nextData, 'Recovery Q&A saved.');
      setQaAnswerInput('');
      setQaOpen(false);
    } finally {
      setQaBusy(false);
    }
  }

  async function handlePinSubmit() {
    setPinFormError('');
    const currentConfig = normalizePinConfig(data.pinLock);

    if (pinMode === 'change' || pinMode === 'disable') {
      if (!isValidPinFormat(currentPinInput)) {
        setPinFormError('Enter your current 4–6 digit PIN.');
        return;
      }
      const ok = await verifyPin(currentPinInput, currentConfig.pinSalt, currentConfig.pinHash);
      if (!ok) {
        setPinFormError('Current PIN is incorrect.');
        return;
      }
    }

    setPinBusy(true);
    try {
      if (pinMode === 'disable') {
        await savePinConfig(
          { pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0 },
          'PIN Lock disabled.'
        );
        setIsLocked(false);
        return;
      }

      if (!isValidPinFormat(newPinInput)) {
        setPinFormError('PIN must be 4 to 6 digits (numbers only).');
        return;
      }
      if (newPinInput !== confirmPinInput) {
        setPinFormError('PINs do not match.');
        return;
      }
      const salt = generateSaltHex();
      const digest = await hashPin(newPinInput, salt);
      await savePinConfig(
        { pinEnabled: true, pinHash: digest, pinSalt: salt, pinLength: newPinInput.length },
        pinMode === 'change' ? 'PIN changed.' : 'PIN Lock enabled.'
      );
    } finally {
      setPinBusy(false);
    }
  }

  function updatePinScope(patch: Partial<PinScope>) {
    setPinScope((prev) => {
      const next = { ...prev, ...patch };
      savePinScope(next);
      return next;
    });
  }

  function openAddMoneyPanel() {
    const nowParts = getDhakaNowParts();
    setBalanceAction('add');
    setAddAmount('');
    setAddNote('');
    setAddDate(nowParts.date);
    setAddTime(nowParts.time);
    setAddOpen(true);
    setAddError('');
  }

  function openPinVerificationPopup(
    purpose: 'balance' | 'editTx' | 'deleteTx' | 'resetDrive',
    title: string,
    tx?: TransactionItem
  ) {
    verifySeqRef.current += 1;
    if (clearPinTimerRef.current !== null) {
      window.clearTimeout(clearPinTimerRef.current);
      clearPinTimerRef.current = null;
    }
    pinPurposeRef.current = purpose;
    pendingTxTargetRef.current = tx || null;
    setPinPopupTitle(title);
    setPinEntry('');
    setPinUnlockError('');
    setBalancePinOpen(true);
  }

  function requestEditTx(tx: TransactionItem) {
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      setPinRequiredModalOpen(true);
      return;
    }
    openPinVerificationPopup('editTx', 'PIN to Edit Entry', tx);
  }

  function requestDeleteTx(tx: TransactionItem) {
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      setPinRequiredModalOpen(true);
      return;
    }
    openPinVerificationPopup('deleteTx', 'PIN to Delete Entry', tx);
  }

  function openEditTxModal(tx: TransactionItem) {
    const parts = parseTxDateParts(tx.date, tx.createdAtMs);
    const parsedCat = parseStoredCategory(tx.category);
    const parsedRoute =
      tx.mode === 'expense' && parsedCat.mainCategory === 'Transportation'
        ? parseTransportNote(tx.note)
        : { startAddr: '', destAddr: '', extraNote: tx.note || '' };
    setEditingTx(tx);
    setEditAmount(String(tx.amount));
    setEditCategory(tx.mode === 'expense' ? parsedCat.mainCategory : '');
    setEditBazarSub(
      tx.mode === 'expense' && parsedCat.mainCategory === 'Bazar'
        ? parsedCat.bazarSub
        : ''
    );
    setEditTransportStart(parsedRoute.startAddr);
    setEditTransportDest(parsedRoute.destAddr);
    setEditCustomCatOpen(false);
    setEditCustomCatInput('');
    setEditCustomCatError('');
    setEditDate(parts.date);
    setEditTime(parts.time);
    setEditNote(parsedRoute.extraNote);
    setEditError('');
  }

  function handleSaveEditedTx(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTx) return;
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      clearPinGrant();
      setEditingTx(null);
      setPinRequiredModalOpen(true);
      return;
    }
    if (!consumePinGrant('editTx', editingTx.id)) {
      const target = editingTx;
      setEditingTx(null);
      openPinVerificationPopup('editTx', 'PIN to Edit Entry', target);
      setPinUnlockError('PIN verification expired. Enter PIN again.');
      return;
    }
    const restoreEditGrant = () => issuePinGrant('editTx', editingTx.id);
    const n = Number(editAmount);
    if (!Number.isFinite(n) || n <= 0) {
      restoreEditGrant();
      setEditError('Enter a valid amount.');
      return;
    }
    const newAmount = round2(n);
    if (newAmount > 1_000_000_000) {
      restoreEditGrant();
      setEditError('Amount exceeds maximum limit.');
      return;
    }
    if (editingTx.mode === 'expense' && (!editCategory || editCategory === '__custom__')) {
      restoreEditGrant();
      setEditError('Please select an expense category.');
      return;
    }
    if (editingTx.mode === 'expense' && editCategory === 'Bazar' && !editBazarSub) {
      restoreEditGrant();
      setEditError('Please select a Bazar subcategory.');
      return;
    }
    if (
      editingTx.mode === 'expense' &&
      editCategory === 'Transportation' &&
      (!editTransportStart.trim() || !editTransportDest.trim())
    ) {
      restoreEditGrant();
      setEditError('Please enter both Start and Destination addresses.');
      return;
    }
    const delta = round2(newAmount - editingTx.amount);
    let nextBalance = data.balance;
    let nextIncome = data.income;
    let nextSpent = data.spent;
    if (editingTx.mode === 'add') {
      nextBalance = round2(data.balance + delta);
      nextIncome = Math.max(0, round2(data.income + delta));
    } else {
      nextBalance = round2(data.balance - delta);
      nextSpent = Math.max(0, round2(data.spent + delta));
    }
    if (nextBalance < 0) {
      restoreEditGrant();
      setEditError(
        editingTx.mode === 'add'
          ? 'This edit would make your balance negative.'
          : 'Insufficient balance for this edited amount.'
      );
      return;
    }
    const safeCategory =
      editingTx.mode === 'expense'
        ? formatStoredCategory(editCategory, editBazarSub)
        : '';
    const safeNote =
      editingTx.mode === 'expense' && editCategory === 'Transportation'
        ? formatTransportNote(editTransportStart, editTransportDest, editNote)
        : editNote.trim().slice(0, 500);
    const safeDateLabel = getDhakaTimestamp(editDate, editTime).slice(0, 60);
    const targetId = editingTx.id || makeTxId();
    const updatedHistory = data.history.map((item) =>
      item.id === editingTx.id
        ? {
            ...item,
            amount: newAmount,
            category: editingTx.mode === 'expense' ? safeCategory : undefined,
            note: safeNote,
            date: safeDateLabel,
          }
        : item
    );
    const nextData: TrackerData = {
      ...data,
      balance: clampBalance(nextBalance),
      income: clampBalance(nextIncome),
      spent: clampBalance(nextSpent),
      history: updatedHistory,
    };
    persistLocal(nextData);

    const editNowMs = Date.now();
    mutateDriveDoc((syncDoc) => {
      const prev = syncDoc.transactions[targetId];
      syncDoc.transactions[targetId] = {
        id: targetId,
        mode: editingTx.mode,
        amount: newAmount,
        category: editingTx.mode === 'expense' ? safeCategory : '',
        note: safeNote,
        date: safeDateLabel,
        createdAtMs: prev?.createdAtMs || editingTx.createdAtMs || editNowMs,
        updatedMs: editNowMs,
        deviceId: deviceIdRef.current,
      };
    });

    if (user && editingTx.id) {
      const op: PendingOp = {
        id: makeTxId(),
        opType: 'edit',
        txId: targetId,
        mode: editingTx.mode,
        amount: newAmount,
        category: safeCategory,
        note: safeNote,
        dateLabel: safeDateLabel,
        clientCreatedAtMs: editNowMs,
        baseVersion: syncVersionRef.current,
        deviceId: deviceIdRef.current,
      };
      updatePendingQueue([...pendingOpsRef.current, op]);
      if (onlineRef.current && canCloudSync(userRef.current)) {
        setSavingTx(true);
        void flushPendingQueue().finally(() => setSavingTx(false));
      }
    }

    setEditingTx(null);
    setEditError('');
    setNotice(
      user
        ? !onlineRef.current
          ? 'Updated offline — will auto-sync when online.'
          : !canCloudSync(userRef.current)
            ? 'Updated locally — reconnect cloud sync.'
            : 'Transaction updated & syncing...'
        : 'Transaction updated.'
    );
  }

  function handleConfirmDeleteTx() {
    if (!deletingTx) return;
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      clearPinGrant();
      setDeletingTx(null);
      setPinRequiredModalOpen(true);
      return;
    }
    if (!consumePinGrant('deleteTx', deletingTx.id)) {
      const target = deletingTx;
      setDeletingTx(null);
      openPinVerificationPopup('deleteTx', 'PIN to Delete Entry', target);
      setPinUnlockError('PIN verification expired. Enter PIN again.');
      return;
    }
    let nextBalance = data.balance;
    let nextIncome = data.income;
    let nextSpent = data.spent;
    if (deletingTx.mode === 'add') {
      nextBalance = round2(data.balance - deletingTx.amount);
      nextIncome = Math.max(0, round2(data.income - deletingTx.amount));
    } else {
      nextBalance = round2(data.balance + deletingTx.amount);
      nextSpent = Math.max(0, round2(data.spent - deletingTx.amount));
    }
    if (nextBalance < 0) {
      issuePinGrant('deleteTx', deletingTx.id);
      setDeleteError('Cannot delete: current balance is lower than this added amount.');
      return;
    }
    const updatedHistory = data.history.filter((item) => item.id !== deletingTx.id);
    const nextData: TrackerData = {
      ...data,
      balance: clampBalance(nextBalance),
      income: clampBalance(nextIncome),
      spent: clampBalance(nextSpent),
      history: updatedHistory,
    };
    persistLocal(nextData);

    if (deletingTx.id) {
      const delId = deletingTx.id;
      const delNowMs = Date.now();
      mutateDriveDoc((syncDoc) => {
        const prev = syncDoc.transactions[delId];
        syncDoc.transactions[delId] = {
          id: delId,
          mode: deletingTx.mode,
          amount: prev?.amount || deletingTx.amount,
          category: prev?.category || deletingTx.category || '',
          note: '',
          date: deletingTx.date || getDhakaTimestamp(),
          createdAtMs: prev?.createdAtMs || deletingTx.createdAtMs || delNowMs,
          updatedMs: delNowMs,
          deviceId: deviceIdRef.current,
          deletedAtMs: delNowMs,
        };
      });
    }

    if (user && deletingTx.id) {
      const op: PendingOp = {
        id: makeTxId(),
        opType: 'delete',
        txId: deletingTx.id,
        mode: deletingTx.mode,
        amount: 0,
        category: '',
        note: '',
        dateLabel: deletingTx.date || getDhakaTimestamp(),
        clientCreatedAtMs: Date.now(),
        baseVersion: syncVersionRef.current,
        deviceId: deviceIdRef.current,
      };
      updatePendingQueue([...pendingOpsRef.current, op]);
      if (onlineRef.current && canCloudSync(userRef.current)) {
        setSavingTx(true);
        void flushPendingQueue().finally(() => setSavingTx(false));
      }
    }

    setDeletingTx(null);
    setDeleteError('');
    setNotice(
      user
        ? !onlineRef.current
          ? 'Deleted offline — will auto-sync when online.'
          : !canCloudSync(userRef.current)
            ? 'Deleted locally — reconnect cloud sync.'
            : 'Transaction deleted & syncing...'
        : 'Transaction deleted.'
    );
  }

  function handleBalanceEditClick() {
    if (!isPinConfigActive(dataRef.current.pinLock)) {
      setPinRequiredModalOpen(true);
      return;
    }
    openPinVerificationPopup('balance', 'PIN to Edit Balance');
  }

  function handleLockNow() {
    if (!isPinConfigActive(data.pinLock)) return;
    clearPinGrant();
    setAddOpen(false);
    setEditingTx(null);
    setDeletingTx(null);
    setProfileOpen(false);
    setMenuOpen(false);
    setBalancePinOpen(false);
    pinPurposeRef.current = 'app';
    pendingTxTargetRef.current = null;
    setPinEntry('');
    setPinUnlockError('');
    setLockView('keypad');
    setResetError('');
    setForgotAnswerInput('');
    setForgotQaError('');
    setResetNewPin('');
    setResetConfirmPin('');
    setIsLocked(true);
  }

  function triggerPinShake() {
    setPinShake(true);
    window.setTimeout(() => setPinShake(false), 320);
  }

  function unlockSessionSuccess(matchedLength: number) {
    const purpose = pinPurposeRef.current;
    const targetTx = pendingTxTargetRef.current;
    pinPurposeRef.current = 'app';
    pendingTxTargetRef.current = null;
    setPinEntry('');
    setPinUnlockError('');
    setFailedAttempts(0);
    setCooldownUntil(0);
    pinStrikesRef.current = 0;
    savePinLockout(0, 0, 0);

    if (purpose === 'balance') {
      issuePinGrant('balance');
      setBalancePinOpen(false);
      openAddMoneyPanel();
    } else if (purpose === 'editTx' && targetTx) {
      issuePinGrant('editTx', targetTx.id);
      setBalancePinOpen(false);
      openEditTxModal(targetTx);
    } else if (purpose === 'deleteTx' && targetTx) {
      issuePinGrant('deleteTx', targetTx.id);
      setBalancePinOpen(false);
      setDeleteError('');
      setDeletingTx(targetTx);
    } else if (purpose === 'resetDrive') {
      issuePinGrant('resetDrive');
      setBalancePinOpen(false);
      setConfirmResetDriveOpen(true);
    } else {
      setIsLocked(false);
      setLockView('keypad');
      if (user) unlockedUidRef.current = user.uid;
    }

    const cfg = normalizePinConfig(dataRef.current.pinLock);
    if (cfg.pinEnabled && (!cfg.pinLength || cfg.pinLength !== matchedLength)) {
      const updatedPin: PinConfig = { ...cfg, pinLength: matchedLength };
      const nextData: TrackerData = { ...dataRef.current, pinLock: updatedPin };
      setData(nextData);
      writeLocalCache(nextData);
      const nowMs = Date.now();
      mutateDriveDoc((syncDoc) => {
        syncDoc.pinLock = {
          ...updatedPin,
          updatedMs: nowMs,
          deviceId: deviceIdRef.current,
        };
      });
    }
  }

  async function verifyAutoPin(candidate: string, seq: number) {
    const cfg = normalizePinConfig(dataRef.current.pinLock);
    if (!cfg.pinEnabled) return;
    const ok = await verifyPin(candidate, cfg.pinSalt, cfg.pinHash);
    if (verifySeqRef.current !== seq) return;
    if (ok) {
      unlockSessionSuccess(candidate.length);
      return;
    }

    const expectedLen =
      cfg.pinLength && cfg.pinLength >= 4 && cfg.pinLength <= 6 ? cfg.pinLength : 0;
    const shouldFailNow =
      (expectedLen > 0 && candidate.length >= expectedLen) || candidate.length === 6;

    if (!shouldFailNow) return;

    const nextFails = failedAttempts + 1;
    triggerPinShake();
    if (nextFails >= 5) {
      const nextStrikes = Math.min(5, pinStrikesRef.current + 1);
      pinStrikesRef.current = nextStrikes;
      const waitSec = nextStrikes >= 2 ? 30 : 15;
      const until = Date.now() + waitSec * 1000;
      setCooldownUntil(until);
      setFailedAttempts(0);
      savePinLockout(0, until, nextStrikes);
      setPinUnlockError(`Too many wrong attempts. Wait ${waitSec}s.`);
    } else {
      setFailedAttempts(nextFails);
      savePinLockout(nextFails, 0, pinStrikesRef.current);
      setPinUnlockError(`Incorrect PIN. ${5 - nextFails} attempts left.`);
    }

    if (clearPinTimerRef.current !== null) {
      window.clearTimeout(clearPinTimerRef.current);
    }
    clearPinTimerRef.current = window.setTimeout(() => {
      clearPinTimerRef.current = null;
      if (verifySeqRef.current === seq) {
        setPinEntry('');
      }
    }, 140);
  }

  async function handleForgotVerifyQa() {
    setForgotQaError('');
    const cfg = normalizePinConfig(dataRef.current.pinLock);
    if (!isQaConfigured(cfg)) return;
    if (!forgotAnswerInput.trim()) {
      setForgotQaError('Enter your answer.');
      return;
    }
    setForgotQaBusy(true);
    try {
      const ok = await verifyAnswer(
        forgotAnswerInput,
        cfg.pinAnswerSalt || '',
        cfg.pinAnswerHash || ''
      );
      if (!ok) {
        setForgotQaError('Wrong answer — please try again.');
        return;
      }
      setForgotAnswerInput('');
      setForgotQaError('');
      setResetNewPin('');
      setResetConfirmPin('');
      setLockView('newPin');
    } finally {
      setForgotQaBusy(false);
    }
  }

  async function handleForgotVerifyGoogle() {
    if (!user) return;
    setResetError('');
    setResetBusy(true);
    try {
      await reauthenticateWithPopup(user, googleProvider);
      setResetNewPin('');
      setResetConfirmPin('');
      setLockView('newPin');
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setResetError('Verification popup closed.');
      } else if (code === 'auth/user-mismatch') {
        setResetError('Please select the same Google account.');
      } else {
        setResetError('Verification failed. Please try again.');
      }
    } finally {
      setResetBusy(false);
    }
  }

  async function handleSaveResetPin() {
    setResetError('');
    if (!isValidPinFormat(resetNewPin)) {
      setResetError('Enter a 4 to 6 digit numeric PIN.');
      return;
    }
    if (resetNewPin !== resetConfirmPin) {
      setResetError('PINs do not match.');
      return;
    }
    setResetBusy(true);
    try {
      const salt = generateSaltHex();
      const digest = await hashPin(resetNewPin, salt);
      await savePinConfig(
        { pinEnabled: true, pinHash: digest, pinSalt: salt, pinLength: resetNewPin.length },
        'New PIN saved & unlocked.'
      );
      setIsLocked(false);
      setLockView('keypad');
      setPinEntry('');
      setPinUnlockError('');
      setFailedAttempts(0);
      setCooldownUntil(0);
      setResetNewPin('');
      setResetConfirmPin('');
      if (user) unlockedUidRef.current = user.uid;
    } finally {
      setResetBusy(false);
    }
  }

  async function handleClearPinAfterReset() {
    setResetError('');
    setResetBusy(true);
    try {
      await savePinConfig(
        { pinEnabled: false, pinHash: '', pinSalt: '', pinLength: 0 },
        'PIN Lock removed.'
      );
      setIsLocked(false);
      setLockView('keypad');
      setPinEntry('');
      setPinUnlockError('');
      setFailedAttempts(0);
      setCooldownUntil(0);
      setResetNewPin('');
      setResetConfirmPin('');
    } finally {
      setResetBusy(false);
    }
  }

  function handleKeypadDigit(digit: string) {
    if (Date.now() < cooldownUntil) return;
    let base = pinEntry;
    if (clearPinTimerRef.current !== null) {
      window.clearTimeout(clearPinTimerRef.current);
      clearPinTimerRef.current = null;
      base = '';
    }
    if (base.length >= 6) return;
    const next = base + digit;
    setPinUnlockError('');
    setPinEntry(next);
    if (next.length >= 4) {
      verifySeqRef.current += 1;
      void verifyAutoPin(next, verifySeqRef.current);
    }
  }

  const profileInitial = getProfileInitial(data.profile?.name);
  const savedPhoto = data.profile?.photo || '';
  const pinActive = isPinConfigActive(data.pinLock);
  const qaActive = isQaConfigured(data.pinLock);
  const knownPinLen =
    data.pinLock?.pinLength && data.pinLock.pinLength >= 4 && data.pinLock.pinLength <= 6
      ? data.pinLock.pinLength
      : 0;
  const totalDots = Math.min(6, Math.max(4, knownPinLen, pinEntry.length));
  const isPhoneAccount = isPhoneAuthEmail(user?.email);
  const statusLabel = user
    ? !online
      ? pendingOps.length > 0
        ? `Offline (${pendingOps.length})`
        : 'Offline'
      : !isPhoneAccount && (syncState === 'needs_reconnect' || !driveConnected)
        ? 'Reconnect Drive'
        : pendingOps.length > 0
          ? `Syncing ${pendingOps.length}`
          : syncState === 'synced'
            ? isPhoneAccount
              ? 'Cloud Synced'
              : 'Drive Synced'
            : syncState === 'syncing'
              ? 'Syncing'
              : 'Sync issue'
    : 'Offline';

  const subtitleText = data.profile?.name?.trim()
    ? data.profile.name.trim()
    : user?.displayName?.trim()
      ? user.displayName.trim()
      : 'Set your name';

  function toggleDarkMode() {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const canvasBg = darkMode ? 'bg-[#0b1310]' : 'bg-[#f3f8f6]';
  const surfaceCls = darkMode
    ? 'border-[#23352e] bg-[#131f1b] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)]'
    : 'border-[#d7e6e0] bg-white shadow-[0_8px_24px_-14px_rgba(15,76,58,0.16)]';
  const textCls = darkMode ? 'text-[#edf5f1]' : 'text-[#13251f]';
  const mutedCls = darkMode ? 'text-[#92aea3]' : 'text-[#556d63]';
  const dividerCls = darkMode ? 'border-[#22322c]' : 'border-[#e1ece7]';
  const subBoxCls = darkMode
    ? 'border-[#24362f] bg-[#0e1915]'
    : 'border-[#d7e6e0] bg-[#f4f9f7]';
  const inputCls = darkMode
    ? 'border-[#293d35] bg-[#0e1714] text-[#edf5f1] placeholder:text-[#637e73] transition-colors'
    : 'border-[#c8dbd3] bg-white text-[#13251f] transition-colors';
  const iconBtnCls = darkMode
    ? 'border-[#293d35] bg-[#14221d] text-[#d5ece2] hover:bg-[#1d3029] transition-all duration-150 active:scale-95'
    : 'border-[#d2e3dc] bg-white text-[#135142] hover:bg-[#e9f4f0] transition-all duration-150 active:scale-95';
  const outlineBtnCls = darkMode
    ? 'border-[#293d35] bg-[#162620] text-[#d8efe5] hover:bg-[#1f342c] transition-all duration-150 active:scale-[0.98]'
    : 'border-[#c6dad2] bg-white text-[#135142] hover:bg-[#eaf4f0] transition-all duration-150 active:scale-[0.98]';

  void activeMonthKey;
  const monthOptions = getMonthOptions();
  const rollingCutoff = monthOptions[monthOptions.length - 1] || getRollingSixMonthCutoff();
  const filteredHistory = data.history.filter((item) => {
    if (isTxExpired(item, rollingCutoff)) return false;
    const matchTab = filter === 'All' || (filter === 'Added' ? item.mode === 'add' : item.mode === 'expense');
    if (!matchTab) return false;
    if (selectedMonth === 'all') return true;
    return getMonthKeyFromTx(item) === selectedMonth;
  });
  const periodAdded = round2(
    filteredHistory.reduce((sum, tx) => (tx.mode === 'add' ? sum + tx.amount : sum), 0)
  );
  const periodSpent = round2(
    filteredHistory.reduce((sum, tx) => (tx.mode === 'expense' ? sum + tx.amount : sum), 0)
  );

  const optionCls = darkMode
    ? 'bg-[#131f1b] text-[#edf5f1]'
    : 'bg-white text-[#13251f]';

  return (
    <div className={`mx-auto w-full max-w-[390px] ${darkMode ? 'dark [color-scheme:dark]' : '[color-scheme:light]'}`}>
      <div
        className={`overflow-hidden rounded-[34px] border-[8px] border-[#1d2b25] shadow-[0_24px_60px_-20px_rgba(23,63,53,0.28)] ${canvasBg}`}
      >
        <div
          className={`flex items-center justify-between px-5 py-2.5 text-[11px] font-medium text-[#d8ece3] ${
            darkMode ? 'bg-[#0e2620]' : 'bg-[#173f35]'
          }`}
        >
          <span className="tabular-nums">9:41</span>
          <span className="h-3.5 w-16 rounded-full bg-[#0f2922]" aria-hidden="true" />
          <span className="inline-flex items-center gap-1">
            {user ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
            {statusLabel}
          </span>
        </div>

        <div className={`relative flex min-h-[650px] flex-col ${canvasBg}`}>
          <div className="flex-1 overflow-y-auto px-4 pb-24 pt-4">
            <div className="mb-3.5 flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={openProfileModal}
                  aria-label="Open profile"
                  title="Profile"
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#173f35] text-[15px] font-bold text-white transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198754]"
                >
                  {savedPhoto ? (
                    <img src={savedPhoto} alt="Profile" className="h-full w-full object-cover" />
                  ) : profileInitial ? (
                    profileInitial
                  ) : (
                    <User className="h-[18px] w-[18px]" />
                  )}
                </button>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={openProfileModal}
                    className={`block max-w-full truncate text-left text-[16px] leading-tight hover:underline ${
                      data.profile?.name?.trim() || user?.displayName?.trim()
                        ? `font-bold ${textCls}`
                        : `font-semibold ${mutedCls}`
                    }`}
                  >
                    {subtitleText}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
                title="Menu"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-[#198754] ${iconBtnCls}`}
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>

            {notice && (
              <div
                role="status"
                className={`mt-notice-in mb-3 rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200 ${
                  darkMode
                    ? 'border border-[#274b3e] bg-[#16382f] text-[#edf5f1]'
                    : 'bg-[#173f35] text-white'
                }`}
              >
                {notice}
              </div>
            )}

            {page === 'home' ? (
              <div key="page-home" className="mt-page-in">
                <div
                  className={`mt-card-in mb-4 overflow-hidden rounded-[20px] p-[18px] text-white transition-all duration-150 ${
                    darkMode
                      ? 'border border-[#1f4d4b] bg-gradient-to-br from-[#0e382d] via-[#104f47] to-[#0c4a6e] shadow-[0_14px_30px_-14px_rgba(8,145,178,0.45)]'
                      : 'bg-gradient-to-br from-[#0f4c3a] via-[#0d7363] to-[#0284c7] shadow-[0_14px_30px_-12px_rgba(2,132,199,0.42)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium tracking-wide text-emerald-100/90">
                        Total Available Balance
                      </div>
                      <div className="mt-1 break-words text-[31px] font-bold leading-tight tracking-tight tabular-nums">
                        {formatMoney(data.balance)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleBalanceEditClick}
                      aria-label="Edit balance (PIN required)"
                      title="Add or Less Balance (PIN required)"
                      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#0d6e5d] shadow-md transition-transform duration-150 hover:bg-emerald-50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <Pencil className="h-4 w-4" />
                      {pinActive && (
                        <span
                          className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0d9488] text-white ring-2 ${
                            darkMode ? 'ring-[#104f47]' : 'ring-[#0d7363]'
                          }`}
                        >
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-[14px] tabular-nums">
                    <div className="rounded-[12px] bg-white/14 px-3 py-2 backdrop-blur-sm">
                      <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium leading-none text-emerald-100/95">
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(110,231,183,0.75)]" />
                        <span className="inline-flex items-center leading-none">Total Added</span>
                      </div>
                      <div className="mt-1 font-bold leading-tight">{formatMoney(data.income)}</div>
                    </div>
                    <div className="rounded-[12px] bg-white/14 px-3 py-2 text-right backdrop-blur-sm">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[11px] font-medium leading-none text-sky-100/95">
                        <span className="inline-flex items-center leading-none">Total Spent</span>
                        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.75)]" />
                      </div>
                      <div className="mt-1 font-bold leading-tight">{formatMoney(data.spent)}</div>
                    </div>
                  </div>
                </div>

                {addOpen && (
                  <form
                    onSubmit={handleSaveAdd}
                    noValidate
                    className={`mt-sheet-in mb-4 rounded-[16px] border p-4 ${surfaceCls}`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className={`text-[15px] font-bold ${textCls}`}>Edit Balance</span>
                      <button
                        type="button"
                        onClick={() => {
                          clearPinGrant();
                          setAddOpen(false);
                        }}
                        aria-label="Close"
                        className={`flex h-9 w-9 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div
                      role="tablist"
                      aria-label="Balance action"
                      className={`mb-2 grid grid-cols-2 gap-1.5 rounded-[11px] p-1 ${
                        darkMode ? 'bg-[#0e1915]' : 'bg-[#e8f1ee]'
                      }`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={balanceAction === 'add'}
                        onClick={() => {
                          setBalanceAction('add');
                          setAddError('');
                        }}
                        className={`rounded-[8px] px-2.5 py-2 text-[13px] font-bold transition-colors ${
                          balanceAction === 'add'
                            ? 'bg-gradient-to-r from-[#15803d] to-[#10b981] text-white shadow-sm'
                            : mutedCls
                        }`}
                      >
                        + Add Balance
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={balanceAction === 'less'}
                        onClick={() => {
                          setBalanceAction('less');
                          setAddError('');
                        }}
                        className={`rounded-[8px] px-2.5 py-2 text-[13px] font-bold transition-colors ${
                          balanceAction === 'less'
                            ? 'bg-gradient-to-r from-[#c53b42] to-[#e11d48] text-white shadow-sm'
                            : mutedCls
                        }`}
                      >
                        − Less Balance
                      </button>
                    </div>
                    <label
                      htmlFor="preview-add-amount"
                      className={`mt-2 block text-[13px] font-semibold ${textCls}`}
                    >
                      Amount (৳)
                    </label>
                    <input
                      id="preview-add-amount"
                      type="number"
                      min="0.01"
                      step="any"
                      inputMode="decimal"
                      value={addAmount}
                      onChange={(e) => setAddAmount(e.target.value)}
                      placeholder={
                        balanceAction === 'less'
                          ? 'Enter amount to reduce'
                          : 'Enter amount to add'
                      }
                      className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                    />
                    <div className="mt-3 grid grid-cols-[1.25fr_1fr] gap-2.5">
                      <div>
                        <label
                          htmlFor="preview-add-date"
                          className={`block text-[13px] font-semibold ${textCls}`}
                        >
                          Date
                        </label>
                        <input
                          id="preview-add-date"
                          type="date"
                          value={addDate}
                          onChange={(e) => setAddDate(e.target.value)}
                          className={`mt-1.5 w-full rounded-[10px] border px-2.5 py-2.5 text-[14px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="preview-add-time"
                          className={`block text-[13px] font-semibold ${textCls}`}
                        >
                          Time
                        </label>
                        <input
                          id="preview-add-time"
                          type="time"
                          value={addTime}
                          onChange={(e) => setAddTime(e.target.value)}
                          className={`mt-1.5 w-full rounded-[10px] border px-2.5 py-2.5 text-[14px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                        />
                      </div>
                    </div>
                    <label
                      htmlFor="preview-add-note"
                      className={`mt-3 block text-[13px] font-semibold ${textCls}`}
                    >
                      Note (Optional)
                    </label>
                    <input
                      id="preview-add-note"
                      type="text"
                      maxLength={500}
                      value={addNote}
                      onChange={(e) => setAddNote(e.target.value)}
                      placeholder={
                        balanceAction === 'less'
                          ? 'Reason (e.g., cash correction)'
                          : 'Enter a note (optional)'
                      }
                      className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                    />
                    {addError && (
                      <p
                        className={`mt-2 text-[13px] font-medium ${
                          darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                        }`}
                      >
                        {addError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={savingTx}
                      className={`mt-3 w-full rounded-[12px] px-4 py-3 text-[15px] font-bold text-white transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60 ${
                        balanceAction === 'less'
                          ? 'bg-gradient-to-r from-[#c53b42] to-[#e11d48] shadow-[0_8px_18px_-6px_rgba(225,29,72,0.45)]'
                          : 'bg-gradient-to-r from-[#15803d] to-[#10b981] shadow-[0_8px_18px_-6px_rgba(16,185,129,0.5)]'
                      }`}
                    >
                      {savingTx
                        ? 'Saving...'
                        : balanceAction === 'less'
                          ? 'Less Balance'
                          : 'Add Balance'}
                    </button>
                  </form>
                )}

                <h3 className={`mb-2.5 text-[17px] font-bold ${textCls}`}>Expense Entry</h3>
                <form
                  onSubmit={handleSaveExpense}
                  noValidate
                  className={`rounded-[16px] border p-4 ${surfaceCls}`}
                >
                  <label
                    htmlFor="preview-expense-amount"
                    className={`block text-[13px] font-semibold ${textCls}`}
                  >
                    Amount (৳)
                  </label>
                  <input
                    id="preview-expense-amount"
                    type="number"
                    min="0.01"
                    step="any"
                    inputMode="decimal"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="Enter expense amount"
                    className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                  />

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <label
                      htmlFor="preview-category"
                      className={`block text-[13px] font-semibold ${textCls}`}
                    >
                      Expense Category{' '}
                      <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomCatOpen((v) => !v);
                        setCustomCatError('');
                      }}
                      className={`inline-flex items-center gap-1 rounded-[8px] border px-2 py-0.5 text-[11.5px] font-semibold transition-colors ${
                        darkMode
                          ? 'border-[#274639] bg-[#132920] text-[#7fd3ab] hover:bg-[#1a372b]'
                          : 'border-[#c8dfd4] bg-[#eef8f3] text-[#0f5c45] hover:bg-[#dff1e8]'
                      }`}
                    >
                      <Plus className="h-3 w-3" />
                      Custom
                    </button>
                  </div>
                  <select
                    id="preview-category"
                    required
                    value={category}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setCustomCatOpen(true);
                        setCustomCatError('');
                        return;
                      }
                      setCategory(val);
                      if (val !== 'Bazar') setBazarSub('');
                      if (val !== 'Transportation') {
                        setTransportStart('');
                        setTransportDest('');
                      }
                      setExpenseError('');
                    }}
                    className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls} ${
                      category ? '' : darkMode ? 'text-[#738c81]' : 'text-[#718078]'
                    }`}
                  >
                    <option value="" className={optionCls}>Select</option>
                    {allCategories.map((item) => (
                      <option
                        key={item}
                        value={item}
                        className={optionCls}
                      >
                        {item}
                      </option>
                    ))}
                    <option value="__custom__" className={optionCls}>
                      + Add Custom Category...
                    </option>
                  </select>

                  {customCatOpen && (
                    <div
                      className={`mt-2 rounded-[10px] border p-2.5 ${subBoxCls}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={MAX_CATEGORY_LEN}
                          value={customCatInput}
                          onChange={(e) => {
                            setCustomCatInput(e.target.value);
                            setCustomCatError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomCategory(customCatInput, 'add');
                            }
                          }}
                          placeholder="New category name"
                          className={`min-w-0 flex-1 rounded-[8px] border px-2.5 py-1.5 text-[13px] focus:border-[#198754] focus:outline-none ${inputCls}`}
                        />
                        <button
                          type="button"
                          onClick={() => addCustomCategory(customCatInput, 'add')}
                          className="shrink-0 rounded-[8px] bg-[#198754] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#157347]"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomCatOpen(false);
                            setCustomCatInput('');
                            setCustomCatError('');
                          }}
                          aria-label="Close custom category"
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border ${outlineBtnCls}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {customCatError && (
                        <p
                          className={`mt-1.5 text-[11.5px] font-medium ${
                            darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                          }`}
                        >
                          {customCatError}
                        </p>
                      )}
                      {customCategories.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {customCategories.map((c) => (
                            <span
                              key={c}
                              className={`inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 text-[11.5px] font-medium ${
                                darkMode
                                  ? 'border-[#2c4038] bg-[#131f1b] text-[#cfe0d8]'
                                  : 'border-[#cfe0d8] bg-white text-[#234036]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setCategory(c);
                                  setBazarSub('');
                                  setCustomCatOpen(false);
                                  setExpenseError('');
                                }}
                                className="hover:underline"
                              >
                                {c}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCustomCategory(c)}
                                aria-label={`Remove ${c}`}
                                className={`rounded p-0.5 ${
                                  darkMode
                                    ? 'text-[#f87171] hover:bg-[#3a1f24]'
                                    : 'text-[#c53b42] hover:bg-[#fee2e2]'
                                }`}
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {category === 'Bazar' && (
                    <div className={`mt-2.5 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                      <label
                        htmlFor="preview-bazar-sub"
                        className={`block text-[12.5px] font-semibold ${textCls}`}
                      >
                        Bazar Subcategory{' '}
                        <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                      </label>
                      <select
                        id="preview-bazar-sub"
                        value={bazarSub}
                        onChange={(e) => {
                          setBazarSub(e.target.value);
                          setExpenseError('');
                        }}
                        className={`mt-1.5 w-full rounded-[9px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls} ${
                          bazarSub ? '' : darkMode ? 'text-[#738c81]' : 'text-[#718078]'
                        }`}
                      >
                        <option value="" className={optionCls}>Select subcategory</option>
                        {BAZAR_SUBCATEGORIES.map((sub) => (
                          <option key={sub} value={sub} className={optionCls}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {category === 'Transportation' && (
                    <div className={`mt-2.5 space-y-2 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                      <div>
                        <label
                          htmlFor="preview-transport-start"
                          className={`block text-[12.5px] font-semibold ${textCls}`}
                        >
                          Address 1 (Start){' '}
                          <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                        </label>
                        <input
                          id="preview-transport-start"
                          type="text"
                          maxLength={MAX_ROUTE_ADDR_LEN}
                          value={transportStart}
                          onChange={(e) => {
                            setTransportStart(e.target.value);
                            setExpenseError('');
                          }}
                          placeholder="e.g., Mirpur 10"
                          className={`mt-1 w-full rounded-[9px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="preview-transport-dest"
                          className={`block text-[12.5px] font-semibold ${textCls}`}
                        >
                          Address 2 (Destination){' '}
                          <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                        </label>
                        <input
                          id="preview-transport-dest"
                          type="text"
                          maxLength={MAX_ROUTE_ADDR_LEN}
                          value={transportDest}
                          onChange={(e) => {
                            setTransportDest(e.target.value);
                            setExpenseError('');
                          }}
                          placeholder="e.g., Motijheel"
                          className={`mt-1 w-full rounded-[9px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                        />
                      </div>
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-[1.25fr_1fr] gap-2.5">
                    <div>
                      <label
                        htmlFor="preview-expense-date"
                        className={`block text-[13px] font-semibold ${textCls}`}
                      >
                        Date
                      </label>
                      <input
                        id="preview-expense-date"
                        type="date"
                        value={expenseDate}
                        onChange={(e) => setExpenseDate(e.target.value)}
                        className={`mt-1.5 w-full rounded-[10px] border px-2.5 py-2.5 text-[14px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="preview-expense-time"
                        className={`block text-[13px] font-semibold ${textCls}`}
                      >
                        Time
                      </label>
                      <input
                        id="preview-expense-time"
                        type="time"
                        value={expenseTime}
                        onChange={(e) => setExpenseTime(e.target.value)}
                        className={`mt-1.5 w-full rounded-[10px] border px-2.5 py-2.5 text-[14px] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                      />
                    </div>
                  </div>

                  <label
                    htmlFor="preview-expense-note"
                    className={`mt-3 block text-[13px] font-semibold ${textCls}`}
                  >
                    {category === 'Transportation' ? 'Extra Note (Optional)' : 'Expense Note'}
                  </label>
                  <textarea
                    id="preview-expense-note"
                    maxLength={500}
                    value={expenseNote}
                    onChange={(e) => setExpenseNote(e.target.value)}
                    placeholder="Describe the expense"
                    rows={3}
                    className={`mt-1.5 w-full resize-y rounded-[10px] border px-3 py-2.5 text-[15px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                  />

                  {expenseError && (
                    <p
                      className={`mt-2 text-[13px] font-medium ${
                        darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                      }`}
                    >
                      {expenseError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingTx}
                    className="mt-3 w-full rounded-[12px] bg-gradient-to-r from-[#0d9488] via-[#0891b2] to-[#0284c7] px-4 py-3 text-[15px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(2,132,199,0.55)] transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                  >
                    {savingTx ? 'Saving...' : 'Add Expense'}
                  </button>
                </form>
              </div>
            ) : (
              <div key="page-history" className="mt-page-in">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className={`text-[19px] font-bold ${textCls}`}>Transaction History</h3>
                  <select
                    aria-label="Filter by month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className={`rounded-[9px] border px-2.5 py-1.5 text-[12px] font-semibold focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                  >
                    <option value="all" className={optionCls}>Last 6 Months</option>
                    {monthOptions.map((mk) => (
                      <option key={mk} value={mk} className={optionCls}>
                        {formatMonthShort(mk)}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  className={`mb-2.5 flex gap-1 rounded-[11px] p-1 ${
                    darkMode ? 'bg-[#101a16]' : 'bg-[#edf2ee]'
                  }`}
                  role="tablist"
                >
                  {(['All', 'Added', 'Expense'] as FilterTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={filter === tab}
                      onClick={() => setFilter(tab)}
                      className={`flex-1 rounded-[8px] px-2 py-2.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                        filter === tab
                          ? darkMode
                            ? 'bg-[#1c2d26] text-[#e5f4ed] shadow-sm'
                            : 'bg-white text-[#173f35] shadow-sm'
                          : darkMode
                            ? 'text-[#8ea59b] hover:text-[#e5f4ed]'
                            : 'text-[#52645a] hover:text-[#173f35]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <div
                  className={`mb-2.5 grid grid-cols-3 gap-1.5 rounded-[12px] border px-3 py-2 text-center ${subBoxCls}`}
                >
                  <div>
                    <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedCls}`}>
                      Added
                    </div>
                    <div
                      className={`mt-0.5 text-[12.5px] font-bold tabular-nums ${
                        darkMode ? 'text-emerald-400' : 'text-emerald-700'
                      }`}
                    >
                      {formatMoney(periodAdded)}
                    </div>
                  </div>
                  <div className={`border-x ${dividerCls}`}>
                    <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedCls}`}>
                      Spent
                    </div>
                    <div
                      className={`mt-0.5 text-[12.5px] font-bold tabular-nums ${
                        darkMode ? 'text-amber-300' : 'text-[#d97706]'
                      }`}
                    >
                      {formatMoney(periodSpent)}
                    </div>
                  </div>
                  <div>
                    <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedCls}`}>
                      Records
                    </div>
                    <div className={`mt-0.5 text-[12.5px] font-bold tabular-nums ${textCls}`}>
                      {filteredHistory.length}
                    </div>
                  </div>
                </div>

                <div className={`rounded-[16px] border px-3.5 py-1 ${surfaceCls}`}>
                  {filteredHistory.length === 0 ? (
                    <div className={`py-10 text-center text-[13.5px] ${mutedCls}`}>
                      {selectedMonth === 'all'
                        ? 'No transactions yet.'
                        : `No transactions in ${formatMonthHeading(selectedMonth)}.`}
                    </div>
                  ) : (
                    filteredHistory.map((tx, idx) => {
                      const monthKey = getMonthKeyFromTx(tx);
                      const prevMonthKey =
                        idx > 0 ? getMonthKeyFromTx(filteredHistory[idx - 1]) : null;
                      const showMonthHeader =
                        selectedMonth === 'all' && monthKey !== prevMonthKey;
                      const catStyle =
                        tx.mode === 'add'
                          ? {
                              dot: 'bg-emerald-500',
                              chipLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                              chipDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
                            }
                          : getCategoryAccent(tx.category);
                      return (
                        <React.Fragment key={tx.id || `${tx.date}-${idx}`}>
                          {showMonthHeader && (
                            <div
                              className={`border-b pt-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider ${dividerCls} ${
                                darkMode ? 'text-[#7fd3ab]' : 'text-[#0f6b56]'
                              }`}
                            >
                              {formatMonthHeading(monthKey)}
                            </div>
                          )}
                          <article
                            className={`border-b py-3 transition-colors last:border-b-0 ${dividerCls}`}
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold">
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${catStyle.dot}`}
                                  aria-hidden="true"
                                />
                                <span className={`truncate text-[14.5px] ${textCls}`}>
                                  {tx.mode === 'add' ? 'Money Added' : tx.category}
                                </span>
                              </span>
                              <span
                                className={`whitespace-nowrap text-[14.5px] tabular-nums ${
                                  tx.mode === 'add'
                                    ? darkMode
                                      ? 'text-emerald-400'
                                      : 'text-emerald-600'
                                    : darkMode
                                      ? 'text-amber-300'
                                      : 'text-[#d97706]'
                                }`}
                              >
                                {tx.mode === 'add' ? '+' : '−'} {formatMoney(tx.amount)}
                              </span>
                            </div>
                            {tx.note && (
                              <p
                                className={`mt-1 pl-[18px] whitespace-pre-wrap break-words text-[12.5px] ${mutedCls}`}
                              >
                                {tx.note}
                              </p>
                            )}
                            <div className="mt-1.5 flex items-center justify-between gap-2 pl-[18px]">
                              <div
                                className={`flex min-w-0 items-center gap-1.5 text-[11.5px] tabular-nums ${
                                  darkMode ? 'text-[#7c9489]' : 'text-[#6c8279]'
                                }`}
                              >
                                <Clock className="h-3 w-3 shrink-0" />
                                <span className="truncate">{tx.date}</span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => requestEditTx(tx)}
                                  aria-label={`Edit ${tx.mode === 'add' ? 'added money' : tx.category} (PIN required)`}
                                  title="Edit (PIN required)"
                                  className={`inline-flex h-7 items-center gap-1 rounded-[7px] border px-2 text-[11px] font-semibold ${outlineBtnCls}`}
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteTx(tx)}
                                  aria-label={`Delete ${tx.mode === 'add' ? 'added money' : tx.category} (PIN required)`}
                                  title="Delete (PIN required)"
                                  className={`inline-flex h-7 items-center gap-1 rounded-[7px] border px-2 text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
                                    darkMode
                                      ? 'border-[#4a2b2e] bg-[#2a191b] text-[#f87171] hover:bg-[#382124]'
                                      : 'border-[#e8c6c8] bg-white text-[#c53b42] hover:bg-[#fdf2f2]'
                                  }`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Del</span>
                                </button>
                              </div>
                            </div>
                          </article>
                        </React.Fragment>
                      );
                    })
                  )}
                </div>
                <p
                  className={`mt-2 flex items-center justify-center gap-1 text-[11px] ${mutedCls}`}
                >
                  <Lock className="h-3 w-3" />
                  <span>Auto-keeps last 6 months • Older auto-removed • Edit &amp; Delete need PIN</span>
                </p>
              </div>
            )}
          </div>

          <nav
            aria-label="Mobile app navigation"
            className={`absolute bottom-0 left-0 right-0 flex items-center justify-around border-t px-3 py-2 ${
              darkMode
                ? 'border-[#22322c] bg-[#101a16]'
                : 'border-[#dce5df] bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setPage('home')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-[10px] px-3 text-[12px] transition-colors whitespace-nowrap ${
                page === 'home'
                  ? darkMode
                    ? 'font-bold text-[#4ade80]'
                    : 'font-bold text-[#16834b]'
                  : darkMode
                    ? 'font-medium text-[#8ba398] hover:text-[#e5f4ed]'
                    : 'font-medium text-[#68776e] hover:text-[#173f35]'
              }`}
            >
              <LayoutGrid className="h-[19px] w-[19px]" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => setPage('history')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-[10px] px-3 text-[12px] transition-colors whitespace-nowrap ${
                page === 'history'
                  ? darkMode
                    ? 'font-bold text-[#4ade80]'
                    : 'font-bold text-[#16834b]'
                  : darkMode
                    ? 'font-medium text-[#8ba398] hover:text-[#e5f4ed]'
                    : 'font-medium text-[#68776e] hover:text-[#173f35]'
              }`}
            >
              <Clock className="h-[19px] w-[19px]" />
              <span>Transaction History</span>
            </button>
          </nav>

          {menuOpen && (
            <div className="absolute inset-0 z-20 flex justify-end">
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className={`mt-backdrop-in absolute inset-0 ${darkMode ? 'bg-black/65' : 'bg-[#07110d]/55'}`}
              />
              <aside
                aria-label="App menu"
                className={`mt-drawer-in relative z-10 flex h-full w-[78%] max-w-[270px] flex-col shadow-xl ${
                  darkMode
                    ? 'border-l border-[#23352e] bg-[#131f1b] text-[#edf5f1]'
                    : 'bg-white text-[#17221d]'
                }`}
              >
                <div className={`flex items-center justify-between border-b px-4 py-3.5 ${dividerCls}`}>
                  <span className={`text-[16px] font-bold ${textCls}`}>Menu</span>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className={`flex h-9 w-9 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={openProfileModal}
                  className={`mx-3 mt-3 flex items-center gap-3 rounded-[12px] border p-3 text-left transition-colors ${subBoxCls} ${
                    darkMode ? 'hover:bg-[#192822]' : 'hover:bg-[#e9f0ec]'
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#173f35] text-[15px] font-bold text-white">
                    {savedPhoto ? (
                      <img src={savedPhoto} alt="Profile" className="h-full w-full object-cover" />
                    ) : profileInitial ? (
                      profileInitial
                    ) : (
                      <User className="h-[18px] w-[18px]" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate text-[14px] font-bold ${textCls}`}>
                      {data.profile?.name || 'My Profile'}
                    </span>
                    <span className={`block truncate text-[12px] ${mutedCls}`}>
                      {user ? user.email || 'Cloud Sync Active' : data.profile?.contact || 'Tap to edit profile'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={darkMode}
                  onClick={toggleDarkMode}
                  className={`mx-3 mt-2.5 flex items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-colors ${subBoxCls} ${
                    darkMode ? 'hover:bg-[#192822]' : 'hover:bg-[#e9f0ec]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {darkMode ? (
                      <Moon className="h-4 w-4 text-[#7fd3ab]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#173f35]" />
                    )}
                    <span className={`text-[13px] font-semibold ${textCls}`}>Dark Mode</span>
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      darkMode ? 'bg-[#198754]' : 'bg-[#cbd8d0]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        darkMode ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setNotesOpen(true);
                  }}
                  className={`mx-3 mt-2.5 flex items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-colors ${subBoxCls} ${
                    darkMode ? 'hover:bg-[#192822]' : 'hover:bg-[#e9f0ec]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <StickyNote
                      className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`}
                    />
                    <span className={`text-[13px] font-semibold ${textCls}`}>Notes</span>
                  </span>
                  <span className={`text-[12px] font-semibold tabular-nums ${mutedCls}`}>
                    {notes.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setCalcOpen(true);
                  }}
                  className={`mx-3 mt-2.5 flex items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-colors ${subBoxCls} ${
                    darkMode ? 'hover:bg-[#192822]' : 'hover:bg-[#e9f0ec]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Calculator
                      className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`}
                    />
                    <span className={`text-[13px] font-semibold ${textCls}`}>Calculator</span>
                  </span>
                  <span className={`text-[11px] font-medium tracking-wider ${mutedCls}`}>
                    + − × ÷
                  </span>
                </button>

                {user?.emailVerified &&
                  user.email?.toLowerCase() === ADMIN_EMAIL && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setAdminOpen(true);
                      }}
                      className="mx-3 mt-2.5 flex items-center justify-between rounded-[12px] bg-gradient-to-r from-[#134e4a] via-[#0f766e] to-[#0284c7] px-3.5 py-2.5 text-left text-white shadow transition-all active:scale-[0.98]"
                    >
                      <span className="flex items-center gap-2.5">
                        <Shield className="h-4 w-4" />
                        <span className="text-[13px] font-bold">Admin Panel</span>
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-85">
                        Owner
                      </span>
                    </button>
                  )}

                <div className="flex-1" />

                <div className={`mt-auto border-t px-4 py-3 text-center text-[11px] leading-relaxed ${dividerCls} ${mutedCls}`}>
                  Any idea? Share with us. Call{' '}
                  <a
                    href="tel:01977668660"
                    className={`font-semibold underline underline-offset-2 ${
                      darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'
                    }`}
                  >
                    01977-668660
                  </a>
                </div>
              </aside>
            </div>
          )}

          {profileOpen && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-3">
              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setProfileOpen(false)}
                className={`mt-backdrop-in absolute inset-0 ${
                  darkMode ? 'bg-black/65 backdrop-blur-[2px]' : 'bg-[#0e1f19]/45'
                }`}
              />
              <div
                className={`mt-modal-in relative z-10 max-h-[88%] w-full overflow-y-auto rounded-[18px] border p-4 shadow-xl ${surfaceCls}`}
              >
                <form onSubmit={handleSaveProfile}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[16px] font-bold ${textCls}`}>Profile &amp; Account</span>
                    <button
                      type="button"
                      onClick={() => setProfileOpen(false)}
                      aria-label="Close profile"
                      className={`flex h-9 w-9 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="my-3 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      aria-label="Choose profile photo"
                      className={`group relative flex h-18 w-18 items-center justify-center overflow-hidden rounded-full bg-[#173f35] text-[24px] font-bold text-white ring-2 transition-transform active:scale-95 ${
                        darkMode ? 'ring-[#2c463c]' : 'ring-[#dce5df]'
                      }`}
                    >
                      {profilePhoto ? (
                        <img
                          src={profilePhoto}
                          alt="Profile preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getProfileInitial(profileName) || <User className="h-7 w-7" />
                      )}
                      <span className="absolute bottom-0 inset-x-0 flex items-center justify-center bg-[#0e1f19]/60 py-0.5 text-white">
                        <Camera className="h-3 w-3" />
                      </span>
                    </button>
                    <div className="flex items-center gap-3 text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className={darkMode ? 'text-[#4ade80] hover:underline' : 'text-[#198754] hover:underline'}
                      >
                        {profilePhoto ? 'Change Photo' : 'Add Photo'}
                      </button>
                      {profilePhoto && (
                        <button
                          type="button"
                          onClick={() => setProfilePhoto('')}
                          className={darkMode ? 'text-[#f87171] hover:underline' : 'text-[#c53b42] hover:underline'}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className={`text-[11px] ${mutedCls}`}>Photo &amp; name sync across your phones</p>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePhotoChange}
                      className="hidden"
                    />
                  </div>

                  <label
                    htmlFor="preview-profile-name"
                    className={`block text-[13px] font-semibold ${textCls}`}
                  >
                    Name
                  </label>
                  <input
                    id="preview-profile-name"
                    type="text"
                    maxLength={80}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Enter your name"
                    className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                  />

                  <label
                    htmlFor="preview-profile-contact"
                    className={`mt-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold ${textCls}`}
                  >
                    <span>{user ? 'Account Info' : 'Phone / Email'} {!user && <span className={`font-normal ${mutedCls}`}>(Optional)</span>}</span>
                    {user && (
                      <span className={`text-[10.5px] font-semibold ${darkMode ? 'text-[#4ade80]' : 'text-[#198754]'}`}>
                        {isPhoneAccount ? 'Phone + PIN Account' : 'Google Account'}
                      </span>
                    )}
                  </label>
                  <input
                    id="preview-profile-contact"
                    type="text"
                    maxLength={120}
                    readOnly={Boolean(user)}
                    value={
                      user
                        ? isPhoneAccount
                          ? formatPhoneLabel(user.email)
                          : user.email || ''
                        : profileContact
                    }
                    onChange={(e) => setProfileContact(e.target.value)}
                    placeholder="e.g. 017XX-XXXXXX"
                    className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls} ${user ? 'opacity-90' : ''}`}
                  />

                  <button
                    type="submit"
                    className="mt-3 w-full rounded-[12px] bg-gradient-to-r from-[#15803d] to-[#10b981] px-4 py-2.5 text-[14px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(16,185,129,0.45)] transition-all duration-150 hover:opacity-95 active:scale-[0.98]"
                  >
                    Save Profile
                  </button>
                </form>

                {/* Google Drive Sync Section */}
                <div className={`mt-4 border-t pt-3.5 ${dividerCls}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex items-center gap-1.5 text-[13px] font-bold ${textCls}`}>
                      <Cloud className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`} />
                      <span>Google Drive Sync</span>
                    </div>
                    {user && (
                      <span
                        className={`text-[10px] font-semibold ${
                          !online
                            ? mutedCls
                            : syncState === 'synced' && driveConnected
                              ? darkMode
                                ? 'text-[#34d399]'
                                : 'text-[#059669]'
                              : syncState === 'needs_reconnect' || !driveConnected
                                ? darkMode
                                  ? 'text-amber-300'
                                  : 'text-amber-700'
                                : mutedCls
                        }`}
                      >
                        {!online
                          ? 'Offline'
                          : syncState === 'synced' && driveConnected
                            ? 'Connected'
                            : syncState === 'needs_reconnect' || !driveConnected
                              ? 'Reconnect'
                              : syncState === 'syncing'
                                ? 'Syncing…'
                                : 'Issue'}
                      </span>
                    )}
                  </div>

                  {!user ? (
                    <div className="mt-2 space-y-3">
                      <div className={`rounded-[12px] border p-3 ${subBoxCls}`}>
                        <div className={`text-[12px] font-bold ${textCls}`}>
                          Phone Number + PIN Login (Free)
                        </div>
                        <p className={`mt-0.5 text-[11px] leading-relaxed ${mutedCls}`}>
                          No Google Drive setup needed. Use the same Phone Number &amp; 4–6 digit PIN on any phone to sync everything — and the same PIN locks balance &amp; transaction edits.
                        </p>
                        <input
                          type="tel"
                          inputMode="tel"
                          maxLength={20}
                          value={phoneLoginInput}
                          onChange={(e) => setPhoneLoginInput(e.target.value)}
                          placeholder="Phone number (e.g. 017XX-XXXXXX)"
                          className={`mt-2 w-full rounded-[9px] border px-3 py-2 text-[13px] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                        />
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={phonePinInput}
                          onChange={(e) => setPhonePinInput(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                          placeholder="4–6 digit PIN"
                          className={`mt-2 w-full rounded-[9px] border px-3 py-2 text-[13px] tracking-[0.2em] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                        />
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void handlePhonePinAuth('login')}
                            disabled={authBusy}
                            className="rounded-[9px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-2 text-[12.5px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
                          >
                            {authBusy ? 'Please wait...' : 'Login'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePhonePinAuth('signup')}
                            disabled={authBusy}
                            className={`rounded-[9px] border px-3 py-2 text-[12.5px] font-bold transition-transform active:scale-[0.98] disabled:opacity-60 ${outlineBtnCls}`}
                          >
                            Create Account
                          </button>
                        </div>
                      </div>

                      <details className={`rounded-[10px] border px-3 py-2 ${subBoxCls}`}>
                        <summary className={`cursor-pointer text-[11.5px] font-semibold ${mutedCls}`}>
                          Or use Google Drive Sync (Optional)
                        </summary>
                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          disabled={authBusy}
                          className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-[12.5px] font-bold transition-transform active:scale-[0.98] disabled:opacity-60 ${outlineBtnCls}`}
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                            <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.6-.21-2.36H12v4.47h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.72z" />
                            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.11A12 12 0 0 0 12 24z" />
                            <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.6H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l3.99-3.11z" />
                            <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l3.99 3.11c.95-2.84 3.6-4.95 6.72-4.95z" />
                          </svg>
                          <span>{authBusy ? 'Connecting...' : 'Continue with Google Drive'}</span>
                        </button>
                      </details>
                    </div>
                  ) : (
                    <div className={`mt-2 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                      <div className={`truncate text-[12px] font-semibold ${textCls}`}>
                        {isPhoneAccount ? `Phone: ${formatPhoneLabel(user.email)}` : user.email}
                      </div>
                      <div className={`mt-0.5 text-[11px] ${mutedCls}`}>
                        {!online
                          ? pendingOps.length > 0
                            ? `Offline — ${pendingOps.length} pending (auto-syncs when online)`
                            : 'Offline — auto-syncs when online'
                          : !isPhoneAccount && (syncState === 'needs_reconnect' || !driveConnected)
                            ? 'Drive session paused — reconnect to resume auto-sync'
                            : syncState === 'syncing'
                              ? isPhoneAccount
                                ? 'Syncing with Cloud...'
                                : 'Syncing with Google Drive...'
                              : syncState === 'synced'
                                ? driveLastSyncMs > 0
                                  ? `Synced (${netLabel}) · ${new Date(driveLastSyncMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                  : isPhoneAccount
                                    ? `Synced via Cloud (${netLabel})`
                                    : `Synced via Google Drive (${netLabel})`
                                : 'Sync needs attention — will retry'}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {!isPhoneAccount && (syncState === 'needs_reconnect' || !driveConnected) ? (
                          <button
                            type="button"
                            onClick={() => void handleReconnectDrive()}
                            disabled={authBusy || !online}
                            className="inline-flex items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-2.5 py-1.5 text-[11px] font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{authBusy ? 'Connecting...' : 'Reconnect Drive'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void flushPendingQueue(true)}
                            disabled={!online || syncState === 'syncing'}
                            className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[11px] font-semibold transition-transform active:scale-95 disabled:opacity-50 ${outlineBtnCls}`}
                          >
                            <RefreshCw className={`h-3 w-3 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                            <span>
                              {pendingOps.length > 0 ? `Sync Now (${pendingOps.length})` : 'Sync Now'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSignOut}
                          disabled={authBusy}
                          className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[11px] font-semibold transition-transform active:scale-95 disabled:opacity-60 ${
                            darkMode
                              ? 'border-[#4a2b2e] bg-[#2a191b] text-[#f87171] hover:bg-[#362023]'
                              : 'border-[#dce5df] bg-white text-[#c53b42] hover:bg-[#fdf2f2]'
                          }`}
                        >
                          <LogOut className="h-3 w-3" />
                          <span>Sign Out</span>
                        </button>
                      </div>

                      <div className={`mt-2.5 border-t pt-2.5 ${dividerCls}`}>
                        <p className={`text-[10px] leading-relaxed ${mutedCls}`}>
                          {isPhoneAccount
                            ? 'Free cloud sync active! Log in with this same Phone Number & PIN on any phone to get identical balance, transactions, notes, and custom categories.'
                            : 'Private app-only Google Drive folder syncs transactions, balance, notes, and custom categories across all phones signed into this Gmail.'}
                        </p>
                        {!isPhoneAccount && driveConnected && online && (
                          <button
                            type="button"
                            onClick={requestResetDriveBackup}
                            className={`mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold underline-offset-2 hover:underline ${
                              darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                            }`}
                          >
                            <Lock className="h-3 w-3" />
                            <span>Reset Cloud Backup</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {accountError && (
                    <p
                      className={`mt-2 text-[12px] font-medium ${
                        darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                      }`}
                    >
                      {accountError}
                    </p>
                  )}
                </div>

                {/* 4–6 Digit App PIN Lock Section */}
                <div className={`mt-4 border-t pt-3.5 ${dividerCls}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex items-center gap-1.5 text-[13px] font-bold ${textCls}`}>
                      <ShieldCheck className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`} />
                      <span>App PIN Lock</span>
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        pinActive
                          ? darkMode
                            ? 'text-[#34d399]'
                            : 'text-[#059669]'
                          : mutedCls
                      }`}
                    >
                      {pinActive ? 'ON' : 'OFF'}
                    </span>
                  </div>

                  {pinMode === 'idle' ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {!pinActive ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPinMode('set');
                            setPinFormError('');
                            setNewPinInput('');
                            setConfirmPinInput('');
                          }}
                          className={`w-full rounded-[10px] border px-3 py-2 text-[13px] font-semibold ${outlineBtnCls}`}
                        >
                          Set 4–6 Digit PIN
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleLockNow}
                            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[12px] font-semibold text-white ${
                              darkMode
                                ? 'border border-[#24594a] bg-[#164236] hover:bg-[#1c5243]'
                                : 'bg-[#173f35] hover:opacity-95'
                            }`}
                          >
                            <Lock className="h-3.5 w-3.5" />
                            <span>Lock Now</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode('change');
                              setPinFormError('');
                              setCurrentPinInput('');
                              setNewPinInput('');
                              setConfirmPinInput('');
                            }}
                            className={`rounded-[10px] border px-2.5 py-2 text-[12px] font-semibold ${outlineBtnCls}`}
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode('disable');
                              setPinFormError('');
                              setCurrentPinInput('');
                            }}
                            className={`rounded-[10px] border px-2.5 py-2 text-[12px] font-semibold ${
                              darkMode
                                ? 'border-[#4a2b2e] bg-[#2a191b] text-[#f87171] hover:bg-[#362023]'
                                : 'border-[#e8c6c8] bg-white text-[#c53b42] hover:bg-[#fdf2f2]'
                            }`}
                          >
                            Disable
                          </button>

                          <div className={`mt-0.5 w-full space-y-2 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                            <div className={`text-[11px] font-semibold ${mutedCls}`}>
                              Use PIN for
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={pinScope.lockApp}
                              onClick={() => updatePinScope({ lockApp: !pinScope.lockApp })}
                              className="flex w-full items-center justify-between gap-2 text-left"
                            >
                              <span>
                                <span className={`block text-[12px] font-semibold ${textCls}`}>
                                  App Lock
                                </span>
                                <span className={`block text-[10px] ${mutedCls}`}>
                                  Ask PIN when opening app
                                </span>
                              </span>
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                  pinScope.lockApp
                                    ? 'bg-gradient-to-r from-[#10b981] to-[#0284c7]'
                                    : darkMode
                                      ? 'bg-[#2a3f37]'
                                      : 'bg-[#cbd8d0]'
                                }`}
                              >
                                <span
                                  className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                    pinScope.lockApp ? 'translate-x-4' : 'translate-x-0.5'
                                  }`}
                                />
                              </span>
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={pinScope.lockBalance}
                              onClick={() => updatePinScope({ lockBalance: !pinScope.lockBalance })}
                              className={`flex w-full items-center justify-between gap-2 border-t pt-2 text-left ${dividerCls}`}
                            >
                              <span>
                                <span className={`block text-[12px] font-semibold ${textCls}`}>
                                  Balance Edit Lock
                                </span>
                                <span className={`block text-[10px] ${mutedCls}`}>
                                  Always required for Balance Add/Less &amp; History Edit/Delete
                                </span>
                              </span>
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                  pinScope.lockBalance
                                    ? 'bg-gradient-to-r from-[#10b981] to-[#0284c7]'
                                    : darkMode
                                      ? 'bg-[#2a3f37]'
                                      : 'bg-[#cbd8d0]'
                                }`}
                              >
                                <span
                                  className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                    pinScope.lockBalance ? 'translate-x-4' : 'translate-x-0.5'
                                  }`}
                                />
                              </span>
                            </button>
                            {!pinScope.lockApp && !pinScope.lockBalance && (
                              <p
                                className={`text-[10px] font-medium ${
                                  darkMode ? 'text-amber-300' : 'text-[#b45309]'
                                }`}
                              >
                                Both switches are off — turn one on to use your saved PIN.
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className={`mt-2 space-y-2 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                      {(pinMode === 'change' || pinMode === 'disable') && (
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={currentPinInput}
                          onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Current PIN"
                          className={`w-full rounded-[9px] border px-3 py-2 text-[14px] tracking-widest tabular-nums focus:border-[#198754] focus:outline-none ${inputCls}`}
                        />
                      )}
                      {(pinMode === 'set' || pinMode === 'change') && (
                        <>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={newPinInput}
                            onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="New 4–6 digit PIN"
                            className={`w-full rounded-[9px] border px-3 py-2 text-[14px] tracking-widest tabular-nums focus:border-[#198754] focus:outline-none ${inputCls}`}
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={confirmPinInput}
                            onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Confirm PIN"
                            className={`w-full rounded-[9px] border px-3 py-2 text-[14px] tracking-widest tabular-nums focus:border-[#198754] focus:outline-none ${inputCls}`}
                          />
                        </>
                      )}
                      {pinFormError && (
                        <p
                          className={`text-[12px] font-medium ${
                            darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                          }`}
                        >
                          {pinFormError}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handlePinSubmit}
                          disabled={pinBusy}
                          className={`flex-1 rounded-[9px] px-3 py-2 text-[12px] font-bold text-white disabled:opacity-60 ${
                            pinMode === 'disable' ? 'bg-[#c53b42]' : 'bg-[#198754]'
                          }`}
                        >
                          {pinBusy
                            ? 'Saving...'
                            : pinMode === 'disable'
                              ? 'Disable PIN'
                              : 'Save PIN'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPinMode('idle');
                            setPinFormError('');
                          }}
                          className={`rounded-[9px] border px-3 py-2 text-[12px] font-semibold ${outlineBtnCls}`}
                        >
                          Cancel
                        </button>
                      </div>
                      {(pinMode === 'change' || pinMode === 'disable') && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            setPinMode('idle');
                            setPinFormError('');
                            setResetError('');
                            setLockView('forgot');
                            setIsLocked(true);
                          }}
                          className={`block w-full pt-1 text-center text-[11px] font-semibold underline underline-offset-2 ${
                            darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'
                          }`}
                        >
                          Forgot current PIN?
                        </button>
                      )}
                    </div>
                  )}

                  {/* Custom Recovery Q&A Section */}
                  <div className={`mt-3 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[12px] font-bold ${textCls}`}>Recovery Q&amp;A</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          qaActive ? (darkMode ? 'text-emerald-400' : 'text-emerald-700') : mutedCls
                        }`}
                      >
                        {qaActive ? 'Set' : 'Not set'}
                      </span>
                    </div>
                    {!qaOpen ? (
                      <>
                        {qaActive && (
                          <p className={`mt-1 truncate text-[11px] ${mutedCls}`}>
                            Q: {data.pinLock?.pinQuestion}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setQaQuestionInput(data.pinLock?.pinQuestion || '');
                            setQaAnswerInput('');
                            setQaError('');
                            setQaOpen(true);
                          }}
                          className={`mt-2 w-full rounded-[9px] border px-3 py-1.5 text-[12px] font-semibold ${outlineBtnCls}`}
                        >
                          {qaActive ? 'Update Recovery Q&A' : 'Set Recovery Q&A'}
                        </button>
                      </>
                    ) : (
                      <div className="mt-2 space-y-2">
                        <input
                          type="text"
                          maxLength={160}
                          value={qaQuestionInput}
                          onChange={(e) => setQaQuestionInput(e.target.value)}
                          placeholder="Your own question (e.g. Favorite food?)"
                          className={`w-full rounded-[9px] border px-3 py-2 text-[13px] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={qaAnswerInput}
                          onChange={(e) => setQaAnswerInput(e.target.value)}
                          placeholder="Your secret answer"
                          className={`w-full rounded-[9px] border px-3 py-2 text-[13px] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                        />
                        <p className={`text-[10px] ${mutedCls}`}>
                          Answer is saved securely as a hash (case-insensitive).
                        </p>
                        {qaError && (
                          <p
                            className={`text-[11px] font-medium ${
                              darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                            }`}
                          >
                            {qaError}
                          </p>
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveQa()}
                            disabled={qaBusy}
                            className="flex-1 rounded-[9px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-2 text-[12px] font-bold text-white transition-all duration-150 active:scale-[0.98] disabled:opacity-60"
                          >
                            {qaBusy ? 'Saving...' : 'Save Q&A'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQaOpen(false);
                              setQaError('');
                            }}
                            className={`rounded-[9px] border px-3 py-2 text-[12px] font-semibold ${outlineBtnCls}`}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Compact Mini-PIN Popup for Balance Edit / Add Money */}
          {balancePinOpen && pinActive && !isLocked && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Enter PIN to continue"
              className="absolute inset-0 z-40 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close PIN popup"
                onClick={() => {
                  verifySeqRef.current += 1;
                  if (clearPinTimerRef.current !== null) {
                    window.clearTimeout(clearPinTimerRef.current);
                    clearPinTimerRef.current = null;
                  }
                  pinPurposeRef.current = 'app';
                  setBalancePinOpen(false);
                  setPinEntry('');
                  setPinUnlockError('');
                }}
                className="mt-backdrop-in absolute inset-0 bg-[#071612]/55 backdrop-blur-[3px]"
              />
              <div
                className={`mt-modal-in relative z-10 w-full max-w-[278px] rounded-[22px] border p-4 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.58)] ${surfaceCls}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-sm">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <span className={`block truncate text-[13.5px] font-bold leading-tight ${textCls}`}>
                        {pinPopupTitle}
                      </span>
                      <span className={`block text-[10px] leading-tight ${mutedCls}`}>
                        Enter your 4–6 digit PIN to continue
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => {
                      verifySeqRef.current += 1;
                      if (clearPinTimerRef.current !== null) {
                        window.clearTimeout(clearPinTimerRef.current);
                        clearPinTimerRef.current = null;
                      }
                      pinPurposeRef.current = 'app';
                      setBalancePinOpen(false);
                      setPinEntry('');
                      setPinUnlockError('');
                    }}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border transition-colors ${iconBtnCls}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div
                  className={`mx-auto mt-3.5 flex h-10 w-fit items-center justify-center gap-2.5 rounded-full border px-4 ${
                    darkMode
                      ? 'border-[#2b4239] bg-[#0d1714]'
                      : 'border-[#d2e3dc] bg-[#f1f7f5]'
                  } ${pinShake ? 'mt-pin-shake border-amber-400' : ''}`}
                >
                  {Array.from({ length: totalDots }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full transition-colors duration-150 ${
                        i < pinEntry.length
                          ? 'mt-dot-pop bg-gradient-to-br from-[#0d9488] to-[#0284c7] shadow-[0_0_8px_rgba(13,148,136,0.55)]'
                          : darkMode
                            ? 'border border-[#4a6b5e] bg-transparent'
                            : 'border border-[#9ab8ad] bg-transparent'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-2 min-h-[18px] text-center">
                  {cooldownLeft > 0 ? (
                    <p
                      className={`text-[11px] font-semibold tabular-nums ${
                        darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                      }`}
                    >
                      Too many wrong attempts. Try again in {cooldownLeft}s.
                    </p>
                  ) : pinUnlockError ? (
                    <p
                      className={`text-[11px] font-semibold ${
                        darkMode ? 'text-amber-300' : 'text-[#d97706]'
                      }`}
                    >
                      {pinUnlockError}
                    </p>
                  ) : (
                    <span className={`text-[10.5px] ${mutedCls}`}>
                      Secured with salted PIN verification
                    </span>
                  )}
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeypadDigit(digit)}
                      className={`flex h-10 items-center justify-center rounded-[11px] border text-[16px] font-semibold tabular-nums transition-all duration-100 active:scale-95 ${
                        darkMode
                          ? 'border-[#263a33] bg-[#192823] text-[#edf5f1] hover:bg-[#22352f]'
                          : 'border-[#d8e7e1] bg-[#f4f9f7] text-[#13251f] hover:bg-[#e5f1ed]'
                      }`}
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      verifySeqRef.current += 1;
                      if (clearPinTimerRef.current !== null) {
                        window.clearTimeout(clearPinTimerRef.current);
                        clearPinTimerRef.current = null;
                      }
                      setPinEntry('');
                      setPinUnlockError('');
                    }}
                    className={`flex h-10 items-center justify-center rounded-[11px] border text-[11px] font-semibold transition-all duration-100 active:scale-95 ${
                      darkMode
                        ? 'border-[#22332d] bg-[#101a16] text-[#92aea3] hover:bg-[#182621]'
                        : 'border-[#e0ece7] bg-white text-[#556d63] hover:bg-[#f1f7f5]'
                    }`}
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadDigit('0')}
                    className={`flex h-10 items-center justify-center rounded-[11px] border text-[16px] font-semibold tabular-nums transition-all duration-100 active:scale-95 ${
                      darkMode
                        ? 'border-[#263a33] bg-[#192823] text-[#edf5f1] hover:bg-[#22352f]'
                        : 'border-[#d8e7e1] bg-[#f4f9f7] text-[#13251f] hover:bg-[#e5f1ed]'
                    }`}
                  >
                    0
                  </button>
                  <button
                    type="button"
                    aria-label="Delete digit"
                    onClick={() => {
                      verifySeqRef.current += 1;
                      if (clearPinTimerRef.current !== null) {
                        window.clearTimeout(clearPinTimerRef.current);
                        clearPinTimerRef.current = null;
                      }
                      setPinEntry((prev) => prev.slice(0, -1));
                    }}
                    className={`flex h-10 items-center justify-center rounded-[11px] border transition-all duration-100 active:scale-95 ${
                      darkMode
                        ? 'border-[#22332d] bg-[#101a16] text-[#c7ddd4] hover:bg-[#182621]'
                        : 'border-[#e0ece7] bg-white text-[#135142] hover:bg-[#f1f7f5]'
                    }`}
                  >
                    <Delete className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setBalancePinOpen(false);
                      pinPurposeRef.current = 'app';
                      setPinEntry('');
                      setPinUnlockError('');
                      setResetError('');
                      setForgotAnswerInput('');
                      setForgotQaError('');
                      setLockView('forgot');
                      setIsLocked(true);
                    }}
                    className={`text-[11px] font-semibold underline underline-offset-2 ${
                      darkMode ? 'text-[#6ee7b7]' : 'text-[#0d7363]'
                    }`}
                  >
                    Forgot PIN?
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PIN Required Prompt when user tries to Edit/Delete without a PIN set */}
          {pinRequiredModalOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="PIN required"
              className="absolute inset-0 z-40 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPinRequiredModalOpen(false)}
                className="mt-backdrop-in absolute inset-0 bg-[#071612]/50 backdrop-blur-[2px]"
              />
              <div className={`mt-modal-in relative z-10 w-full max-w-[290px] rounded-[20px] border p-5 text-center shadow-xl ${surfaceCls}`}>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white">
                  <Lock className="h-5 w-5" />
                </div>
                <h4 className={`mt-3 text-[16px] font-bold ${textCls}`}>PIN Setup Required</h4>
                <p className={`mt-1.5 text-[12.5px] leading-relaxed ${mutedCls}`}>
                  To protect your records, set a 4–6 digit PIN before changing your balance, editing/deleting any transaction, or resetting Cloud Sync.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPinRequiredModalOpen(false);
                      setProfileOpen(true);
                      setPinMode('set');
                    }}
                    className="w-full rounded-[11px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-4 py-2.5 text-[13px] font-bold text-white"
                  >
                    Set Up PIN Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinRequiredModalOpen(false)}
                    className={`w-full rounded-[11px] border px-4 py-2 text-[12.5px] font-semibold ${outlineBtnCls}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Edit Transaction Modal (opened only after PIN verification) */}
          {editingTx && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Edit transaction"
              className="absolute inset-0 z-30 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close edit dialog"
                onClick={() => {
                  clearPinGrant();
                  setEditingTx(null);
                  setEditError('');
                }}
                className="mt-backdrop-in absolute inset-0 bg-[#071612]/55 backdrop-blur-[2px]"
              />
              <form
                onSubmit={handleSaveEditedTx}
                className={`mt-modal-in relative z-10 w-full max-w-[320px] rounded-[20px] border p-4 shadow-xl ${surfaceCls}`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className={`text-[16px] font-bold ${textCls}`}>
                    Edit {editingTx.mode === 'add' ? 'Money Added' : 'Expense'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      clearPinGrant();
                      setEditingTx(null);
                      setEditError('');
                    }}
                    aria-label="Close"
                    className={`flex h-7 w-7 items-center justify-center rounded-[8px] border ${iconBtnCls}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <label className={`block text-[12px] font-semibold ${textCls}`}>
                  Amount (৳)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  inputMode="decimal"
                  value={editAmount}
                  onChange={(e) => {
                    setEditAmount(e.target.value);
                    setEditError('');
                  }}
                  className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] tabular-nums ${inputCls}`}
                />

                {editingTx.mode === 'expense' && (
                  <>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <label className={`block text-[12px] font-semibold ${textCls}`}>
                        Category
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditCustomCatOpen((v) => !v);
                          setEditCustomCatError('');
                        }}
                        className={`inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                          darkMode
                            ? 'border-[#274639] bg-[#132920] text-[#7fd3ab] hover:bg-[#1a372b]'
                            : 'border-[#c8dfd4] bg-[#eef8f3] text-[#0f5c45] hover:bg-[#dff1e8]'
                        }`}
                      >
                        <Plus className="h-3 w-3" />
                        Custom
                      </button>
                    </div>
                    <select
                      value={editCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__custom__') {
                          setEditCustomCatOpen(true);
                          setEditCustomCatError('');
                          return;
                        }
                        setEditCategory(val);
                        if (val !== 'Bazar') setEditBazarSub('');
                        if (val !== 'Transportation') {
                          setEditTransportStart('');
                          setEditTransportDest('');
                        }
                        setEditError('');
                      }}
                      className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] ${inputCls}`}
                    >
                      <option value="" className={optionCls}>Select</option>
                      {allCategories.map((c) => (
                        <option key={c} value={c} className={optionCls}>
                          {c}
                        </option>
                      ))}
                      {editCategory &&
                        editCategory !== '__custom__' &&
                        !allCategories.includes(editCategory) && (
                          <option value={editCategory} className={optionCls}>
                            {editCategory}
                          </option>
                        )}
                      <option value="__custom__" className={optionCls}>
                        + Add Custom Category...
                      </option>
                    </select>

                    {editCustomCatOpen && (
                      <div className={`mt-2 rounded-[9px] border p-2 ${subBoxCls}`}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={MAX_CATEGORY_LEN}
                            value={editCustomCatInput}
                            onChange={(e) => {
                              setEditCustomCatInput(e.target.value);
                              setEditCustomCatError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addCustomCategory(editCustomCatInput, 'edit');
                              }
                            }}
                            placeholder="New category name"
                            className={`min-w-0 flex-1 rounded-[7px] border px-2 py-1 text-[12.5px] ${inputCls}`}
                          />
                          <button
                            type="button"
                            onClick={() => addCustomCategory(editCustomCatInput, 'edit')}
                            className="shrink-0 rounded-[7px] bg-[#198754] px-2.5 py-1 text-[11.5px] font-bold text-white"
                          >
                            Add
                          </button>
                        </div>
                        {editCustomCatError && (
                          <p
                            className={`mt-1 text-[11px] font-medium ${
                              darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                            }`}
                          >
                            {editCustomCatError}
                          </p>
                        )}
                      </div>
                    )}

                    {editCategory === 'Bazar' && (
                      <div className="mt-2">
                        <label className={`block text-[12px] font-semibold ${textCls}`}>
                          Bazar Subcategory{' '}
                          <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                        </label>
                        <select
                          value={editBazarSub}
                          onChange={(e) => {
                            setEditBazarSub(e.target.value);
                            setEditError('');
                          }}
                          className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[13.5px] ${inputCls}`}
                        >
                          <option value="" className={optionCls}>Select subcategory</option>
                          {BAZAR_SUBCATEGORIES.map((sub) => (
                            <option key={sub} value={sub} className={optionCls}>
                              {sub}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {editCategory === 'Transportation' && (
                      <div className="mt-2 space-y-2">
                        <div>
                          <label className={`block text-[12px] font-semibold ${textCls}`}>
                            Address 1 (Start){' '}
                            <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                          </label>
                          <input
                            type="text"
                            maxLength={MAX_ROUTE_ADDR_LEN}
                            value={editTransportStart}
                            onChange={(e) => {
                              setEditTransportStart(e.target.value);
                              setEditError('');
                            }}
                            placeholder="e.g., Mirpur 10"
                            className={`mt-1 w-full rounded-[10px] border px-3 py-1.5 text-[13px] ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className={`block text-[12px] font-semibold ${textCls}`}>
                            Address 2 (Destination){' '}
                            <span className={darkMode ? 'text-[#38bdf8]' : 'text-[#0284c7]'}>*</span>
                          </label>
                          <input
                            type="text"
                            maxLength={MAX_ROUTE_ADDR_LEN}
                            value={editTransportDest}
                            onChange={(e) => {
                              setEditTransportDest(e.target.value);
                              setEditError('');
                            }}
                            placeholder="e.g., Motijheel"
                            className={`mt-1 w-full rounded-[10px] border px-3 py-1.5 text-[13px] ${inputCls}`}
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <label className={`block text-[12px] font-semibold ${textCls}`}>Date</label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className={`mt-1 w-full rounded-[10px] border px-2 py-2 text-[12.5px] ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[12px] font-semibold ${textCls}`}>Time</label>
                    <input
                      type="time"
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className={`mt-1 w-full rounded-[10px] border px-2 py-2 text-[12.5px] ${inputCls}`}
                    />
                  </div>
                </div>

                <label className={`mt-2.5 block text-[12px] font-semibold ${textCls}`}>
                  {editingTx.mode === 'expense' && editCategory === 'Transportation'
                    ? 'Extra Note (Optional)'
                    : 'Note'}
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Optional note"
                  className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[13.5px] ${inputCls}`}
                />

                {editError && (
                  <p
                    className={`mt-2 text-[12px] font-medium ${
                      darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                    }`}
                  >
                    {editError}
                  </p>
                )}

                <div className="mt-3.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearPinGrant();
                      setEditingTx(null);
                      setEditError('');
                    }}
                    className={`flex-1 rounded-[10px] border px-3 py-2.5 text-[13px] font-semibold ${outlineBtnCls}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-[10px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-2.5 text-[13px] font-bold text-white"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Delete Transaction Confirmation Modal (opened only after PIN verification) */}
          {deletingTx && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Delete transaction"
              className="absolute inset-0 z-30 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close delete dialog"
                onClick={() => {
                  clearPinGrant();
                  setDeletingTx(null);
                  setDeleteError('');
                }}
                className="mt-backdrop-in absolute inset-0 bg-[#071612]/55 backdrop-blur-[2px]"
              />
              <div className={`mt-modal-in relative z-10 w-full max-w-[300px] rounded-[20px] border p-5 text-center shadow-xl ${surfaceCls}`}>
                <div
                  className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ${
                    darkMode ? 'bg-[#3a1f22] text-[#f87171]' : 'bg-[#fdf2f2] text-[#c53b42]'
                  }`}
                >
                  <Trash2 className="h-5 w-5" />
                </div>
                <h4 className={`mt-3 text-[16px] font-bold ${textCls}`}>Delete This Entry?</h4>
                <p className={`mt-1 text-[12.5px] ${mutedCls}`}>
                  This will remove the record and adjust your balance automatically.
                </p>
                <div className={`mt-3 rounded-[11px] border p-2.5 text-left text-[12.5px] ${subBoxCls}`}>
                  <div className="flex items-center justify-between font-bold">
                    <span className={textCls}>
                      {deletingTx.mode === 'add' ? 'Money Added' : deletingTx.category}
                    </span>
                    <span
                      className={
                        deletingTx.mode === 'add'
                          ? darkMode
                            ? 'text-emerald-400'
                            : 'text-emerald-600'
                          : darkMode
                            ? 'text-amber-300'
                            : 'text-[#d97706]'
                      }
                    >
                      {deletingTx.mode === 'add' ? '+' : '−'} {formatMoney(deletingTx.amount)}
                    </span>
                  </div>
                  <div className={`mt-0.5 text-[11px] ${mutedCls}`}>{deletingTx.date}</div>
                  {deletingTx.note && (
                    <div className={`mt-1 text-[11.5px] ${mutedCls}`}>{deletingTx.note}</div>
                  )}
                </div>
                {deleteError && (
                  <p
                    className={`mt-2 text-[12px] font-medium ${
                      darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'
                    }`}
                  >
                    {deleteError}
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearPinGrant();
                      setDeletingTx(null);
                      setDeleteError('');
                    }}
                    className={`flex-1 rounded-[10px] border px-3 py-2.5 text-[13px] font-semibold ${outlineBtnCls}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteTx}
                    className="flex-1 rounded-[10px] bg-[#c53b42] px-3 py-2.5 text-[13px] font-bold text-white hover:bg-[#ad3238]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Notes & Calculator Modals */}
          <NotesModal
            open={notesOpen}
            darkMode={darkMode}
            notes={notes}
            onClose={() => setNotesOpen(false)}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
          />
          <CalculatorModal
            open={calcOpen}
            darkMode={darkMode}
            onClose={() => setCalcOpen(false)}
          />

          {/* 4–6 Digit App PIN Lock Overlay */}
          {isLocked && pinActive && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Enter PIN"
              className="absolute inset-0 z-40 flex flex-col items-center justify-between overflow-y-auto bg-gradient-to-b from-[#0c251f] via-[#173f35] to-[#0f2c24] px-5 py-7 text-white"
            >
              {lockView === 'keypad' ? (
                <>
                  <div className="flex flex-col items-center pt-2 text-center">
                    <div className="relative">
                      <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-white/12 text-[22px] font-bold text-white ring-2 ring-white/25 shadow-[0_12px_30px_rgba(0,0,0,0.28)]">
                        {savedPhoto ? (
                          <img src={savedPhoto} alt="Profile" className="h-full w-full object-cover" />
                        ) : profileInitial ? (
                          profileInitial
                        ) : (
                          <Lock className="h-7 w-7 text-[#d8ece3]" />
                        )}
                      </div>
                      <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#198754] ring-2 ring-[#113129]">
                        <Lock className="h-3 w-3 text-white" />
                      </span>
                    </div>

                    {data.profile?.name?.trim() && (
                      <p className="mt-3 text-[12px] font-medium tracking-wide text-[#a9cfc0]">
                        {data.profile.name.trim()}
                      </p>
                    )}
                    <h3 className="mt-1 text-[21px] font-bold tracking-tight">Unlock App</h3>
                    <p className="mt-0.5 text-[12px] text-[#c7e1d5]">
                      Enter your 4–6 digit security PIN
                    </p>

                    <div
                      className={`mt-5 flex h-11 items-center justify-center gap-3 rounded-full border border-white/15 bg-white/10 px-6 ${
                        pinShake ? 'mt-pin-shake border-[#fbbf24]/70' : ''
                      }`}
                    >
                      {Array.from({ length: totalDots }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-3.5 w-3.5 rounded-full transition-colors duration-150 ${
                            i < pinEntry.length
                              ? 'mt-dot-pop bg-white shadow-[0_0_12px_rgba(255,255,255,0.7)]'
                              : 'border border-white/45 bg-white/10'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="mt-2.5 min-h-[18px]">
                      {pinUnlockError ? (
                        <p className="text-[12px] font-medium text-[#fde68a]">{pinUnlockError}</p>
                      ) : cooldownLeft > 0 ? (
                        <p className="text-[12px] text-[#c7e1d5] tabular-nums">
                          Try again in {cooldownLeft}s
                        </p>
                      ) : (
                        <span className="text-[11px] text-[#9ec7b8]">
                          Auto-unlocks on correct PIN
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="w-full max-w-[272px] pb-2">
                    <div className="grid grid-cols-3 gap-2.5">
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                        <button
                          key={digit}
                          type="button"
                          onClick={() => handleKeypadDigit(digit)}
                          className="flex h-[58px] items-center justify-center rounded-[16px] border border-white/14 bg-white/12 text-[22px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-100 hover:bg-white/20 active:scale-95 active:bg-white/28 tabular-nums"
                        >
                          {digit}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          verifySeqRef.current += 1;
                          if (clearPinTimerRef.current !== null) {
                            window.clearTimeout(clearPinTimerRef.current);
                            clearPinTimerRef.current = null;
                          }
                          setPinEntry('');
                          setPinUnlockError('');
                        }}
                        className="flex h-[58px] items-center justify-center rounded-[16px] border border-white/8 bg-white/6 text-[12px] font-semibold text-[#c7e1d5] transition-all duration-100 hover:bg-white/14 active:scale-95"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKeypadDigit('0')}
                        className="flex h-[58px] items-center justify-center rounded-[16px] border border-white/14 bg-white/12 text-[22px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-100 hover:bg-white/20 active:scale-95 active:bg-white/28 tabular-nums"
                      >
                        0
                      </button>
                      <button
                        type="button"
                        aria-label="Delete digit"
                        onClick={() => {
                          verifySeqRef.current += 1;
                          if (clearPinTimerRef.current !== null) {
                            window.clearTimeout(clearPinTimerRef.current);
                            clearPinTimerRef.current = null;
                          }
                          setPinEntry((prev) => prev.slice(0, -1));
                        }}
                        className="flex h-[58px] items-center justify-center rounded-[16px] border border-white/8 bg-white/6 text-[#e4f2ec] transition-all duration-100 hover:bg-white/14 active:scale-95"
                      >
                        <Delete className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="mt-4 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setResetError('');
                          setForgotAnswerInput('');
                          setForgotQaError('');
                          setPinUnlockError('');
                          setLockView('forgot');
                        }}
                        className="text-[12px] font-semibold text-[#c7e1d5] underline underline-offset-4 transition-colors hover:text-white"
                      >
                        Forgot PIN?
                      </button>
                    </div>
                  </div>
                </>
              ) : lockView === 'forgot' ? (
                <div className="my-auto w-full max-w-[306px]">
                  <div className="rounded-[22px] border border-white/15 bg-white/10 p-5 text-center backdrop-blur-md shadow-[0_18px_40px_rgba(0,0,0,0.25)]">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
                      <KeyRound className="h-6 w-6 text-[#d8ece3]" />
                    </div>
                    <h3 className="mt-3 text-[18px] font-bold">Reset Forgotten PIN</h3>

                    {qaActive && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleForgotVerifyQa();
                        }}
                        className="mt-3 rounded-[14px] border border-white/15 bg-black/15 p-3 text-left"
                      >
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                          Security Question
                        </div>
                        <p className="mt-1 text-[13px] font-semibold leading-snug text-white">
                          {data.pinLock?.pinQuestion}
                        </p>
                        <input
                          type="text"
                          value={forgotAnswerInput}
                          onChange={(e) => setForgotAnswerInput(e.target.value)}
                          placeholder="Type your answer"
                          className="mt-2.5 w-full rounded-[10px] border border-white/20 bg-white/12 px-3 py-2 text-[14px] text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                        />
                        {forgotQaError && (
                          <p className="mt-1.5 text-[12px] font-medium text-[#fde68a]">
                            {forgotQaError}
                          </p>
                        )}
                        <button
                          type="submit"
                          disabled={forgotQaBusy}
                          className="mt-2.5 h-10 w-full rounded-[10px] bg-gradient-to-r from-[#10b981] to-[#0284c7] text-[13px] font-bold text-white transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                        >
                          {forgotQaBusy ? 'Checking...' : 'Verify Answer'}
                        </button>
                      </form>
                    )}

                    <div className={qaActive ? 'mt-3 border-t border-white/15 pt-3' : 'mt-2'}>
                      {user ? (
                        <>
                          <p className="text-[12px] leading-relaxed text-[#c7e1d5]">
                            {qaActive
                              ? 'Or verify with your Google account:'
                              : 'Verify your Google account to create a new PIN or remove the lock on all synced phones.'}
                          </p>
                          <div className="mt-2 truncate rounded-[10px] border border-white/12 bg-black/15 px-3 py-1.5 text-[12px] font-medium text-white">
                            {user.email}
                          </div>
                          {resetError && (
                            <p className="mt-2 text-[12px] font-medium text-[#fde68a]">
                              {resetError}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleForgotVerifyGoogle()}
                            disabled={resetBusy}
                            className="mt-2.5 h-10 w-full rounded-[11px] bg-white text-[13px] font-bold text-[#14372e] transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                          >
                            {resetBusy ? 'Verifying...' : 'Verify with Google'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSignOut()}
                            disabled={resetBusy}
                            className="mt-2 h-9 w-full rounded-[11px] border border-white/15 bg-white/8 text-[12px] font-semibold text-[#e2efe9] hover:bg-white/15 disabled:opacity-60"
                          >
                            Sign out instead
                          </button>
                        </>
                      ) : (
                        <>
                          <p className="text-[12px] leading-relaxed text-[#c7e1d5]">
                            {qaActive
                              ? 'Or clear the local PIN on this device (records stay safe):'
                              : 'No cloud account is linked. Resetting will clear the local PIN on this device while keeping your saved money records intact.'}
                          </p>
                          {resetError && (
                            <p className="mt-2 text-[12px] font-medium text-[#fde68a]">
                              {resetError}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleClearPinAfterReset()}
                            disabled={resetBusy}
                            className="mt-2.5 h-10 w-full rounded-[11px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] text-[13px] font-bold text-white transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                          >
                            {resetBusy ? 'Resetting...' : 'Reset Local PIN & Unlock'}
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setResetError('');
                        setForgotQaError('');
                        setLockView('keypad');
                      }}
                      className="mt-3 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#c7e1d5] hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to PIN</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="my-auto w-full max-w-[300px]">
                  <div className="rounded-[22px] border border-white/15 bg-white/10 p-5 text-center backdrop-blur-md shadow-[0_18px_40px_rgba(0,0,0,0.25)]">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-cyan-600 ring-2 ring-white/25">
                      <ShieldCheck className="h-6 w-6 text-white" />
                    </div>
                    <h3 className="mt-3 text-[18px] font-bold">Verified</h3>
                    <p className="mt-1 text-[12px] text-[#c7e1d5]">
                      Set a new 4–6 digit PIN or remove the lock.
                    </p>

                    <div className="mt-4 space-y-2.5 text-left">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetNewPin}
                        onChange={(e) => setResetNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="New 4–6 digit PIN"
                        className="w-full rounded-[11px] border border-white/20 bg-white/12 px-3.5 py-2.5 text-[15px] tracking-widest text-white placeholder:text-white/55 tabular-nums focus:border-white focus:outline-none"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetConfirmPin}
                        onChange={(e) =>
                          setResetConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="Confirm new PIN"
                        className="w-full rounded-[11px] border border-white/20 bg-white/12 px-3.5 py-2.5 text-[15px] tracking-widest text-white placeholder:text-white/55 tabular-nums focus:border-white focus:outline-none"
                      />
                    </div>

                    {resetError && (
                      <p className="mt-2.5 text-[12px] font-medium text-[#fde68a]">{resetError}</p>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSaveResetPin()}
                      disabled={resetBusy}
                      className="mt-4 h-11 w-full rounded-[12px] bg-white text-[13px] font-bold text-[#14372e] transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                    >
                      {resetBusy ? 'Saving...' : 'Save New PIN & Unlock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleClearPinAfterReset()}
                      disabled={resetBusy}
                      className="mt-2 h-10 w-full rounded-[12px] border border-white/20 bg-white/8 text-[12px] font-semibold text-amber-200 hover:bg-white/15 disabled:opacity-60"
                    >
                      Remove PIN &amp; Unlock
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Startup Launch Animation */}
          {splashStage !== 'done' && (
            <div
              aria-hidden={splashStage === 'leaving'}
              className={`pointer-events-none absolute inset-0 z-[70] flex flex-col items-center justify-center bg-gradient-to-br from-[#0f2922] via-[#0d7363] to-[#0284c7] text-white transition-all duration-400 ease-out ${
                splashStage === 'leaving' ? 'scale-105 opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <span className="mt-splash-ring absolute h-20 w-20 rounded-[26px] border-2 border-emerald-200/70" />
                <div className="mt-splash-logo relative flex h-20 w-20 items-center justify-center rounded-[26px] bg-white/18 shadow-[0_18px_40px_rgba(0,0,0,0.28)] ring-1 ring-white/35 backdrop-blur-md">
                  <span className="text-[40px] font-bold leading-none text-white">৳</span>
                </div>
              </div>
              <div className="mt-splash-text mt-5 text-center">
                <div className="text-[23px] font-bold tracking-tight text-white">Money Tracker</div>
                <div className="mt-1 text-[11px] font-medium tracking-[0.16em] text-emerald-100/85 uppercase">
                  Smart Personal Finance
                </div>
              </div>
              <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-white/20">
                <div className="mt-splash-bar h-full w-full rounded-full bg-gradient-to-r from-emerald-200 via-white to-sky-200" />
              </div>
            </div>
          )}
          {confirmResetDriveOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Reset Google Drive backup"
              className="absolute inset-0 z-40 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Cancel reset"
                onClick={() => {
                  if (!resetDriveBusy) {
                    clearPinGrant();
                    setConfirmResetDriveOpen(false);
                  }
                }}
                className="mt-backdrop-in absolute inset-0 bg-[#071612]/60 backdrop-blur-[3px]"
              />
              <div className={`mt-modal-in relative z-10 w-full max-w-[290px] rounded-[20px] border p-5 text-center shadow-2xl ${surfaceCls}`}>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/15 text-rose-500">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h4 className={`mt-3 text-[16px] font-bold ${textCls}`}>Reset Drive Backup?</h4>
                <p className={`mt-1.5 text-[12px] leading-relaxed ${mutedCls}`}>
                  This deletes the saved backup file in your private Google Drive app folder and immediately uploads a fresh copy from this device.
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={resetDriveBusy}
                    onClick={() => {
                      clearPinGrant();
                      setConfirmResetDriveOpen(false);
                    }}
                    className={`flex-1 rounded-[10px] border py-2 text-[12px] font-semibold disabled:opacity-50 ${outlineBtnCls}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={resetDriveBusy}
                    onClick={() => void handleResetDriveBackup()}
                    className="flex-1 rounded-[10px] bg-[#c53b42] py-2 text-[12px] font-bold text-white transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {resetDriveBusy ? 'Resetting...' : 'Reset Backup'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={`flex justify-center pb-2 pt-1 ${darkMode ? 'bg-[#0b1310]' : 'bg-white'}`}>
          <div
            className={`h-1 w-28 rounded-full ${darkMode ? 'bg-white/25' : 'bg-[#1d2b25]/25'}`}
            aria-hidden="true"
          />
        </div>
      </div>
      <AdminPanelModal
        open={adminOpen}
        darkMode={darkMode}
        onClose={() => setAdminOpen(false)}
        onNotice={(msg) => setNotice(msg)}
      />
    </div>
  );
}
