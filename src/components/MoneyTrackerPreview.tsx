import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  LayoutGrid,
  Pencil,
  X,
} from 'lucide-react';

export interface TransactionItem {
  mode: 'add' | 'expense';
  amount: number;
  category?: string;
  note: string;
  date: string;
}

export interface TrackerData {
  balance: number;
  income: number;
  spent: number;
  history: TransactionItem[];
}

const STORAGE_KEY = 'moneyTrackerData_offline_local';
const CATEGORIES = [
  'Fuel',
  'House Rent',
  'Electricity Bill',
  'Groceries',
  'Mini Spends',
];

const EMPTY_DATA: TrackerData = {
  balance: 0,
  income: 0,
  spent: 0,
  history: [],
};

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function formatMoney(n: number): string {
  return '৳' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
}

function getDhakaTimestamp(): string {
  try {
    return new Date().toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return new Date().toLocaleString('en-GB');
  }
}

function readStoredData(): TrackerData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.history) && Number.isFinite(Number(parsed.balance))) {
      return {
        balance: round2(parsed.balance),
        income: round2(parsed.income || 0),
        spent: round2(parsed.spent || 0),
        history: parsed.history,
      };
    }
  } catch {
    return EMPTY_DATA;
  }
  return EMPTY_DATA;
}

type PageTab = 'home' | 'history';
type FilterTab = 'All' | 'Added' | 'Expense';

export function MoneyTrackerPreview() {
  const [data, setData] = useState<TrackerData>(() => readStoredData());
  const [page, setPage] = useState<PageTab>('home');
  const [filter, setFilter] = useState<FilterTab>('All');
  const [addOpen, setAddOpen] = useState(false);

  const [addAmount, setAddAmount] = useState('');
  const [addNote, setAddNote] = useState('');
  const [addError, setAddError] = useState('');

  const [expenseAmount, setExpenseAmount] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseError, setExpenseError] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<TrackerData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function persist(next: TrackerData, message?: string) {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      if (message) setNotice(message);
    } catch {
      setNotice('Could not save data. Create a backup or free up browser storage.');
    }
  }

  function handleSaveAdd(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(addAmount);
    if (!Number.isFinite(n) || n <= 0) {
      setAddError('Enter a valid amount.');
      return;
    }
    const amount = round2(n);
    const next: TrackerData = {
      balance: round2(data.balance + amount),
      income: round2(data.income + amount),
      spent: data.spent,
      history: [
        {
          mode: 'add',
          amount,
          note: addNote.trim(),
          date: getDhakaTimestamp(),
        },
        ...data.history,
      ],
    };
    setAddAmount('');
    setAddNote('');
    setAddError('');
    setAddOpen(false);
    setFilter('Added');
    persist(next, 'Money added.');
  }

  function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(expenseAmount);
    if (!Number.isFinite(n) || n <= 0) {
      setExpenseError('Enter a valid amount.');
      return;
    }
    const amount = round2(n);
    if (amount > data.balance) {
      setExpenseError('Insufficient balance!');
      return;
    }
    const next: TrackerData = {
      balance: round2(data.balance - amount),
      income: data.income,
      spent: round2(data.spent + amount),
      history: [
        {
          mode: 'expense',
          amount,
          category,
          note: expenseNote.trim(),
          date: getDhakaTimestamp(),
        },
        ...data.history,
      ],
    };
    setExpenseAmount('');
    setExpenseNote('');
    setExpenseError('');
    setFilter('Expense');
    persist(next, 'Expense saved.');
  }

  function handleDownloadBackup() {
    const json = JSON.stringify({ app: 'My Money Tracker', version: 1, data }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'My_Money_Tracker_Backup.json';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Backup downloaded.');
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const restored = parsed && parsed.data ? parsed.data : parsed;
      if (!restored || !Array.isArray(restored.history) || !Number.isFinite(Number(restored.balance))) {
        throw new Error('Invalid backup');
      }
      setPendingRestore({
        balance: round2(restored.balance || 0),
        income: round2(restored.income || 0),
        spent: round2(restored.spent || 0),
        history: restored.history,
      });
    } catch {
      setNotice('The backup file is invalid.');
    } finally {
      e.target.value = '';
    }
  }

  function confirmRestore() {
    if (!pendingRestore) return;
    persist(pendingRestore, 'Backup restored successfully.');
    setPendingRestore(null);
  }

  const filteredHistory = data.history.filter(
    (item) => filter === 'All' || (filter === 'Added' ? item.mode === 'add' : item.mode === 'expense')
  );

  return (
    <div className="mx-auto w-full max-w-[390px]">
      <div className="overflow-hidden rounded-[34px] border-[8px] border-[#1d2b25] bg-[#f4f7f5] shadow-[0_24px_60px_-20px_rgba(23,63,53,0.28)]">
        <div className="flex items-center justify-between bg-[#173f35] px-5 py-2.5 text-[11px] font-medium text-[#d8ece3]">
          <span className="tabular-nums">9:41</span>
          <span className="h-3.5 w-16 rounded-full bg-[#0f2922]" aria-hidden="true" />
          <span>Offline</span>
        </div>

        <div className="relative flex min-h-[650px] flex-col bg-[#f4f7f5]">
          <div className="flex-1 overflow-y-auto px-4 pb-24 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight text-[#17221d]">
                  My Money Tracker
                </h2>
                <p className="mt-0.5 text-[12px] text-[#5c6d64]">
                  Offline Mode on this device
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Restore backup"
                  aria-label="Restore backup"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#dce5df] bg-white text-[#173f35] transition-colors hover:bg-[#edf2ee] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#198754]"
                >
                  <ArrowUpFromLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  title="Download backup"
                  aria-label="Download backup"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#dce5df] bg-white text-[#173f35] transition-colors hover:bg-[#edf2ee] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#198754]"
                >
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleRestoreFile}
                  className="hidden"
                />
              </div>
            </div>

            {pendingRestore && (
              <div className="mb-3 rounded-[14px] border border-[#d6c289] bg-[#fffcf0] p-3.5 text-[13px] text-[#4a3b10]">
                <p className="font-semibold">Replace current data with the backup data?</p>
                <p className="mt-1 text-[12px] text-[#6d5920] tabular-nums">
                  Balance: {formatMoney(pendingRestore.balance)} · {pendingRestore.history.length} entries
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={confirmRestore}
                    className="flex-1 rounded-[9px] bg-[#198754] px-3 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="flex-1 rounded-[9px] border border-[#d5dfd9] bg-white px-3 py-2 text-[13px] font-semibold text-[#314139] transition-colors hover:bg-[#f4f7f5] whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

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
                <div className="mb-4 rounded-[18px] bg-[#173f35] p-[18px] text-white">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] text-[#c7e1d5]">Total Available Balance</div>
                      <div className="mt-1 break-words text-[30px] font-bold leading-tight tabular-nums">
                        {formatMoney(data.balance)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddOpen(true);
                        setAddError('');
                      }}
                      aria-label="Add money"
                      title="Add money"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#173f35] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 flex justify-between gap-3 border-t border-[#55766a] pt-3 text-[14px] tabular-nums">
                    <div>
                      <div className="text-[12px] text-[#c7e1d5]">Total Added</div>
                      <div className="mt-0.5 font-semibold">{formatMoney(data.income)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[12px] text-[#c7e1d5]">Total Spent</div>
                      <div className="mt-0.5 font-semibold">{formatMoney(data.spent)}</div>
                    </div>
                  </div>
                </div>

                {addOpen && (
                  <form
                    onSubmit={handleSaveAdd}
                    className="mb-4 rounded-[16px] border border-[#dce5df] bg-white p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-[#17221d]">Add Money</span>
                      <button
                        type="button"
                        onClick={() => setAddOpen(false)}
                        aria-label="Close"
                        className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-[#dce5df] bg-white text-[#173f35] hover:bg-[#edf2ee]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <label
                      htmlFor="preview-add-amount"
                      className="mt-2 block text-[13px] font-semibold text-[#17221d]"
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
                      className="mt-1.5 w-full rounded-[10px] border border-[#cbd8d0] bg-white px-3 py-2.5 text-[15px] text-[#17221d] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20"
                    />
                    <label
                      htmlFor="preview-add-note"
                      className="mt-3 block text-[13px] font-semibold text-[#17221d]"
                    >
                      Note (Optional)
                    </label>
                    <input
                      id="preview-add-note"
                      type="text"
                      value={addNote}
                      onChange={(e) => setAddNote(e.target.value)}
                      placeholder="Enter a note (optional)"
                      className="mt-1.5 w-full rounded-[10px] border border-[#cbd8d0] bg-white px-3 py-2.5 text-[15px] text-[#17221d] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20"
                    />
                    {addError && (
                      <p className="mt-2 text-[13px] font-medium text-[#bd2933]">{addError}</p>
                    )}
                    <button
                      type="submit"
                      className="mt-3 w-full rounded-[11px] bg-[#198754] px-4 py-3 text-[15px] font-bold text-white transition-opacity hover:opacity-95 active:scale-[0.99]"
                    >
                      Save Money
                    </button>
                  </form>
                )}

                <h3 className="mb-2.5 text-[17px] font-bold text-[#17221d]">Expense Entry</h3>
                <form
                  onSubmit={handleSaveExpense}
                  className="rounded-[16px] border border-[#dce5df] bg-white p-4"
                >
                  <label
                    htmlFor="preview-expense-amount"
                    className="block text-[13px] font-semibold text-[#17221d]"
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
                    className="mt-1.5 w-full rounded-[10px] border border-[#cbd8d0] bg-white px-3 py-2.5 text-[15px] text-[#17221d] tabular-nums focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20"
                  />

                  <label
                    htmlFor="preview-category"
                    className="mt-3 block text-[13px] font-semibold text-[#17221d]"
                  >
                    Expense Category
                  </label>
                  <select
                    id="preview-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-[10px] border border-[#cbd8d0] bg-white px-3 py-2.5 text-[15px] text-[#17221d] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20"
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>

                  <label
                    htmlFor="preview-expense-note"
                    className="mt-3 block text-[13px] font-semibold text-[#17221d]"
                  >
                    Expense Note
                  </label>
                  <textarea
                    id="preview-expense-note"
                    value={expenseNote}
                    onChange={(e) => setExpenseNote(e.target.value)}
                    placeholder="Describe the expense"
                    rows={3}
                    className="mt-1.5 w-full resize-y rounded-[10px] border border-[#cbd8d0] bg-white px-3 py-2.5 text-[15px] text-[#17221d] focus:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754]/20"
                  />

                  {expenseError && (
                    <p className="mt-2 text-[13px] font-medium text-[#bd2933]">{expenseError}</p>
                  )}

                  <button
                    type="submit"
                    className="mt-3 w-full rounded-[11px] bg-[#c53b42] px-4 py-3 text-[15px] font-bold text-white transition-opacity hover:opacity-95 active:scale-[0.99]"
                  >
                    − Add Expense
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <h3 className="mb-2.5 text-[19px] font-bold text-[#17221d]">
                  Transaction History
                </h3>
                <div
                  className="mb-3 flex gap-1 rounded-[11px] bg-[#edf2ee] p-1"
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
                          ? 'bg-white text-[#173f35] shadow-sm'
                          : 'text-[#52645a] hover:text-[#173f35]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <div className="rounded-[16px] border border-[#dce5df] bg-white px-4 py-1">
                  {filteredHistory.length === 0 ? (
                    <div className="py-10 text-center text-[14px] text-[#6d7c74]">
                      No transactions yet.
                    </div>
                  ) : (
                    filteredHistory.map((tx, idx) => (
                      <article
                        key={`${tx.date}-${idx}`}
                        className="border-b border-[#e7ece8] py-3.5 last:border-b-0"
                      >
                        <div className="flex items-baseline justify-between gap-2 font-semibold">
                          <span className="text-[15px] text-[#17221d]">
                            {tx.mode === 'add' ? 'Money Added' : tx.category}
                          </span>
                          <span
                            className={`whitespace-nowrap text-[15px] tabular-nums ${
                              tx.mode === 'add' ? 'text-[#16834b]' : 'text-[#c53b42]'
                            }`}
                          >
                            {tx.mode === 'add' ? '+' : '−'} {formatMoney(tx.amount)}
                          </span>
                        </div>
                        {tx.note && (
                          <p className="mt-1 whitespace-pre-wrap break-words text-[13px] text-[#59675f]">
                            {tx.note}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#718078] tabular-nums">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{tx.date}</span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <nav
            aria-label="Mobile app navigation"
            className="absolute bottom-0 left-0 right-0 flex items-center justify-around border-t border-[#dce5df] bg-white px-3 py-2"
          >
            <button
              type="button"
              onClick={() => setPage('home')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-[10px] px-3 text-[12px] transition-colors whitespace-nowrap ${
                page === 'home'
                  ? 'font-bold text-[#16834b]'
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
                  ? 'font-bold text-[#16834b]'
                  : 'font-medium text-[#68776e] hover:text-[#173f35]'
              }`}
            >
              <Clock className="h-[19px] w-[19px]" />
              <span>Transaction History</span>
            </button>
          </nav>
        </div>

        <div className="flex justify-center bg-white pb-2 pt-1">
          <div className="h-1 w-28 rounded-full bg-[#1d2b25]/25" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
