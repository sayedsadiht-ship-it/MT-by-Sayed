export const DEFAULT_CATEGORIES = [
  'House Rent',
  'Electricity Bill',
  'Network Bill',
  'Bazar',
  'Fuel',
  'Transportation',
] as const;

export const BAZAR_SUBCATEGORIES = [
  'Grocery',
  'Vegetable',
  'Fruits',
  'Food',
] as const;

export const CUSTOM_CATEGORIES_KEY = 'moneyTrackerCustomCategories_local';
export const MAX_CATEGORY_LEN = 40;
export const MAX_CUSTOM_CATEGORIES = 50;
export const MAX_ROUTE_ADDR_LEN = 120;

export const CATEGORY_ACCENT: Record<
  string,
  { dot: string; chipLight: string; chipDark: string }
> = {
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
  'Network Bill': {
    dot: 'bg-teal-500',
    chipLight: 'bg-teal-50 text-teal-700 border-teal-200',
    chipDark: 'bg-teal-500/15 text-teal-300 border-teal-500/25',
  },
  Bazar: {
    dot: 'bg-emerald-500',
    chipLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    chipDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  },
  Fuel: {
    dot: 'bg-amber-500',
    chipLight: 'bg-amber-50 text-amber-700 border-amber-200',
    chipDark: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
  },
  Transportation: {
    dot: 'bg-rose-500',
    chipLight: 'bg-rose-50 text-rose-700 border-rose-200',
    chipDark: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
  },
  'Less Balance': {
    dot: 'bg-rose-500',
    chipLight: 'bg-rose-50 text-rose-700 border-rose-200',
    chipDark: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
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

export function getCategoryAccent(category?: string): {
  dot: string;
  chipLight: string;
  chipDark: string;
} {
  const c = (category || '').trim();
  if (CATEGORY_ACCENT[c]) return CATEGORY_ACCENT[c];
  if (c.startsWith('Bazar - ')) return CATEGORY_ACCENT.Bazar;
  return {
    dot: 'bg-cyan-500',
    chipLight: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    chipDark: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  };
}

export function normalizeCustomCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const defaultsLower = new Set<string>(
    DEFAULT_CATEGORIES.map((c) => c.toLowerCase())
  );
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_LEN);
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (
      defaultsLower.has(lower) ||
      lower.startsWith('bazar - ') ||
      lower === '__custom__' ||
      seen.has(lower)
    ) {
      continue;
    }
    seen.add(lower);
    out.push(cleaned);
    if (out.length >= MAX_CUSTOM_CATEGORIES) break;
  }
  return out;
}

export function loadCustomCategories(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
    if (!raw) return [];
    return normalizeCustomCategories(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCustomCategories(list: string[]): void {
  try {
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseStoredCategory(stored?: string): {
  mainCategory: string;
  bazarSub: string;
} {
  const c = (stored || '').trim();
  if (!c) return { mainCategory: '', bazarSub: '' };
  if (c === 'Bazar') return { mainCategory: 'Bazar', bazarSub: '' };
  if (c.startsWith('Bazar - ')) {
    const sub = c.slice('Bazar - '.length).trim();
    return { mainCategory: 'Bazar', bazarSub: sub };
  }
  return { mainCategory: c, bazarSub: '' };
}

export function formatStoredCategory(mainCategory: string, bazarSub: string): string {
  const main = mainCategory.trim();
  if (main === 'Bazar') {
    const sub = bazarSub.trim();
    return sub ? `Bazar - ${sub}`.slice(0, 60) : 'Bazar';
  }
  return main.slice(0, 60);
}

export function formatTransportNote(
  startAddr: string,
  destAddr: string,
  extraNote: string
): string {
  const s = startAddr.replace(/\s+/g, ' ').trim().slice(0, MAX_ROUTE_ADDR_LEN);
  const d = destAddr.replace(/\s+/g, ' ').trim().slice(0, MAX_ROUTE_ADDR_LEN);
  const route = `From: ${s} → To: ${d}`;
  const extra = extraNote.trim();
  if (!extra) return route.slice(0, 500);
  return `${route} | ${extra}`.slice(0, 500);
}

export function parseTransportNote(note?: string): {
  startAddr: string;
  destAddr: string;
  extraNote: string;
} {
  const raw = (note || '').trim();
  const match = raw.match(/^From:\s*(.+?)\s*(?:→|->)\s*To:\s*([^|]+?)(?:\s*\|\s*([\s\S]*))?$/);
  if (!match) {
    return { startAddr: '', destAddr: '', extraNote: raw };
  }
  return {
    startAddr: (match[1] || '').trim().slice(0, MAX_ROUTE_ADDR_LEN),
    destAddr: (match[2] || '').trim().slice(0, MAX_ROUTE_ADDR_LEN),
    extraNote: (match[3] || '').trim(),
  };
}
