import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type EntityId = string | number;

export type ContentType = 'post' | 'story';
export type ContentMethod = 'event' | 'faculty';
export type ContentStatus = 'idea' | 'editing' | 'design' | 'scheduled' | 'published';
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
  status: ContentStatus;
  scheduled_date: string | null;
  scheduled_slot: GoldenSlot | null;
  media_url: string | null;
  contact_person: string | null;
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
