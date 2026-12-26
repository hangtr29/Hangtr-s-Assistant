import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type EntityId = string | number;

export type ContentType = 'post' | 'story';
export type ContentMethod = 'event' | 'faculty';
export type ContentStatus = 'idea' | 'editing' | 'design' | 'scheduled' | 'published';
export type ContentPriority = 'urgent' | 'high' | 'normal';
export type GoldenSlot = '10:00' | '14:00' | '16:00' | '19:00';

export interface Faculty {
  id: EntityId;
  name: string;
  fanpage_url: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  last_checked_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface ContentCaptionOption {
  id: 'standard' | 'concise' | 'engaging';
  label: string;
  description: string;
  content: string;
}

export interface ContentEditorialReview {
  key_points: string[];
  wording_fixes: string[];
  missing_checks: string[];
}

export interface Content {
  id: EntityId;
  title: string;
  type: ContentType;
  method: ContentMethod;
  faculty_id: EntityId | null;
  source_text: string | null;
  source_url: string | null;
  cta_url: string | null;
  caption_final: string | null;
  poster_brief: string | null;
  story_text?: string | null;
  cta_suggestion?: string | null;
  caption_options?: ContentCaptionOption[] | null;
  editorial_review?: ContentEditorialReview | null;
  reference_caption?: string | null;
  status: ContentStatus;
  scheduled_date: string | null;
  scheduled_slot: GoldenSlot | null;
  media_url: string | null;
  contact_person: string | null;
  priority?: ContentPriority;
  reminder_at?: string | null;
  deadline_at?: string | null;
  reminder_note?: string | null;
  created_at: string;
}

export interface StyleSample {
  id: EntityId;
  title: string;
  content: string;
  engagement_note: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Metric {
  id: EntityId;
  content_id: EntityId;
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  recorded_at: string;
}

let cachedClient: NeonQueryFunction<false, false> | null = null;

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function getNeonClient(): NeonQueryFunction<false, false> {
  if (!cachedClient) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'Thiếu biến môi trường DATABASE_URL. Vui lòng cấu hình kết nối Neon PostgreSQL.'
      );
    }
    cachedClient = neon(databaseUrl);
  }
  return cachedClient;
}

/**
 * Lazy-initialized Neon SQL tagged template client.
 * Tránh crash khi import trong quá trình build tĩnh trên Vercel nếu DATABASE_URL chưa được nạp.
 */
const sqlProxyTarget = function sqlPlaceholder() {
  return undefined;
} as unknown as NeonQueryFunction<false, false>;

export const sql: NeonQueryFunction<false, false> = new Proxy(sqlProxyTarget, {
  apply(_target, thisArg, argArray) {
    const client = getNeonClient();
    return Reflect.apply(
      client as unknown as (...args: unknown[]) => unknown,
      thisArg,
      argArray
    );
  },
  get(_target, prop) {
    const client = getNeonClient();
    const value = Reflect.get(client, prop);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

let contentColumnsEnsured = false;

/**
 * Chuẩn hoá các trường văn bản (như poster_brief, story_text, cta_suggestion)
 * tránh lỗi "[object Object]" khi DB trả về JSONB hoặc AI trả về object thay vì string.
 */
export function normalizeTextField(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === '[object Object]') return null;
    // Nếu chuỗi là JSON object được stringify, format lại cho dễ đọc
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          return normalizeTextField(parsed);
        }
      } catch {
        // Giữ nguyên chuỗi gốc
      }
    }
    return trimmed;
  }
  if (Array.isArray(value)) {
    const lines = value
      .map((item) => normalizeTextField(item))
      .filter((s): s is string => Boolean(s));
    return lines.length > 0 ? lines.join('\n') : null;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => {
        const text = normalizeTextField(v);
        return text ? `• ${k}: ${text}` : null;
      })
      .filter((s): s is string => Boolean(s));
    return entries.length > 0 ? entries.join('\n') : null;
  }
  const str = String(value).trim();
  return str && str !== '[object Object]' ? str : null;
}

/**
 * Tự động bổ sung các cột mở rộng (ưu tiên, nhắc hẹn, story_text, cta_suggestion,
 * caption_options, editorial_review, reference_caption) vào bảng contents trên Neon nếu chưa có.
 */
export async function ensureContentColumns(): Promise<void> {
  if (contentColumnsEnsured || !hasDatabaseUrl()) return;
  try {
    await sql`
      ALTER TABLE contents
        ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'normal',
        ADD COLUMN IF NOT EXISTS reminder_at TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS deadline_at TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS reminder_note TEXT NULL,
        ADD COLUMN IF NOT EXISTS story_text TEXT NULL,
        ADD COLUMN IF NOT EXISTS cta_suggestion TEXT NULL,
        ADD COLUMN IF NOT EXISTS caption_options JSONB NULL,
        ADD COLUMN IF NOT EXISTS editorial_review JSONB NULL,
        ADD COLUMN IF NOT EXISTS reference_caption TEXT NULL
    `;
    contentColumnsEnsured = true;
  } catch (err) {
    console.warn('[ensureContentColumns] Không thể tự động ALTER TABLE:', err);
  }
}

export async function ensureReminderColumns(): Promise<void> {
  return ensureContentColumns();
}
