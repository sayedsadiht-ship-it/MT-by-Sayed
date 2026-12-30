import React, { useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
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
  RefreshCw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { ADMIN_EMAIL, AdminPanelModal } from './AdminPanelModal';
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

interface PendingOp {
  id: string;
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

function getDeviceLabel(): string {
  try {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'Android Browser';
    if (/iPhone|iPad/i.test(ua)) return 'Mobile Web';
    return 'Web Browser';
  } catch {
    return 'Web Browser';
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
        Number.isFinite(Number(op.amount)) &&
        Number(op.amount) > 0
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
      return {
        syncVersion: Math.max(0, Math.floor(Number(parsed?.syncVersion) || 0)),
        firstWinsMode: parsed?.firstWinsMode !== false,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { syncVersion: 0, firstWinsMode: true };
}

function saveSyncMeta(meta: SyncMeta) {
  try {
    localStorage.setItem(
      SYNC_META_KEY,
      JSON.stringify({
        syncVersion: Math.max(0, Math.floor(Number(meta.syncVersion) || 0)),
        firstWinsMode: Boolean(meta.firstWinsMode),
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
  const knownIds = new Set(base.history.map((h) => h.id).filter(Boolean));
  let balance = base.balance;
  let income = base.income;
  let spent = base.spent;
  const overlaidItems: TransactionItem[] = [];

  for (const op of ops) {
    if (knownIds.has(op.id)) continue;
    if (op.mode === 'add') {
      balance = round2(balance + op.amount);
      income = round2(income + op.amount);
    } else {
      balance = Math.max(0, round2(balance - op.amount));
      spent = round2(spent + op.amount);
    }
    overlaidItems.push({
      id: op.id,
      mode: op.mode,
      amount: op.amount,
      category: op.mode === 'expense' ? op.category : undefined,
      note: op.note,
      date: op.dateLabel,
      createdAtMs: op.clientCreatedAtMs,
    });
  }

  if (!overlaidItems.length) return base;
  const mergedHistory = [...overlaidItems.reverse(), ...base.history];
  mergedHistory.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return {
    balance: clampBalance(balance),
    income: clampBalance(income),
    spent: clampBalance(spent),
    history: mergedHistory,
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
        lockBalance: Boolean(parsed?.lockBalance),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { lockApp: true, lockBalance: false };
}

function savePinScope(scope: PinScope) {
  try {
    localStorage.setItem(PIN_SCOPE_KEY, JSON.stringify(scope));
  } catch {
    // Ignore storage quota errors
  }
}
const CATEGORIES = [
  'Fuel',
  'House Rent',
  'Electricity Bill',
  'Groceries',
  'Mini Spends',
];

const CATEGORY_ACCENT: Record<string, { dot: string; chipLight: string; chipDark: string }> = {
  Fuel: {
    dot: 'bg-amber-500',
    chipLight: 'bg-amber-50 text-amber-700 border-amber-200',
    chipDark: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
  },
  'House Rent': {
    dot: 'bg-indigo-500',
    chipLight: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    chipDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25',
  },
  'Electricity Bill': {
    dot: 'bg-sky-500',
    chipLight: 'bg-sky-50 text-sky-700 border-sky-200',
    chipDark: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
  },
  Groceries: {
    dot: 'bg-emerald-500',
    chipLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    chipDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  },
  'Mini Spends': {
    dot: 'bg-violet-500',
    chipLight: 'bg-violet-50 text-violet-700 border-violet-200',
    chipDark: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
  },
};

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
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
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
type SyncState = 'offline' | 'syncing' | 'synced' | 'error';
type PinMode = 'idle' | 'set' | 'change' | 'disable';

export function MoneyTrackerPreview() {
  const initialStored = useRef<TrackerData>(readStoredData());

  const [data, setData] = useState<TrackerData>(initialStored.current);
  const [page, setPage] = useState<PageTab>('home');
  const [filter, setFilter] = useState<FilterTab>('All');
  const [addOpen, setAddOpen] = useState(false);

  const [addAmount, setAddAmount] = useState('');
  const [addDate, setAddDate] = useState(() => getDhakaNowParts().date);
  const [addTime, setAddTime] = useState(() => getDhakaNowParts().time);
  const [addNote, setAddNote] = useState('');
  const [addError, setAddError] = useState('');

  const [expenseAmount, setExpenseAmount] = useState('');
  const [category, setCategory] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getDhakaNowParts().date);
  const [expenseTime, setExpenseTime] = useState(() => getDhakaNowParts().time);
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseError, setExpenseError] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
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
  const [authBusy, setAuthBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [needsCloudInit, setNeedsCloudInit] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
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
  const [sessionBlocked, setSessionBlocked] = useState<{ active: boolean; deviceLabel: string }>({
    active: false,
    deviceLabel: '',
  });
  const [sessionBusy, setSessionBusy] = useState(false);
  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const deviceLabelRef = useRef<string>(getDeviceLabel());
  const pendingOpsRef = useRef<PendingOp[]>(pendingOps);
  pendingOpsRef.current = pendingOps;
  const firstWinsRef = useRef<boolean>(firstWinsMode);
  firstWinsRef.current = firstWinsMode;
  const syncVersionRef = useRef<number>(readSyncMeta().syncVersion);
  const flushInFlightRef = useRef(false);
  const cloudBaseRef = useRef<{
    balance: number;
    income: number;
    spent: number;
    history: TransactionItem[];
  }>({
    balance: initialStored.current.balance,
    income: initialStored.current.income,
    spent: initialStored.current.spent,
    history: initialStored.current.history,
  });
  const userRef = useRef<FirebaseUser | null>(user);
  userRef.current = user;
  const onlineRef = useRef<boolean>(online);
  onlineRef.current = online;
  const sessionBlockedRef = useRef<boolean>(sessionBlocked.active);
  sessionBlockedRef.current = sessionBlocked.active;
  const cloudInitInFlightRef = useRef(false);
  const dataRef = useRef<TrackerData>(data);
  dataRef.current = data;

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
    const leaveTimer = window.setTimeout(() => setSplashStage('leaving'), 1050);
    const doneTimer = window.setTimeout(() => setSplashStage('done'), 1450);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);
  const unlockedUidRef = useRef<string | null>(null);
  const [pinEntry, setPinEntry] = useState('');
  const [pinUnlockError, setPinUnlockError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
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
  const pinPurposeRef = useRef<'app' | 'balance'>('app');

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

  // Track Wi-Fi / Mobile Data online/offline status & auto-flush queued entries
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
      if (userRef.current && pendingOpsRef.current.length > 0 && !sessionBlockedRef.current) {
        void flushPendingQueue();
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
      if (nowOnline && userRef.current && pendingOpsRef.current.length > 0 && !sessionBlockedRef.current) {
        void flushPendingQueue();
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

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setAccountError('');
      if (!currentUser) {
        setSyncState('offline');
        setCloudReady(false);
        setNeedsCloudInit(false);
        setSessionBlocked({ active: false, deviceLabel: '' });
        cloudInitInFlightRef.current = false;
        unlockedUidRef.current = null;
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
      if (localPhoto) saveLocalPhoto(localPhoto);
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

  async function flushPendingQueue(manualTrigger = false) {
    const currentUser = userRef.current;
    if (!currentUser || !currentUser.emailVerified) return;
    if (!onlineRef.current) {
      if (manualTrigger) setNotice('You are offline — saved entries will auto-sync when online.');
      return;
    }
    if (sessionBlockedRef.current) return;
    if (flushInFlightRef.current) return;
    if (!pendingOpsRef.current.length) {
      if (manualTrigger) setNotice('Everything is already synced.');
      return;
    }

    flushInFlightRef.current = true;
    setSyncState('syncing');
    const myDeviceId = deviceIdRef.current;
    let remaining = [...pendingOpsRef.current];
    let syncedCount = 0;
    let conflictDropped = 0;
    let insufficientDropped = 0;

    try {
      while (remaining.length > 0) {
        if (!onlineRef.current || sessionBlockedRef.current) break;
        const op = remaining[0];
        const userDocRef = doc(db, 'users', currentUser.uid);
        const txDocRef = doc(db, 'users', currentUser.uid, 'transactions', op.id);

        const result = await runTransaction(db, async (tx) => {
          const [userSnap, existingTxSnap] = await Promise.all([
            tx.get(userDocRef),
            tx.get(txDocRef),
          ]);
          if (!userSnap.exists()) {
            return { status: 'missing_user' as const };
          }
          const d = userSnap.data();
          const activeDev = typeof d.activeDeviceId === 'string' ? d.activeDeviceId : '';
          if (activeDev && activeDev !== myDeviceId) {
            return {
              status: 'session_blocked' as const,
              deviceLabel: typeof d.activeDeviceLabel === 'string' ? d.activeDeviceLabel : '',
            };
          }

          const cloudVersion = Math.max(0, Math.floor(Number(d.syncVersion) || 0));
          const cloudLastDev = typeof d.lastTxDeviceId === 'string' ? d.lastTxDeviceId : '';

          // Exact-once idempotency: op already exists in Firestore
          if (existingTxSnap.exists()) {
            return { status: 'already_exists' as const, cloudVersion };
          }

          // First-Entry-Wins conflict detection:
          // If another device committed after this op's baseVersion, drop stale offline op.
          if (
            firstWinsRef.current &&
            cloudVersion !== op.baseVersion &&
            cloudLastDev !== myDeviceId
          ) {
            return { status: 'conflict' as const, cloudVersion };
          }

          const curBalance = clampBalance(Number(d.balance || 0));
          const curIncome = clampBalance(Number(d.income || 0));
          const curSpent = clampBalance(Number(d.spent || 0));
          let nextBalance = curBalance;
          let nextIncome = curIncome;
          let nextSpent = curSpent;

          if (op.mode === 'add') {
            nextBalance = clampBalance(round2(curBalance + op.amount));
            nextIncome = clampBalance(round2(curIncome + op.amount));
          } else {
            if (op.amount > curBalance) {
              return { status: 'insufficient' as const, cloudVersion };
            }
            nextBalance = clampBalance(round2(curBalance - op.amount));
            nextSpent = clampBalance(round2(curSpent + op.amount));
          }

          const nextVersion = cloudVersion + 1;
          tx.update(userDocRef, {
            balance: nextBalance,
            income: nextIncome,
            spent: nextSpent,
            syncVersion: nextVersion,
            lastTxDeviceId: myDeviceId,
            lastTxClientMs: Math.floor(op.clientCreatedAtMs),
            updatedAt: serverTimestamp(),
          });
          tx.set(txDocRef, {
            ownerId: currentUser.uid,
            mode: op.mode,
            amount: round2(Math.min(op.amount, 1_000_000_000)),
            category: op.mode === 'expense' ? op.category.slice(0, 60) : '',
            note: op.note.slice(0, 500),
            dateLabel: op.dateLabel.slice(0, 60),
            createdAt: serverTimestamp(),
          });

          return {
            status: 'committed' as const,
            nextVersion,
            nextBalance,
            nextIncome,
            nextSpent,
          };
        });

        if (result.status === 'missing_user') {
          break;
        }
        if (result.status === 'session_blocked') {
          setSessionBlocked({
            active: true,
            deviceLabel: result.deviceLabel || 'another device',
          });
          break;
        }
        if (result.status === 'already_exists') {
          updateSyncVersion(result.cloudVersion);
          remaining = remaining.slice(1);
          updatePendingQueue(remaining);
          continue;
        }
        if (result.status === 'conflict') {
          updateSyncVersion(result.cloudVersion);
          // Drop all remaining stale ops anchored to this older baseVersion from the conflict
          const staleBase = op.baseVersion;
          const kept = remaining.filter((item) => item.baseVersion !== staleBase);
          conflictDropped += remaining.length - kept.length;
          remaining = kept;
          updatePendingQueue(remaining);
          continue;
        }
        if (result.status === 'insufficient') {
          updateSyncVersion(result.cloudVersion);
          insufficientDropped += 1;
          remaining = remaining.slice(1);
          updatePendingQueue(remaining);
          continue;
        }

        // Committed successfully — advance queued siblings with the same old baseVersion
        // so consecutive offline entries from THIS phone don't conflict with each other.
        const oldBase = op.baseVersion;
        updateSyncVersion(result.nextVersion);
        syncedCount += 1;
        remaining = remaining.slice(1).map((item) =>
          item.baseVersion === oldBase ? { ...item, baseVersion: result.nextVersion } : item
        );
        updatePendingQueue(remaining);
      }

      if (conflictDropped > 0) {
        setNotice('Another phone saved first — kept the first entry.');
      } else if (insufficientDropped > 0) {
        setNotice('Skipped an offline expense that exceeded synced balance.');
      } else if (syncedCount > 0 && manualTrigger) {
        setNotice(`Synced ${syncedCount} offline ${syncedCount === 1 ? 'entry' : 'entries'}.`);
      }

      setSyncState(onlineRef.current ? 'synced' : 'offline');
    } catch {
      setSyncState(onlineRef.current ? 'error' : 'offline');
      if (manualTrigger) {
        setNotice('Could not sync yet — will retry automatically.');
      }
    } finally {
      flushInFlightRef.current = false;
    }
  }

  // Subscribe to Firestore user account + transactions when signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    setSyncState(onlineRef.current ? 'syncing' : 'offline');
    const userDocPath = `users/${uid}`;
    const userDocRef = doc(db, 'users', uid);

    const unsubUser = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          setNeedsCloudInit(true);
          setCloudReady(false);
          setSyncState(onlineRef.current ? 'syncing' : 'offline');
          return;
        }
        setNeedsCloudInit(false);
        const docData = snap.data();
        const remoteVersion = Math.max(0, Math.floor(Number(docData.syncVersion) || 0));
        const activeDev = typeof docData.activeDeviceId === 'string' ? docData.activeDeviceId : '';
        const activeLabel =
          typeof docData.activeDeviceLabel === 'string' ? docData.activeDeviceLabel : '';
        const myDev = deviceIdRef.current;

        updateSyncVersion(remoteVersion);

        // Single-device session lock (only enforced while online)
        if (onlineRef.current && activeDev && activeDev !== myDev) {
          setSessionBlocked({ active: true, deviceLabel: activeLabel || 'another device' });
        } else {
          setSessionBlocked({ active: false, deviceLabel: '' });
          // Auto-claim empty slot when verified
          if (
            onlineRef.current &&
            !activeDev &&
            userRef.current &&
            userRef.current.emailVerified
          ) {
            void updateDoc(userDocRef, {
              activeDeviceId: myDev,
              activeDeviceLabel: deviceLabelRef.current,
              activeSessionAt: Date.now(),
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
        }

        const remotePin = normalizePinConfig({
          pinEnabled: docData.pinEnabled,
          pinHash: docData.pinHash,
          pinSalt: docData.pinSalt,
          pinLength: docData.pinLength,
          pinQuestion: docData.pinQuestion,
          pinAnswerHash: docData.pinAnswerHash,
          pinAnswerSalt: docData.pinAnswerSalt,
        });
        const localPhoto = dataRef.current.profile?.photo || readLocalPhoto();

        cloudBaseRef.current = {
          ...cloudBaseRef.current,
          balance: round2(Number(docData.balance || 0)),
          income: round2(Number(docData.income || 0)),
          spent: round2(Number(docData.spent || 0)),
        };
        const overlaid = applyPendingOverlay(cloudBaseRef.current, pendingOpsRef.current);

        setData((prev) => {
          const next: TrackerData = {
            ...prev,
            balance: overlaid.balance,
            income: overlaid.income,
            spent: overlaid.spent,
            history: overlaid.history,
            profile: {
              name: String(docData.name || '').trim().slice(0, 80),
              contact: String(docData.contact || '').trim().slice(0, 120),
              photo: localPhoto,
            },
            pinLock: remotePin,
          };
          writeLocalCache(next);
          return next;
        });

        // Lock once per signed-in session if remote PIN & App Lock mode are active
        if (
          isPinConfigActive(remotePin) &&
          pinScopeRef.current.lockApp &&
          unlockedUidRef.current !== uid
        ) {
          pinPurposeRef.current = 'app';
          setIsLocked(true);
        }

        setCloudReady(true);
        setSyncState(onlineRef.current ? 'synced' : 'offline');

        if (
          onlineRef.current &&
          (!activeDev || activeDev === myDev) &&
          pendingOpsRef.current.length > 0
        ) {
          void flushPendingQueue();
        }
      },
      (error) => {
        setSyncState(onlineRef.current ? 'error' : 'offline');
        if (onlineRef.current) {
          setAccountError('Could not sync account data.');
          handleFirestoreError(error, OperationType.GET, userDocPath);
        }
      }
    );

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(200)
    );

    const unsubTx = onSnapshot(
      txQuery,
      (snapshot) => {
        const items: TransactionItem[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const ts = d.createdAt as Timestamp | null | undefined;
          const createdAtMs =
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
          return {
            id: docSnap.id,
            mode: d.mode === 'add' ? 'add' : 'expense',
            amount: round2(Number(d.amount || 0)),
            category: typeof d.category === 'string' && d.category ? d.category : undefined,
            note: typeof d.note === 'string' ? d.note : '',
            date: typeof d.dateLabel === 'string' ? d.dateLabel : '',
            createdAtMs,
          };
        });

        // Sort client-side descending by creation time (avoids composite index)
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

        cloudBaseRef.current = {
          ...cloudBaseRef.current,
          history: items,
        };
        const overlaid = applyPendingOverlay(cloudBaseRef.current, pendingOpsRef.current);

        setData((prev) => {
          const next: TrackerData = {
            ...prev,
            balance: overlaid.balance,
            income: overlaid.income,
            spent: overlaid.spent,
            history: overlaid.history,
          };
          writeLocalCache(next);
          return next;
        });
      },
      (error) => {
        if (onlineRef.current) {
          setSyncState('error');
          handleFirestoreError(error, OperationType.LIST, txPath);
        }
      }
    );

    return () => {
      unsubUser();
      unsubTx();
    };
  }, [authReady, uid]);

  // First-time cloud account creation (runs outside onSnapshot!)
  useEffect(() => {
    if (!authReady || !user || !needsCloudInit || cloudInitInFlightRef.current) return;

    if (!user.emailVerified) {
      setSyncState('error');
      setAccountError('Please verify your email address before syncing to the cloud.');
      return;
    }

    cloudInitInFlightRef.current = true;
    const initUid = user.uid;
    const currentLocal = dataRef.current;

    (async () => {
      try {
        const batch = writeBatch(db);
        const userDocRef = doc(db, 'users', initUid);
        const safePin = normalizePinConfig(currentLocal.pinLock);

        const validLocalHistory = currentLocal.history
          .slice(0, 150)
          .filter((item) => {
            const amt = round2(Number(item.amount));
            if (!Number.isFinite(amt) || amt < 0.01 || amt > 1_000_000_000) return false;
            if (item.mode === 'expense' && (!item.category || !String(item.category).trim())) {
              return false;
            }
            return Boolean(item.date && String(item.date).trim());
          });

        const safeName = (
          currentLocal.profile?.name ||
          user.displayName ||
          ''
        )
          .trim()
          .slice(0, 80);
        const safeContact = (
          currentLocal.profile?.contact ||
          user.email ||
          ''
        )
          .trim()
          .slice(0, 120);

        batch.set(userDocRef, {
          ownerId: initUid,
          name: safeName,
          contact: safeContact,
          balance: clampBalance(currentLocal.balance),
          income: clampBalance(currentLocal.income),
          spent: clampBalance(currentLocal.spent),
          pinEnabled: safePin.pinEnabled,
          pinHash: safePin.pinHash,
          pinSalt: safePin.pinSalt,
          pinLength: safePin.pinEnabled ? safePin.pinLength || 0 : 0,
          pinQuestion: safePin.pinQuestion || '',
          pinAnswerHash: safePin.pinAnswerHash || '',
          pinAnswerSalt: safePin.pinAnswerSalt || '',
          activeDeviceId: deviceIdRef.current,
          activeDeviceLabel: deviceLabelRef.current,
          activeSessionAt: Date.now(),
          syncVersion: 0,
          lastTxDeviceId: '',
          lastTxClientMs: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Upload oldest first so client-side order stays clean
        for (const tx of [...validLocalHistory].reverse()) {
          const txRef = doc(collection(db, 'users', initUid, 'transactions'));
          const mode: 'add' | 'expense' = tx.mode === 'add' ? 'add' : 'expense';
          batch.set(txRef, {
            ownerId: initUid,
            mode,
            amount: round2(Math.min(Number(tx.amount), 1_000_000_000)),
            category:
              mode === 'expense'
                ? String(tx.category || 'Other').trim().slice(0, 60)
                : '',
            note: String(tx.note || '').trim().slice(0, 500),
            dateLabel: String(tx.date || getDhakaTimestamp()).trim().slice(0, 60),
            createdAt: serverTimestamp(),
          });
        }

        await batch.commit();
        updateSyncVersion(0);
        updatePendingQueue([]);
        setNeedsCloudInit(false);
        setCloudReady(true);
        setSyncState('synced');
        setNotice('Cloud account synced.');
      } catch (error) {
        setSyncState('error');
        setAccountError('Could not initialize cloud account.');
        handleFirestoreError(error, OperationType.WRITE, `users/${initUid}`);
      } finally {
        cloudInitInFlightRef.current = false;
      }
    })();
  }, [authReady, user, needsCloudInit]);

  async function handleClaimSession() {
    if (!user || !user.emailVerified) return;
    setSessionBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        activeDeviceId: deviceIdRef.current,
        activeDeviceLabel: deviceLabelRef.current,
        activeSessionAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      setSessionBlocked({ active: false, deviceLabel: '' });
      setNotice('Switched session to this device.');
      if (pendingOpsRef.current.length > 0) {
        void flushPendingQueue();
      }
    } catch (error) {
      setNotice('Could not switch session. Check your connection.');
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSessionBusy(false);
    }
  }

  function handleRetrySession() {
    if (!onlineRef.current) {
      setSessionBlocked({ active: false, deviceLabel: '' });
      setNotice('Offline mode active.');
      return;
    }
    setNotice('Checking active device...');
    // onSnapshot will immediately reflect if the other device signed out
    void flushPendingQueue();
  }

  async function handleGoogleSignIn() {
    setAccountError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setNotice('Signed in. Syncing...');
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

  async function handleSignOut() {
    setAuthBusy(true);
    setAccountError('');
    try {
      if (user && onlineRef.current && user.emailVerified && !sessionBlockedRef.current) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            activeDeviceId: '',
            activeDeviceLabel: '',
            activeSessionAt: 0,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Allow sign-out even if releasing session fails
        }
      }
      await signOut(auth);
      setIsLocked(false);
      setSessionBlocked({ active: false, deviceLabel: '' });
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
    const n = Number(addAmount);
    if (!Number.isFinite(n) || n <= 0) {
      setAddError('Enter a valid amount.');
      return;
    }
    const amount = round2(n);
    if (amount > 1_000_000_000) {
      setAddError('Amount exceeds maximum limit.');
      return;
    }
    const note = addNote.trim().slice(0, 500);
    const dateLabel = getDhakaTimestamp(addDate, addTime).slice(0, 60);
    const nextBalance = clampBalance(round2(data.balance + amount));
    const nextIncome = clampBalance(round2(data.income + amount));
    const txId = makeTxId();
    const nowMs = Date.now();

    const next: TrackerData = {
      ...data,
      balance: nextBalance,
      income: nextIncome,
      spent: data.spent,
      history: [
        {
          id: txId,
          mode: 'add',
          amount,
          note,
          date: dateLabel,
          createdAtMs: nowMs,
        },
        ...data.history,
      ],
    };
    persistLocal(next);

    if (user) {
      const op: PendingOp = {
        id: txId,
        mode: 'add',
        amount,
        category: '',
        note,
        dateLabel,
        clientCreatedAtMs: nowMs,
        baseVersion: syncVersionRef.current,
        deviceId: deviceIdRef.current,
      };
      updatePendingQueue([...pendingOpsRef.current, op]);
      if (onlineRef.current && user.emailVerified && !sessionBlockedRef.current && cloudReady) {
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
    setFilter('Added');
    setNotice(
      user
        ? onlineRef.current
          ? 'Money added & syncing...'
          : 'Saved offline — will auto-sync when online.'
        : 'Money added.'
    );
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(expenseAmount);
    if (!Number.isFinite(n) || n <= 0) {
      setExpenseError('Enter a valid amount.');
      return;
    }
    if (!category) {
      setExpenseError('Please select an expense category.');
      return;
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
    const safeCategory = category.trim().slice(0, 60);
    const note = expenseNote.trim().slice(0, 500);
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
      if (onlineRef.current && user.emailVerified && !sessionBlockedRef.current && cloudReady) {
        setSavingTx(true);
        void flushPendingQueue().finally(() => setSavingTx(false));
      }
    }

    const nowParts = getDhakaNowParts();
    setExpenseAmount('');
    setCategory('');
    setExpenseDate(nowParts.date);
    setExpenseTime(nowParts.time);
    setExpenseNote('');
    setExpenseError('');
    setFilter('Expense');
    setNotice(
      user
        ? onlineRef.current
          ? 'Expense saved & syncing...'
          : 'Saved offline — will auto-sync when online.'
        : 'Expense saved.'
    );
  }

  function openProfileModal() {
    setMenuOpen(false);
    setProfileName(data.profile?.name || '');
    setProfileContact(data.profile?.contact || '');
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
    const safeContact = profileContact.trim().slice(0, 120);

    // Keep photo strictly on this device (never uploaded to Firestore)
    saveLocalPhoto(profilePhoto);

    if (user && cloudReady && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          name: safeName,
          contact: safeContact,
          updatedAt: serverTimestamp(),
        });
        setData((prev) => {
          const next: TrackerData = {
            ...prev,
            profile: { name: safeName, contact: safeContact, photo: profilePhoto },
          };
          writeLocalCache(next);
          return next;
        });
        setProfileOpen(false);
        setNotice('Profile saved & synced.');
      } catch (error) {
        setAccountError('Could not save profile to cloud.');
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
      return;
    }

    const next: TrackerData = {
      ...data,
      profile: {
        name: safeName,
        contact: safeContact,
        photo: profilePhoto,
      },
    };
    setProfileOpen(false);
    persistLocal(next, 'Profile saved.');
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

    if (user && cloudReady && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          pinEnabled: mergedPin.pinEnabled,
          pinHash: mergedPin.pinHash,
          pinSalt: mergedPin.pinSalt,
          pinLength: mergedPin.pinLength || 0,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        setPinFormError('Could not update PIN in cloud.');
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        return;
      }
    }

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
      if (user && cloudReady && user.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            pinQuestion: question,
            pinAnswerHash: digest,
            pinAnswerSalt: salt,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          setQaError('Could not save Q&A to cloud.');
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
          return;
        }
      }
      const existing = normalizePinConfig(dataRef.current.pinLock);
      const nextData: TrackerData = {
        ...dataRef.current,
        pinLock: {
          ...existing,
          pinQuestion: question,
          pinAnswerHash: digest,
          pinAnswerSalt: salt,
        },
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
    setAddDate(nowParts.date);
    setAddTime(nowParts.time);
    setAddOpen(true);
    setAddError('');
  }

  function handleBalanceEditClick() {
    if (isPinConfigActive(dataRef.current.pinLock) && pinScopeRef.current.lockBalance) {
      verifySeqRef.current += 1;
      if (clearPinTimerRef.current !== null) {
        window.clearTimeout(clearPinTimerRef.current);
        clearPinTimerRef.current = null;
      }
      pinPurposeRef.current = 'balance';
      setPinEntry('');
      setPinUnlockError('');
      setBalancePinOpen(true);
      return;
    }
    openAddMoneyPanel();
  }

  function handleLockNow() {
    if (!isPinConfigActive(data.pinLock)) return;
    setProfileOpen(false);
    setMenuOpen(false);
    setBalancePinOpen(false);
    pinPurposeRef.current = 'app';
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
    pinPurposeRef.current = 'app';
    setPinEntry('');
    setPinUnlockError('');
    setFailedAttempts(0);
    setCooldownUntil(0);

    if (purpose === 'balance') {
      setBalancePinOpen(false);
      openAddMoneyPanel();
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
      if (user && cloudReady && user.emailVerified) {
        void updateDoc(doc(db, 'users', user.uid), {
          pinEnabled: updatedPin.pinEnabled,
          pinHash: updatedPin.pinHash,
          pinSalt: updatedPin.pinSalt,
          pinLength: matchedLength,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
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
      setCooldownUntil(Date.now() + 15000);
      setFailedAttempts(0);
      setPinUnlockError('Too many tries. Wait 15 seconds.');
    } else {
      setFailedAttempts(nextFails);
      setPinUnlockError(`Wrong PIN — try again (${5 - nextFails} left)`);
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
  const statusLabel = user
    ? !online
      ? pendingOps.length > 0
        ? `Offline (${pendingOps.length})`
        : 'Offline'
      : sessionBlocked.active
        ? 'Other phone'
        : pendingOps.length > 0
          ? `Syncing ${pendingOps.length}`
          : syncState === 'synced'
            ? 'Synced'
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

  const filteredHistory = data.history.filter(
    (item) => filter === 'All' || (filter === 'Added' ? item.mode === 'add' : item.mode === 'expense')
  );

  return (
    <div className="mx-auto w-full max-w-[390px]">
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
                className="mb-3 rounded-[10px] bg-[#173f35] px-3.5 py-2.5 text-[13px] font-medium text-white"
              >
                {notice}
              </div>
            )}

            {page === 'home' ? (
              <div>
                <div
                  className={`mb-4 overflow-hidden rounded-[20px] p-[18px] text-white transition-all duration-150 ${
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
                      aria-label="Add money"
                      title={pinActive && pinScope.lockBalance ? 'Add money (PIN protected)' : 'Add money'}
                      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#0d6e5d] shadow-md transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <Pencil className="h-4 w-4" />
                      {pinActive && pinScope.lockBalance && (
                        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0d9488] text-white ring-2 ring-[#0d7363]">
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-[14px] tabular-nums">
                    <div className="rounded-[12px] bg-white/14 px-3 py-2 backdrop-blur-sm">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-100/90">
                        <span className="h-2 w-2 rounded-full bg-emerald-300" />
                        <span>Total Added</span>
                      </div>
                      <div className="mt-0.5 font-bold">{formatMoney(data.income)}</div>
                    </div>
                    <div className="rounded-[12px] bg-white/14 px-3 py-2 text-right backdrop-blur-sm">
                      <div className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-sky-100/90">
                        <span>Total Spent</span>
                        <span className="h-2 w-2 rounded-full bg-amber-300" />
                      </div>
                      <div className="mt-0.5 font-bold">{formatMoney(data.spent)}</div>
                    </div>
                  </div>
                </div>

                {addOpen && (
                  <form
                    onSubmit={handleSaveAdd}
                    noValidate
                    className={`mb-4 rounded-[16px] border p-4 ${surfaceCls}`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className={`text-[15px] font-bold ${textCls}`}>Add Money</span>
                      <button
                        type="button"
                        onClick={() => setAddOpen(false)}
                        aria-label="Close"
                        className={`flex h-9 w-9 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                      >
                        <X className="h-4 w-4" />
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
                      placeholder="Enter amount"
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
                      placeholder="Enter a note (optional)"
                      className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                    />
                    {addError && (
                      <p className="mt-2 text-[13px] font-medium text-[#e05d65]">{addError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={savingTx}
                      className="mt-3 w-full rounded-[12px] bg-gradient-to-r from-[#15803d] to-[#10b981] px-4 py-3 text-[15px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.5)] transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                    >
                      {savingTx ? 'Saving...' : 'Save Money'}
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

                  <label
                    htmlFor="preview-category"
                    className={`mt-3 block text-[13px] font-semibold ${textCls}`}
                  >
                    Expense Category <span className="text-[#0284c7]">*</span>
                  </label>
                  <select
                    id="preview-category"
                    required
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      if (e.target.value && expenseError === 'Please select an expense category.') {
                        setExpenseError('');
                      }
                    }}
                    className={`mt-1.5 w-full rounded-[10px] border px-3 py-2.5 text-[15px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls} ${
                      category ? '' : darkMode ? 'text-[#738c81]' : 'text-[#718078]'
                    }`}
                  >
                    <option value="">Select</option>
                    {CATEGORIES.map((item) => (
                      <option
                        key={item}
                        value={item}
                        className={darkMode ? 'bg-[#15201c] text-[#eaf2ee]' : 'text-[#17221d]'}
                      >
                        {item}
                      </option>
                    ))}
                  </select>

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
                    Expense Note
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
                    <p className="mt-2 text-[13px] font-medium text-[#e05d65]">{expenseError}</p>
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
              <div>
                <h3 className={`mb-2.5 text-[19px] font-bold ${textCls}`}>
                  Transaction History
                </h3>
                <div
                  className={`mb-3 flex gap-1 rounded-[11px] p-1 ${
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

                <div className={`rounded-[16px] border px-4 py-1 ${surfaceCls}`}>
                  {filteredHistory.length === 0 ? (
                    <div className={`py-10 text-center text-[14px] ${mutedCls}`}>
                      No transactions yet.
                    </div>
                  ) : (
                    filteredHistory.map((tx, idx) => {
                      const catStyle =
                        tx.mode === 'add'
                          ? {
                              dot: 'bg-emerald-500',
                              chipLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                              chipDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
                            }
                          : CATEGORY_ACCENT[tx.category || ''] || {
                              dot: 'bg-cyan-500',
                              chipLight: 'bg-cyan-50 text-cyan-700 border-cyan-200',
                              chipDark: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
                            };
                      return (
                        <article
                          key={tx.id || `${tx.date}-${idx}`}
                          className={`border-b py-3.5 transition-colors last:border-b-0 ${dividerCls}`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${catStyle.dot}`}
                                aria-hidden="true"
                              />
                              <span className={`truncate text-[15px] ${textCls}`}>
                                {tx.mode === 'add' ? 'Money Added' : tx.category}
                              </span>
                            </span>
                            <span
                              className={`whitespace-nowrap text-[15px] tabular-nums ${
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
                              className={`mt-1 pl-[18px] whitespace-pre-wrap break-words text-[13px] ${mutedCls}`}
                            >
                              {tx.note}
                            </p>
                          )}
                          <div
                            className={`mt-1.5 flex items-center gap-1.5 pl-[18px] text-[12px] tabular-nums ${
                              darkMode ? 'text-[#7c9489]' : 'text-[#6c8279]'
                            }`}
                          >
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>{tx.date}</span>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <nav
            aria-label="Mobile app navigation"
            className={`absolute bottom-0 left-0 right-0 flex items-center justify-around border-t px-3 py-2 ${
              darkMode
                ? 'border-[#24342e] bg-[#121c18]'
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
                className="absolute inset-0 bg-[#07110d]/55"
              />
              <aside
                aria-label="App menu"
                className={`relative z-10 flex h-full w-[78%] max-w-[270px] flex-col shadow-xl ${
                  darkMode ? 'bg-[#15201c] text-[#eaf2ee]' : 'bg-white text-[#17221d]'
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

                <div className={`flex-1 px-4 py-6 text-center text-[13px] ${mutedCls}`}>
                  More sections coming soon.
                </div>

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
                className="absolute inset-0 bg-[#0e1f19]/45"
              />
              <div
                className={`relative z-10 max-h-[88%] w-full overflow-y-auto rounded-[18px] border p-4 shadow-xl ${surfaceCls}`}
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
                      className="group relative flex h-18 w-18 items-center justify-center overflow-hidden rounded-full bg-[#173f35] text-[24px] font-bold text-white ring-2 ring-[#dce5df] transition-transform active:scale-95"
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
                    <p className={`text-[11px] ${mutedCls}`}>Photo stays saved on this device</p>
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
                    className={`mt-2.5 block text-[13px] font-semibold ${textCls}`}
                  >
                    Phone / Email <span className={`font-normal ${mutedCls}`}>(Optional)</span>
                  </label>
                  <input
                    id="preview-profile-contact"
                    type="text"
                    maxLength={120}
                    value={profileContact}
                    onChange={(e) => setProfileContact(e.target.value)}
                    placeholder="e.g. 017XX-XXXXXX"
                    className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20 ${inputCls}`}
                  />

                  <button
                    type="submit"
                    className="mt-3 w-full rounded-[12px] bg-gradient-to-r from-[#15803d] to-[#10b981] px-4 py-2.5 text-[14px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(16,185,129,0.45)] transition-all duration-150 hover:opacity-95 active:scale-[0.98]"
                  >
                    Save Profile
                  </button>
                </form>

                {/* Cloud Account Sync Section */}
                <div className={`mt-4 border-t pt-3.5 ${dividerCls}`}>
                  <div className={`flex items-center gap-1.5 text-[13px] font-bold ${textCls}`}>
                    <Cloud className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`} />
                    <span>Cloud Sync (Multi-Phone)</span>
                  </div>

                  {!user ? (
                    <div className="mt-2">
                      <p className={`text-[12px] leading-relaxed ${mutedCls}`}>
                        Sign in to sync your balance, history &amp; PIN lock across phones.
                      </p>
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={authBusy}
                        className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-[10px] border px-3 py-2.5 text-[13px] font-bold disabled:opacity-60 ${outlineBtnCls}`}
                      >
                        <Cloud className="h-4 w-4" />
                        <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                      </button>
                    </div>
                  ) : (
                    <div className={`mt-2 rounded-[10px] border p-2.5 ${subBoxCls}`}>
                      <div className={`truncate text-[12px] font-semibold ${textCls}`}>
                        {user.email}
                      </div>
                      <div className={`mt-0.5 text-[11px] ${mutedCls}`}>
                        {!online
                          ? pendingOps.length > 0
                            ? `Offline — ${pendingOps.length} waiting (Wi-Fi/Data auto-sync)`
                            : 'Offline — auto-syncs on Wi-Fi / Mobile Data'
                          : syncState === 'synced'
                            ? pendingOps.length > 0
                              ? `${pendingOps.length} waiting to sync (${netLabel})`
                              : `Synced live (${netLabel})`
                            : syncState === 'syncing'
                              ? 'Syncing with cloud...'
                              : 'Sync needs attention'}
                      </div>
                      {pendingOps.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void flushPendingQueue(true)}
                          disabled={!online || sessionBlocked.active}
                          className={`mt-2 inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-50 ${outlineBtnCls}`}
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Sync Now ({pendingOps.length})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={authBusy}
                        className={`mt-2 ml-1.5 inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-[12px] font-semibold disabled:opacity-60 ${
                          darkMode
                            ? 'border-[#4a2b2e] bg-[#2a191b] text-[#f87171] hover:bg-[#362023]'
                            : 'border-[#dce5df] bg-white text-[#c53b42] hover:bg-[#fdf2f2]'
                        }`}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>

                      {/* Offline Conflict Rule Toggle */}
                      <div className={`mt-2.5 border-t pt-2.5 ${dividerCls}`}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={firstWinsMode}
                          onClick={toggleFirstWinsMode}
                          className="flex w-full items-center justify-between gap-2 text-left"
                        >
                          <span>
                            <span className={`block text-[12px] font-semibold ${textCls}`}>
                              First Entry Wins
                            </span>
                            <span className={`block text-[10px] ${mutedCls}`}>
                              {firstWinsMode
                                ? 'Offline clash: keep whichever phone saves first'
                                : 'Offline clash: add both phones’ entries'}
                            </span>
                          </span>
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              firstWinsMode
                                ? 'bg-gradient-to-r from-[#10b981] to-[#0284c7]'
                                : darkMode
                                  ? 'bg-[#2a3f37]'
                                  : 'bg-[#cbd8d0]'
                            }`}
                          >
                            <span
                              className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                firstWinsMode ? 'translate-x-4' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {accountError && (
                    <p className="mt-2 text-[12px] font-medium text-[#e05d65]">{accountError}</p>
                  )}
                </div>

                {/* 4–6 Digit App PIN Lock Section */}
                <div className={`mt-4 border-t pt-3.5 ${dividerCls}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex items-center gap-1.5 text-[13px] font-bold ${textCls}`}>
                      <ShieldCheck className={`h-4 w-4 ${darkMode ? 'text-[#7fd3ab]' : 'text-[#173f35]'}`} />
                      <span>App PIN Lock</span>
                    </div>
                    <span className={`text-[11px] font-semibold ${mutedCls}`}>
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
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#173f35] px-2.5 py-2 text-[12px] font-semibold text-white hover:opacity-95"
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
                                  Compact PIN popup to add/edit balance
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
                              <p className="text-[10px] font-medium text-amber-500">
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
                        <p className="text-[12px] font-medium text-[#e05d65]">{pinFormError}</p>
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
                          <p className="text-[11px] font-medium text-[#e05d65]">{qaError}</p>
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
              aria-label="Enter PIN to edit balance"
              className="absolute inset-0 z-30 flex items-center justify-center p-4"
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
                className="absolute inset-0 bg-[#071612]/50 backdrop-blur-[2px]"
              />
              <div
                className={`relative z-10 w-full max-w-[266px] rounded-[20px] border p-4 shadow-[0_20px_44px_-12px_rgba(0,0,0,0.45)] ${surfaceCls}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <span className={`truncate text-[13px] font-bold ${textCls}`}>
                      PIN to Edit Balance
                    </span>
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
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border ${iconBtnCls}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div
                  className={`mx-auto mt-3 flex h-9 w-fit items-center justify-center gap-2.5 rounded-full border px-4 transition-transform duration-150 ${
                    darkMode
                      ? 'border-[#2b4239] bg-[#0d1714]'
                      : 'border-[#d2e3dc] bg-[#f1f7f5]'
                  } ${pinShake ? 'translate-x-1.5 border-amber-400' : 'translate-x-0'}`}
                >
                  {Array.from({ length: totalDots }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full transition-all duration-120 ${
                        i < pinEntry.length
                          ? 'scale-110 bg-gradient-to-br from-[#0d9488] to-[#0284c7]'
                          : darkMode
                            ? 'border border-[#4a6b5e] bg-transparent'
                            : 'border border-[#9ab8ad] bg-transparent'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-1.5 min-h-[16px] text-center">
                  {pinUnlockError ? (
                    <p className="text-[11px] font-medium text-amber-500">{pinUnlockError}</p>
                  ) : cooldownLeft > 0 ? (
                    <p className={`text-[11px] tabular-nums ${mutedCls}`}>
                      Wait {cooldownLeft}s
                    </p>
                  ) : (
                    <span className={`text-[10px] ${mutedCls}`}>
                      Auto-opens on correct PIN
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
                      className={`mt-5 flex h-11 items-center justify-center gap-3 rounded-full border border-white/15 bg-white/10 px-6 transition-transform duration-150 ${
                        pinShake ? 'translate-x-2 border-[#fbbf24]/70' : 'translate-x-0'
                      }`}
                    >
                      {Array.from({ length: totalDots }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
                            i < pinEntry.length
                              ? 'scale-110 bg-white shadow-[0_0_12px_rgba(255,255,255,0.7)]'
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

          {/* Single-Device Active Session Blocking Overlay */}
          {sessionBlocked.active && user && online && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Account active on another device"
              className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#0f2922] via-[#134e4a] to-[#0c4a6e] px-5 py-6 text-white"
            >
              <div className="w-full max-w-[300px] rounded-[22px] border border-white/15 bg-white/10 p-5 text-center shadow-[0_18px_40px_rgba(0,0,0,0.28)] backdrop-blur-md">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 ring-2 ring-white/25">
                  <Smartphone className="h-6 w-6 text-white" />
                </div>
                <h3 className="mt-3 text-[17px] font-bold">Active on another device</h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#d1ebe2]">
                  Your account is currently open on{' '}
                  <span className="font-semibold text-white">
                    {sessionBlocked.deviceLabel || 'another phone'}
                  </span>
                  . Only one device can stay logged in at a time.
                </p>

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => void handleClaimSession()}
                    disabled={sessionBusy}
                    className="h-10 w-full rounded-[11px] bg-gradient-to-r from-[#10b981] to-[#0284c7] text-[13px] font-bold text-white shadow transition-all active:scale-[0.98] disabled:opacity-60"
                  >
                    {sessionBusy ? 'Switching...' : 'Switch to This Device'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRetrySession}
                    disabled={sessionBusy}
                    className="h-9 w-full rounded-[11px] border border-white/20 bg-white/10 text-[12px] font-semibold text-white hover:bg-white/15 disabled:opacity-60"
                  >
                    Try Again
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={authBusy}
                    className="h-9 w-full rounded-[11px] border border-white/15 bg-transparent text-[12px] font-semibold text-[#cde6dc] hover:bg-white/10 disabled:opacity-60"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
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
