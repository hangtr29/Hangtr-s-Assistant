'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

export interface PersistedDraftOptions {
  debounceMs?: number;
}

export interface PersistedDraftResult<T> {
  value: T;
  setValue: Dispatch<SetStateAction<T>>;
  updateDraft: (patch: Partial<T>) => void;
  clearDraft: () => void;
  hydrated: boolean;
  lastSavedAt: number | null;
}

function safeReadStorage<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteStorage<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Hook lưu nháp tự động vào localStorage với debounce (~300ms).
 * Tự động khôi phục khi mount và flush ngay trước khi unmount để không mất chữ khi đổi tab nhanh.
 */
export function usePersistedDraft<T extends Record<string, unknown>>(
  storageKey: string,
  initialValue: T,
  options?: PersistedDraftOptions
): PersistedDraftResult<T> {
  const debounceMs = options?.debounceMs ?? 300;
  const initialRef = useRef<T>(initialValue);
  const [value, setValue] = useState<T>(initialValue);
  const [hydrated, setHydrated] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const latestValueRef = useRef<T>(value);
  const hydratedRef = useRef(false);
  const skipNextWriteRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  latestValueRef.current = value;

  // Khôi phục dữ liệu từ localStorage khi mount
  useEffect(() => {
    const stored = safeReadStorage<Partial<T>>(storageKey);
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      setValue({ ...initialRef.current, ...stored });
    }
    hydratedRef.current = true;
    setHydrated(true);
  }, [storageKey]);

  // Lưu debounce khi value thay đổi sau khi hydrate
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      if (safeWriteStorage(storageKey, latestValueRef.current)) {
        setLastSavedAt(Date.now());
      }
      timerRef.current = null;
    }, debounceMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [storageKey, value, debounceMs]);

  // Flush ngay nếu đang có dữ liệu chưa kịp ghi khi unmount (chuyển tab nhanh < 300ms)
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (hydratedRef.current && !skipNextWriteRef.current) {
        safeWriteStorage(storageKey, latestValueRef.current);
      }
    };
  }, [storageKey]);

  const updateDraft = useCallback((patch: Partial<T>) => {
    setValue((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearDraft = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    skipNextWriteRef.current = true;
    safeRemoveStorage(storageKey);
    const resetVal = { ...initialRef.current };
    latestValueRef.current = resetVal;
    setValue(resetVal);
    setLastSavedAt(null);
  }, [storageKey]);

  return {
    value,
    setValue,
    updateDraft,
    clearDraft,
    hydrated,
    lastSavedAt,
  };
}
