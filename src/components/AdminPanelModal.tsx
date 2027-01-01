import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const ADMIN_EMAIL = 'sayedsadi.ht@gmail.com';

interface AdminUserRow {
  uid: string;
  name: string;
  contact: string;
  balance: number;
  income: number;
  spent: number;
  pinEnabled: boolean;
  activeDeviceLabel: string;
  activeDeviceId: string;
  syncVersion: number;
}

interface AdminTxRow {
  id: string;
  mode: 'add' | 'expense';
  amount: number;
  category: string;
  note: string;
  dateLabel: string;
  createdAtMs: number;
}

interface AdminPanelModalProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
  onNotice: (msg: string) => void;
}

const CATEGORIES = [
  'House Rent',
  'Electricity Bill',
  'Network Bill',
  'Bazar - Grocery',
  'Bazar - Vegetable',
  'Bazar - Fruits',
  'Bazar - Food',
  'Fuel',
  'Transportation',
];

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function clampBalance(v: number): number {
  if (!Number.isFinite(v) || v < 0) return 0;
  return round2(Math.min(v, 1_000_000_000_000));
}

function formatMoney(n: number): string {
  return '৳' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
}

function getDhakaTimestamp(): string {
  const now = new Date();
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return now.toLocaleString();
  }
}

export function AdminPanelModal({
  open,
  darkMode,
  onClose,
  onNotice,
}: AdminPanelModalProps) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [txs, setTxs] = useState<AdminTxRow[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  const [editName, setEditName] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editIncome, setEditIncome] = useState('');
  const [editSpent, setEditSpent] = useState('');
  const [saving, setSaving] = useState(false);

  const [txMode, setTxMode] = useState<'add' | 'expense'>('add');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Bazar - Grocery');
  const [txNote, setTxNote] = useState('');
  const [txBusy, setTxBusy] = useState(false);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) || null,
    [users, selectedUid]
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = query(collection(db, 'users'), limit(200));
      const snap = await getDocs(q);
      const rows: AdminUserRow[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          uid: d.id,
          name: String(x.name || '').trim(),
          contact: String(x.contact || '').trim(),
          balance: round2(Number(x.balance || 0)),
          income: round2(Number(x.income || 0)),
          spent: round2(Number(x.spent || 0)),
          pinEnabled: Boolean(x.pinEnabled),
          activeDeviceId: typeof x.activeDeviceId === 'string' ? x.activeDeviceId : '',
          activeDeviceLabel:
            typeof x.activeDeviceLabel === 'string' ? x.activeDeviceLabel : '',
          syncVersion: Math.max(0, Math.floor(Number(x.syncVersion) || 0)),
        };
      });
      rows.sort((a, b) => b.balance - a.balance);
      setUsers(rows);
    } catch (err) {
      setError('Could not load accounts. Verify admin sign-in.');
      handleFirestoreError(err, OperationType.LIST, 'users');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUserTransactions = useCallback(async (uid: string) => {
    setTxLoading(true);
    try {
      const q = query(collection(db, 'users', uid, 'transactions'), limit(100));
      const snap = await getDocs(q);
      const items: AdminTxRow[] = snap.docs.map((d) => {
        const x = d.data();
        const ts = x.createdAt as Timestamp | null | undefined;
        return {
          id: d.id,
          mode: x.mode === 'add' ? 'add' : 'expense',
          amount: round2(Number(x.amount || 0)),
          category: typeof x.category === 'string' ? x.category : '',
          note: typeof x.note === 'string' ? x.note : '',
          dateLabel: typeof x.dateLabel === 'string' ? x.dateLabel : '',
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      setTxs(items);
    } catch (err) {
      setError('Could not load user transactions.');
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`);
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSelectedUid(null);
    setError('');
    void loadUsers();
  }, [open, loadUsers]);

  function openUserDetail(u: AdminUserRow) {
    setSelectedUid(u.uid);
    setEditName(u.name);
    setEditContact(u.contact);
    setEditBalance(String(u.balance));
    setEditIncome(String(u.income));
    setEditSpent(String(u.spent));
    setTxAmount('');
    setTxNote('');
    setError('');
    void loadUserTransactions(u.uid);
  }

  async function handleSaveUserEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    const nextBalance = clampBalance(Number(editBalance));
    const nextIncome = clampBalance(Number(editIncome));
    const nextSpent = clampBalance(Number(editSpent));
    const nextName = editName.trim().slice(0, 80);
    const nextContact = editContact.trim().slice(0, 120);
    const nextVer = selectedUser.syncVersion + 1;

    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'users', selectedUser.uid), {
        name: nextName,
        contact: nextContact,
        balance: nextBalance,
        income: nextIncome,
        spent: nextSpent,
        syncVersion: nextVer,
        lastTxDeviceId: 'admin_panel',
        lastTxClientMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === selectedUser.uid
            ? {
                ...u,
                name: nextName,
                contact: nextContact,
                balance: nextBalance,
                income: nextIncome,
                spent: nextSpent,
                syncVersion: nextVer,
              }
            : u
        )
      );
      onNotice('User account updated.');
    } catch (err) {
      setError('Could not update user account.');
      handleFirestoreError(err, OperationType.UPDATE, `users/${selectedUser.uid}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleAdminAddTx(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    const amount = round2(Number(txAmount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
      setError('Enter a valid amount.');
      return;
    }
    if (txMode === 'expense' && amount > selectedUser.balance) {
      setError('Insufficient user balance for this expense.');
      return;
    }

    const nextBalance =
      txMode === 'add'
        ? clampBalance(round2(selectedUser.balance + amount))
        : clampBalance(round2(selectedUser.balance - amount));
    const nextIncome =
      txMode === 'add'
        ? clampBalance(round2(selectedUser.income + amount))
        : selectedUser.income;
    const nextSpent =
      txMode === 'expense'
        ? clampBalance(round2(selectedUser.spent + amount))
        : selectedUser.spent;
    const nextVer = selectedUser.syncVersion + 1;
    const txId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const dateLabel = getDhakaTimestamp().slice(0, 60);
    const note = txNote.trim().slice(0, 500);
    const category = txMode === 'expense' ? txCategory.slice(0, 60) : '';

    setTxBusy(true);
    setError('');
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', selectedUser.uid), {
        balance: nextBalance,
        income: nextIncome,
        spent: nextSpent,
        syncVersion: nextVer,
        lastTxDeviceId: 'admin_panel',
        lastTxClientMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', selectedUser.uid, 'transactions', txId), {
        ownerId: selectedUser.uid,
        mode: txMode,
        amount,
        category,
        note,
        dateLabel,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      setUsers((prev) =>
        prev.map((u) =>
          u.uid === selectedUser.uid
            ? {
                ...u,
                balance: nextBalance,
                income: nextIncome,
                spent: nextSpent,
                syncVersion: nextVer,
              }
            : u
        )
      );
      setEditBalance(String(nextBalance));
      setEditIncome(String(nextIncome));
      setEditSpent(String(nextSpent));
      setTxs((prev) => [
        { id: txId, mode: txMode, amount, category, note, dateLabel, createdAtMs: Date.now() },
        ...prev,
      ]);
      setTxAmount('');
      setTxNote('');
      onNotice(txMode === 'add' ? 'Money added for user.' : 'Expense added for user.');
    } catch (err) {
      setError('Could not add entry for user.');
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${selectedUser.uid}/transactions/${txId}`
      );
    } finally {
      setTxBusy(false);
    }
  }

  async function handleResetUserPin() {
    if (!selectedUser) return;
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'users', selectedUser.uid), {
        pinEnabled: false,
        pinHash: '',
        pinSalt: '',
        pinLength: 0,
        updatedAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === selectedUser.uid ? { ...u, pinEnabled: false } : u))
      );
      onNotice('User PIN reset.');
    } catch (err) {
      setError('Could not reset user PIN.');
      handleFirestoreError(err, OperationType.UPDATE, `users/${selectedUser.uid}`);
    } finally {
      setSaving(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.contact.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, search]);

  const totals = useMemo(() => {
    return users.reduce(
      (acc, u) => ({
        balance: round2(acc.balance + u.balance),
        income: round2(acc.income + u.income),
        spent: round2(acc.spent + u.spent),
      }),
      { balance: 0, income: 0, spent: 0 }
    );
  }, [users]);

  if (!open) return null;

  const panelBg = darkMode ? 'bg-[#131f1b] border-[#23352e]' : 'bg-white border-[#d7e6e0]';
  const subBox = darkMode ? 'bg-[#0e1915] border-[#24362f]' : 'bg-[#f4f9f7] border-[#d7e6e0]';
  const textCls = darkMode ? 'text-[#edf5f1]' : 'text-[#13251f]';
  const mutedCls = darkMode ? 'text-[#92aea3]' : 'text-[#556d63]';
  const inputCls = darkMode
    ? 'border-[#293d35] bg-[#0e1714] text-[#edf5f1] placeholder:text-[#637e73]'
    : 'border-[#c8dbd3] bg-white text-[#13251f]';
  const dividerCls = darkMode ? 'border-[#22322c]' : 'border-[#e1ece7]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin Panel"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-[2px] ${
        darkMode ? 'dark bg-black/65 [color-scheme:dark]' : 'bg-black/55 [color-scheme:light]'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full max-w-[390px] flex-col overflow-hidden rounded-[22px] border shadow-2xl ${panelBg}`}
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#134e4a] via-[#0f766e] to-[#0284c7] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            {selectedUser ? (
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                aria-label="Back to users"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                <Shield className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-bold">
                {selectedUser ? selectedUser.name || 'Unnamed User' : 'Admin Panel'}
              </h2>
              <p className="truncate text-[10px] text-white/80">
                {selectedUser ? selectedUser.contact || selectedUser.uid : `${users.length} accounts`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!selectedUser && (
              <button
                type="button"
                onClick={() => void loadUsers()}
                disabled={loading}
                aria-label="Refresh accounts"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5">
          {error && (
            <div
              className={`mb-3 rounded-[10px] border px-3 py-2 text-[12px] font-medium ${
                darkMode
                  ? 'border-amber-400/35 bg-amber-500/12 text-amber-300'
                  : 'border-amber-400/50 bg-amber-50 text-amber-800'
              }`}
            >
              {error}
            </div>
          )}

          {!selectedUser ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className={`rounded-[12px] border p-2.5 ${subBox}`}>
                  <div className={`flex items-center gap-1 text-[10px] font-semibold ${mutedCls}`}>
                    <Users className="h-3 w-3" />
                    <span>Total Users</span>
                  </div>
                  <div className={`mt-0.5 text-[18px] font-bold tabular-nums ${textCls}`}>
                    {users.length}
                  </div>
                </div>
                <div className={`rounded-[12px] border p-2.5 ${subBox}`}>
                  <div className={`text-[10px] font-semibold ${mutedCls}`}>Total Balance</div>
                  <div
                    className={`mt-0.5 text-[16px] font-bold tabular-nums ${
                      darkMode ? 'text-emerald-400' : 'text-emerald-600'
                    }`}
                  >
                    {formatMoney(totals.balance)}
                  </div>
                </div>
                <div className={`rounded-[12px] border p-2.5 ${subBox}`}>
                  <div className={`text-[10px] font-semibold ${mutedCls}`}>Total Income</div>
                  <div
                    className={`mt-0.5 text-[15px] font-bold tabular-nums ${
                      darkMode ? 'text-sky-400' : 'text-sky-700'
                    }`}
                  >
                    {formatMoney(totals.income)}
                  </div>
                </div>
                <div className={`rounded-[12px] border p-2.5 ${subBox}`}>
                  <div className={`text-[10px] font-semibold ${mutedCls}`}>Total Spent</div>
                  <div
                    className={`mt-0.5 text-[15px] font-bold tabular-nums ${
                      darkMode ? 'text-teal-300' : 'text-teal-700'
                    }`}
                  >
                    {formatMoney(totals.spent)}
                  </div>
                </div>
              </div>

              <div className="relative mt-3">
                <Search className={`pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 ${mutedCls}`} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search user name or contact..."
                  className={`w-full rounded-[10px] border py-2 pl-8 pr-3 text-[12px] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
                />
              </div>

              <div className="mt-3 space-y-2">
                {loading && users.length === 0 ? (
                  <p className={`py-6 text-center text-[12px] ${mutedCls}`}>Loading accounts...</p>
                ) : filteredUsers.length === 0 ? (
                  <p className={`py-6 text-center text-[12px] ${mutedCls}`}>No accounts found.</p>
                ) : (
                  filteredUsers.map((u) => (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => openUserDetail(u)}
                      className={`w-full rounded-[12px] border p-3 text-left transition-all hover:border-[#0d9488] active:scale-[0.99] ${subBox}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className={`truncate text-[13px] font-bold ${textCls}`}>
                            {u.name || 'Unnamed User'}
                          </div>
                          <div className={`truncate text-[11px] ${mutedCls}`}>
                            {u.contact || u.uid.slice(0, 14) + '…'}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div
                            className={`text-[13px] font-bold tabular-nums ${
                              darkMode ? 'text-emerald-400' : 'text-emerald-600'
                            }`}
                          >
                            {formatMoney(u.balance)}
                          </div>
                          <div className={`text-[10px] ${mutedCls}`}>
                            {u.pinEnabled ? 'PIN ON' : 'PIN OFF'}
                          </div>
                        </div>
                      </div>
                      <div className={`mt-2 flex items-center justify-between border-t pt-1.5 text-[10px] ${dividerCls} ${mutedCls}`}>
                        <span className="tabular-nums">In: {formatMoney(u.income)}</span>
                        <span className="tabular-nums">Spent: {formatMoney(u.spent)}</span>
                        <span className="truncate max-w-[100px]">
                          Multi-phone
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {/* Edit Profile & Totals */}
              <form onSubmit={(e) => void handleSaveUserEdits(e)} className={`rounded-[12px] border p-3 ${subBox}`}>
                <div className={`mb-2 text-[12px] font-bold ${textCls}`}>Edit Account &amp; Totals</div>
                <div className="space-y-2">
                  <div>
                    <label className={`block text-[10px] font-semibold ${mutedCls}`}>Name</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={`mt-0.5 w-full rounded-[8px] border px-2.5 py-1.5 text-[12px] ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] font-semibold ${mutedCls}`}>Phone / Email</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={editContact}
                      onChange={(e) => setEditContact(e.target.value)}
                      className={`mt-0.5 w-full rounded-[8px] border px-2.5 py-1.5 text-[12px] ${inputCls}`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className={`block text-[10px] font-semibold ${mutedCls}`}>Balance</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editBalance}
                        onChange={(e) => setEditBalance(e.target.value)}
                        className={`mt-0.5 w-full rounded-[8px] border px-2 py-1.5 text-[12px] tabular-nums ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[10px] font-semibold ${mutedCls}`}>Income</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editIncome}
                        onChange={(e) => setEditIncome(e.target.value)}
                        className={`mt-0.5 w-full rounded-[8px] border px-2 py-1.5 text-[12px] tabular-nums ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[10px] font-semibold ${mutedCls}`}>Spent</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editSpent}
                        onChange={(e) => setEditSpent(e.target.value)}
                        className={`mt-0.5 w-full rounded-[8px] border px-2 py-1.5 text-[12px] tabular-nums ${inputCls}`}
                      />
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="mt-2.5 w-full rounded-[9px] bg-gradient-to-r from-[#15803d] to-[#10b981] py-2 text-[12px] font-bold text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>

              {/* Quick Admin Controls */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetUserPin()}
                  disabled={saving || !selectedUser.pinEnabled}
                  className={`flex items-center justify-center gap-1.5 rounded-[10px] border px-2.5 py-2 text-[11px] font-semibold disabled:opacity-45 ${subBox} ${textCls}`}
                >
                  <KeyRound className="h-3.5 w-3.5 text-amber-500" />
                  <span>{selectedUser.pinEnabled ? 'Reset PIN' : 'PIN is OFF'}</span>
                </button>
                <div
                  className={`flex items-center justify-center gap-1.5 rounded-[10px] border px-2.5 py-2 text-[11px] font-semibold ${subBox} ${mutedCls}`}
                >
                  <Smartphone className="h-3.5 w-3.5 text-emerald-500" />
                  <span>All Phones Equal</span>
                </div>
              </div>

              {/* Add Entry for User */}
              <form onSubmit={(e) => void handleAdminAddTx(e)} className={`rounded-[12px] border p-3 ${subBox}`}>
                <div className={`mb-2 text-[12px] font-bold ${textCls}`}>Add Entry for User</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTxMode('add')}
                    className={`rounded-[8px] py-1.5 text-[11px] font-bold ${
                      txMode === 'add'
                        ? 'bg-emerald-600 text-white'
                        : darkMode
                          ? 'border border-[#293d35] bg-[#162620] text-[#c3d9cf]'
                          : 'border border-[#c8dbd3] bg-white text-[#556d63]'
                    }`}
                  >
                    + Add Money
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxMode('expense')}
                    className={`rounded-[8px] py-1.5 text-[11px] font-bold ${
                      txMode === 'expense'
                        ? 'bg-cyan-600 text-white'
                        : darkMode
                          ? 'border border-[#293d35] bg-[#162620] text-[#c3d9cf]'
                          : 'border border-[#c8dbd3] bg-white text-[#556d63]'
                    }`}
                  >
                    Add Expense
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="Amount"
                    className={`w-full rounded-[8px] border px-2.5 py-1.5 text-[12px] tabular-nums ${inputCls}`}
                  />
                  {txMode === 'expense' ? (
                    <select
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className={`w-full rounded-[8px] border px-2 py-1.5 text-[12px] ${inputCls}`}
                    >
                      {CATEGORIES.map((c) => (
                        <option
                          key={c}
                          value={c}
                          className={
                            darkMode
                              ? 'bg-[#131f1b] text-[#edf5f1]'
                              : 'bg-white text-[#13251f]'
                          }
                        >
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      maxLength={500}
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      placeholder="Note (optional)"
                      className={`w-full rounded-[8px] border px-2.5 py-1.5 text-[12px] ${inputCls}`}
                    />
                  )}
                </div>
                {txMode === 'expense' && (
                  <input
                    type="text"
                    maxLength={500}
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    placeholder="Note (optional)"
                    className={`mt-1.5 w-full rounded-[8px] border px-2.5 py-1.5 text-[12px] ${inputCls}`}
                  />
                )}
                <button
                  type="submit"
                  disabled={txBusy}
                  className="mt-2 w-full rounded-[9px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] py-2 text-[12px] font-bold text-white disabled:opacity-60"
                >
                  {txBusy ? 'Saving...' : txMode === 'add' ? 'Add Money' : 'Save Expense'}
                </button>
              </form>

              {/* User Transactions History */}
              <div className={`rounded-[12px] border p-3 ${subBox}`}>
                <div className={`mb-2 text-[12px] font-bold ${textCls}`}>
                  Transactions ({txs.length})
                </div>
                {txLoading ? (
                  <p className={`py-3 text-center text-[11px] ${mutedCls}`}>Loading history...</p>
                ) : txs.length === 0 ? (
                  <p className={`py-3 text-center text-[11px] ${mutedCls}`}>No transactions yet.</p>
                ) : (
                  <div className="max-h-[210px] space-y-1.5 overflow-y-auto">
                    {txs.map((t) => (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 border-b pb-1.5 last:border-b-0 ${dividerCls}`}
                      >
                        <div className="min-w-0">
                          <div className={`truncate text-[11px] font-semibold ${textCls}`}>
                            {t.mode === 'add' ? 'Added Money' : t.category || 'Expense'}
                          </div>
                          <div className={`truncate text-[10px] ${mutedCls}`}>
                            {t.note ? `${t.note} · ` : ''}
                            {t.dateLabel}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[12px] font-bold tabular-nums ${
                            t.mode === 'add'
                              ? darkMode
                                ? 'text-emerald-400'
                                : 'text-emerald-600'
                              : darkMode
                                ? 'text-cyan-400'
                                : 'text-cyan-700'
                          }`}
                        >
                          {t.mode === 'add' ? '+' : '-'}
                          {formatMoney(t.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
