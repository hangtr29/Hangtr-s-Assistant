'use client';

export type StoryThemeId = 'bdu_blue' | 'bdu_red';

export interface StoryPhotoItem {
  id: string;
  src: string;
  focalX: number; // 0 (trái) -> 1 (phải), mặc định 0.5
  focalY: number; // 0 (trên) -> 1 (dưới), mặc định 0.35 để không bị cắt đầu người
  zoom: number; // 1.0 -> 2.2
}

export interface StoryBuilderDraft {
  themeId: StoryThemeId;
  dateText: string;
  headline1: string;
  headline2: string;
  subtitle: string;
  unitText: string;
  photos: StoryPhotoItem[];
  selectedIdx: number;
  updatedAt: number;
}

export interface AiStudioMediaDraft {
  uploadedPreviewUrl: string | null;
  isBuiltBduStory: boolean;
  storyBuilderOpen: boolean;
  previewTab: 'post' | 'story';
  updatedAt: number;
}

const DB_NAME = 'hangtr-story-builder-db';
const DB_VERSION = 1;
const STORE_NAME = 'drafts';
const KEY_STORY_BUILDER = 'story_builder_v1';
const KEY_STUDIO_MEDIA = 'studio_media_v1';

// Bộ nhớ đệm trong phiên để chuyển tab/route Next.js khôi phục tức thì (0ms)
let memoryStoryDraft: StoryBuilderDraft | null = null;
let memoryMediaDraft: AiStudioMediaDraft | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// --- Story Builder Draft ---
export function getCachedStoryDraft(): StoryBuilderDraft | null {
  return memoryStoryDraft;
}

export async function loadStoryBuilderDraft(): Promise<StoryBuilderDraft | null> {
  if (memoryStoryDraft) return memoryStoryDraft;
  const saved = await idbGet<StoryBuilderDraft>(KEY_STORY_BUILDER);
  if (saved) memoryStoryDraft = saved;
  return saved;
}

export function setCachedStoryDraft(draft: StoryBuilderDraft): void {
  memoryStoryDraft = draft;
}

export async function saveStoryBuilderDraft(draft: StoryBuilderDraft): Promise<void> {
  memoryStoryDraft = draft;
  await idbSet(KEY_STORY_BUILDER, draft);
}

export async function clearStoryBuilderDraft(): Promise<void> {
  memoryStoryDraft = null;
  await idbDelete(KEY_STORY_BUILDER);
}

// --- AI Studio Media & Panel State ---
export function getCachedMediaDraft(): AiStudioMediaDraft | null {
  return memoryMediaDraft;
}

export async function loadAiStudioMediaDraft(): Promise<AiStudioMediaDraft | null> {
  if (memoryMediaDraft) return memoryMediaDraft;
  const saved = await idbGet<AiStudioMediaDraft>(KEY_STUDIO_MEDIA);
  if (saved) memoryMediaDraft = saved;
  return saved;
}

export function setCachedMediaDraft(draft: AiStudioMediaDraft): void {
  memoryMediaDraft = draft;
}

export async function saveAiStudioMediaDraft(draft: AiStudioMediaDraft): Promise<void> {
  memoryMediaDraft = draft;
  await idbSet(KEY_STUDIO_MEDIA, draft);
}

export async function clearAiStudioMediaDraft(): Promise<void> {
  memoryMediaDraft = null;
  await idbDelete(KEY_STUDIO_MEDIA);
}
