export interface UserProgress {
  version: number;
  completedLessonIds: string[];
  completionDates: Record<string, string>;
  drafts: Record<string, string>;
  activeDates: string[];
  totalRuns: number;
  lastLessonId: string;
  theme: 'light' | 'dark';
  updatedAt: string;
}

const DB_NAME = 'pysprint_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'progress';
const RECORD_KEY = 'user_progress_v1';
const LS_FALLBACK_KEY = 'pysprint_progress_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultProgress(): UserProgress {
  return {
    version: 1,
    completedLessonIds: [],
    completionDates: {},
    drafts: {
      sandbox:
        '# Offline Python Sandbox\n# Write and run any Python 3 script offline.\n\nnums = [12, 5, 19, 8, 24]\nfor i, val in enumerate(sorted(nums), 1):\n    print(f"#{i}: {val}")\n',
    },
    activeDates: [],
    totalRuns: 0,
    lastLessonId: 'variables-print',
    theme: 'light',
    updatedAt: new Date().toISOString(),
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadProgressSync(): UserProgress {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProgress>;
      return normalizeProgress(parsed);
    }
  } catch {
    // Ignore storage parse error
  }
  return createDefaultProgress();
}

export async function loadProgressFromIndexedDB(): Promise<UserProgress> {
  try {
    const db = await openDb();
    return await new Promise<UserProgress>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        if (req.result) {
          const normalized = normalizeProgress(req.result as Partial<UserProgress>);
          try {
            localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore quota errors
          }
          resolve(normalized);
        } else {
          resolve(loadProgressSync());
        }
      };
      req.onerror = () => resolve(loadProgressSync());
    });
  } catch {
    return loadProgressSync();
  }
}

export async function saveProgress(progress: UserProgress): Promise<void> {
  const stamped: UserProgress = {
    ...progress,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(stamped));
  } catch {
    // Ignore quota errors
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped, RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // localStorage mirror already saved
  }
}

export async function clearAllProgress(): Promise<UserProgress> {
  const fresh = createDefaultProgress();
  await saveProgress(fresh);
  return fresh;
}

export function normalizeProgress(raw: Partial<UserProgress>): UserProgress {
  const base = createDefaultProgress();
  return {
    version: 1,
    completedLessonIds: Array.isArray(raw.completedLessonIds) ? raw.completedLessonIds : [],
    completionDates:
      raw.completionDates && typeof raw.completionDates === 'object' ? raw.completionDates : {},
    drafts:
      raw.drafts && typeof raw.drafts === 'object'
        ? { ...base.drafts, ...raw.drafts }
        : base.drafts,
    activeDates: Array.isArray(raw.activeDates) ? raw.activeDates : [],
    totalRuns: typeof raw.totalRuns === 'number' ? raw.totalRuns : 0,
    lastLessonId: typeof raw.lastLessonId === 'string' ? raw.lastLessonId : base.lastLessonId,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
  };
}

export function calculateStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  const set = new Set(activeDates);
  const today = new Date();
  const todayKey = getLocalDateKey(today);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  // Streak is active if practiced today or yesterday
  let cursor = new Date(today);
  if (!set.has(todayKey)) {
    if (!set.has(yesterdayKey)) return 0;
    cursor = yesterday;
  }

  let streak = 0;
  while (set.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function exportProgressJson(progress: UserProgress): string {
  return JSON.stringify(progress, null, 2);
}

export function parseImportedProgress(jsonText: string): UserProgress {
  const parsed = JSON.parse(jsonText) as Partial<UserProgress>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.completedLessonIds)) {
    throw new Error('Invalid PySprint backup file format.');
  }
  return normalizeProgress(parsed);
}
