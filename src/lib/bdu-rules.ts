import type {
  Content,
  ContentMethod,
  ContentPriority,
  ContentStatus,
  GoldenSlot,
} from './db';

export const GOLDEN_SLOTS: readonly GoldenSlot[] = ['10:00', '14:00', '16:00', '19:00'] as const;

export const MAX_DAILY_POSTS = 3;

export const BDU_ADMISSIONS_URL = 'https://tuyensinh.bdu.edu.vn';

export const BDU_WEBSITE_URL = 'https://www.bdu.edu.vn';

export const BDU_ADDRESS = '504 Đại lộ Bình Dương, P. Phú Lợi, TP. Hồ Chí Minh';

export const BDU_LOGO_TAGLINE = 'BINH DUONG UNIVERSITY — Vietnam, since 1997';

export type PosterPresetId =
  | 'admissions'
  | 'commemorative'
  | 'sports'
  | 'student_notice'
  | 'hiring';

export interface BduPosterPreset {
  id: PosterPresetId;
  label: string;
  paletteSummary: string;
  headerRule: string;
  footerRule: string;
  promptDirective: string;
}

export const BDU_POSTER_PRESETS: readonly BduPosterPreset[] = [
  {
    id: 'admissions',
    label: 'Tuyển sinh / Học thuật',
    paletteSummary: 'Xanh dương đậm (#0B3B8C–#1D5FD1) · Header trắng gạch đỏ · Footer xanh lá',
    headerRule: 'Thanh trắng trên cùng: logo BDU bên trái, tên Trường/Khoa + gạch đứng đỏ bên phải',
    footerRule: `Hotline + QR đăng ký + thanh chân trang "${BDU_ADDRESS}" & "TUYENSINH.BDU.EDU.VN"`,
    promptDirective:
      'Academic & admissions theme: deep royal blue to vibrant cobalt blue gradient background (#0B3B8C to #1D5FD1), crisp subtle translucent glass card grid texture, professional modern university photography/illustration accent (clean, authoritative, trustworthy).',
  },
  {
    id: 'commemorative',
    label: 'Kỷ niệm / BDU Explore',
    paletteSummary: 'Đỏ đô / Đỏ cờ (#9E0B0F–#C8102E) · Điểm nhấn vàng kim & trắng · Tối giản',
    headerRule: 'Logo BDU đặt trong viên thuốc trắng góc trên hoặc căn giữa trên nền đỏ',
    footerRule: '1 dòng trích dẫn / thông điệp ngắn căn giữa cuối ảnh',
    promptDirective:
      'Solemn commemorative & BDU Explore editorial theme: rich crimson/deep red background (#9E0B0F to #C8102E) with subtle radial sunburst rays or fine geometric pattern, refined gold and crisp white minimalist symbolic illustration (e.g., doves, golden star, clean silhouettes), dignified and uncluttered.',
  },
  {
    id: 'sports',
    label: 'Thể thao / Đoàn – Hội',
    paletteSummary: 'Nền tối (#0D1B1E) hoặc sân cỏ xanh grain · Nhấn xanh neon / vàng rực',
    headerRule: 'Viên thuốc trắng góc trên trái chứa cụm logo BDU + Đoàn Thanh niên + Hội Sinh viên',
    footerRule: 'Dải chân trang tối màu ghi thời gian, địa điểm & slogan sự kiện',
    promptDirective:
      'High-energy university sports & youth union event theme: dynamic dark charcoal/deep forest green backdrop (#0D1B1E) or textured football pitch green with subtle retro grain, vibrant lime-neon (#B7F026) and bright gold accents, energetic athletic motion and bold modern poster composition.',
  },
  {
    id: 'student_notice',
    label: 'Thông báo SV',
    paletteSummary: 'Nền trắng / kem sáng · Minh họa 2D vui tươi · Hộp thông tin bo tròn',
    headerRule: 'Nền sáng thoáng trên cùng đặt logo BDU gọn gàng',
    footerRule: 'Hộp thông tin bo tròn (Thời gian · Địa điểm) + dải lưu ý màu đỏ cam ở đáy',
    promptDirective:
      'Friendly campus life & student announcement theme: bright clean white and soft warm cream background (#FFFDF7), cheerful playful 2D flat/doodle campus illustrations with crisp dark outlines, upbeat pastel teal, orange, and magenta accents, airy and welcoming.',
  },
  {
    id: 'hiring',
    label: 'Tuyển dụng / Corporate',
    paletteSummary: 'Trắng phối đỏ BDU & hồng phấn / xanh navy · Editorial hiện đại',
    headerRule: 'Thanh trắng trên cùng: logo BDU bên trái, "TRƯỜNG ĐẠI HỌC BÌNH DƯƠNG" + gạch đứng đỏ bên phải',
    footerRule: `Thông tin liên hệ nhân sự + thanh trắng đáy "${BDU_ADDRESS}" & "WWW.BDU.EDU.VN"`,
    promptDirective:
      'Modern corporate recruitment & university editorial theme: crisp white and soft blush pink geometric backdrop with bold diagonal BDU crimson red accent stripe, sleek top-down or editorial professional photography composition, navy blue and coral-red graphic accents, clean contemporary aesthetic.',
  },
] as const;

export function getBduPosterPreset(id: string | undefined): BduPosterPreset {
  return (
    BDU_POSTER_PRESETS.find((p) => p.id === id) ?? BDU_POSTER_PRESETS[0]
  );
}

export const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

export const GOLDEN_SLOT_DESCRIPTIONS: Record<GoldenSlot, string> = {
  '10:00': 'Khung sáng — Tin học vụ, thông báo sự kiện',
  '14:00': 'Khung đầu giờ chiều — Tuyển sinh, hoạt động Khoa',
  '16:00': 'Khung tan học — Tương tác sinh viên, poster nhanh',
  '19:00': 'Khung tối cao điểm — Bài nổi bật, câu chuyện BDU',
};

export const STATUS_ORDER: readonly ContentStatus[] = [
  'idea',
  'editing',
  'design',
  'scheduled',
  'published',
] as const;

export const STATUS_LABELS: Record<ContentStatus, string> = {
  idea: 'Ý tưởng',
  editing: 'Đang biên tập',
  design: 'Chờ thiết kế',
  scheduled: 'Đã lên lịch',
  published: 'Đã đăng',
};

export const STATUS_BADGE_CLASSES: Record<ContentStatus, string> = {
  idea: 'bg-[#F8F3F5] text-[#7A636E] border-[#EBDCE2]',
  editing: 'bg-[#FFF4E5] text-[#9A5B13] border-[#F6DFB8]',
  design: 'bg-[#F3EEFF] text-[#6B46C1] border-[#E2D6FA]',
  scheduled: 'bg-[#FCEAF0] text-[#B83B6E] border-[#F5C6D7]',
  published: 'bg-[#E9F8EF] text-[#1E7A45] border-[#C5EBD5]',
};

export const METHOD_LABELS: Record<ContentMethod, string> = {
  event: 'Sự kiện / Thông báo',
  faculty: 'Tổng hợp từ Khoa',
};

export const PRIORITY_ORDER: readonly ContentPriority[] = ['urgent', 'high', 'normal'] as const;

export const PRIORITY_LABELS: Record<ContentPriority, string> = {
  urgent: 'Hỏa tốc 🚨',
  high: 'Cao 🔥',
  normal: 'Thường',
};

export const PRIORITY_BADGE_CLASSES: Record<ContentPriority, string> = {
  urgent: 'bg-red-50 text-red-700 border-red-200',
  high: 'bg-amber-50 text-amber-800 border-amber-200',
  normal: 'bg-[#F8F3F5] text-[#7A636E] border-[#EBDCE2]',
};

export function isValidContentPriority(value: unknown): value is ContentPriority {
  return typeof value === 'string' && (PRIORITY_ORDER as readonly string[]).includes(value);
}

export type AlertKind = 'reminder_due' | 'overdue' | 'slot_upcoming' | 'high_priority';
export type UrgencyTier = 'critical' | 'soon' | 'high';

export interface ReminderAlertItem {
  id: string;
  kind: AlertKind;
  contentId: string | null;
  title: string;
  message: string;
  badge: string;
  slot?: GoldenSlot | null;
  priority?: ContentPriority;
  canDismissOnDb: boolean;
}

export interface UrgentQueueItem {
  content: Content;
  tier: UrgencyTier;
  countdownLabel: string;
  reason: string;
}

export interface RemindersAlertsResponse {
  alerts: ReminderAlertItem[];
  urgentQueue: UrgentQueueItem[];
  totalAlerts: number;
  checkedAt: string;
}

export type QuotaLevel = 'ok' | 'warning' | 'exceeded';

export interface DailyPostQuotaResult {
  activePostCount: number;
  ideaPostCount: number;
  maxPosts: number;
  remaining: number;
  percentage: number;
  level: QuotaLevel;
  isAtLimit: boolean;
  isExceeded: boolean;
  message: string;
}

export function isValidGoldenSlot(value: unknown): value is GoldenSlot {
  return typeof value === 'string' && (GOLDEN_SLOTS as readonly string[]).includes(value);
}

export function isValidContentStatus(value: unknown): value is ContentStatus {
  return typeof value === 'string' && (STATUS_ORDER as readonly string[]).includes(value);
}

export function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function getTodayInVietnam(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function shiftDateString(dateStr: string, offsetDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day + offsetDays));
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateVietnamese(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function normalizeDateValue(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(value).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Đếm bài Post trong ngày (không tính bài nháp 'idea' vào hạn mức đăng)
 * và trả về trạng thái cảnh báo theo quy tắc JD: tối đa 3 bài Post/ngày.
 */
export function evaluateDailyPostQuota(
  items: Pick<Content, 'type' | 'status'>[]
): DailyPostQuotaResult {
  const posts = items.filter((item) => item.type === 'post');
  const activePostCount = posts.filter((item) => item.status !== 'idea').length;
  const ideaPostCount = posts.filter((item) => item.status === 'idea').length;
  const remaining = Math.max(0, MAX_DAILY_POSTS - activePostCount);
  const percentage = Math.min(100, Math.round((activePostCount / MAX_DAILY_POSTS) * 100));

  let level: QuotaLevel = 'ok';
  let message = `Còn trống ${remaining}/${MAX_DAILY_POSTS} suất Post trong ngày.`;

  if (activePostCount > MAX_DAILY_POSTS) {
    level = 'exceeded';
    message = `Vượt ngưỡng quy định (${activePostCount}/${MAX_DAILY_POSTS} Post). Nên dời bớt bài sang ngày khác hoặc chuyển thành Story.`;
  } else if (activePostCount === MAX_DAILY_POSTS) {
    level = 'warning';
    message = `Đã chạm hạn mức tối đa ${MAX_DAILY_POSTS}/${MAX_DAILY_POSTS} Post/ngày. Nếu cần đăng thêm, hãy chuyển sang Story hoặc lưu nháp Ý tưởng.`;
  }

  return {
    activePostCount,
    ideaPostCount,
    maxPosts: MAX_DAILY_POSTS,
    remaining,
    percentage,
    level,
    isAtLimit: activePostCount >= MAX_DAILY_POSTS,
    isExceeded: activePostCount > MAX_DAILY_POSTS,
    message,
  };
}

/**
 * Lọc danh sách Tin (Story) trong ngày — theo JD, Story không giới hạn số lượng.
 */
export function filterStories<T extends Pick<Content, 'type'>>(items: T[]): T[] {
  return items.filter((item) => item.type === 'story');
}

export function buildQuotaExceededMessage(dateStr: string, currentCount: number): string {
  return `Ngày ${dateStr} đã có ${currentCount}/${MAX_DAILY_POSTS} Bài viết (Post) đang triển khai/lên lịch. Theo quy định Fanpage BDU tối đa ${MAX_DAILY_POSTS} Post/ngày — vui lòng chọn ngày khác, chuyển sang Tin (Story) hoặc lưu ở trạng thái Ý tưởng (idea).`;
}

export interface GoldenSlotSummary {
  slot: GoldenSlot;
  items: Content[];
  postCount: number;
  storyCount: number;
  isEmpty: boolean;
}

export interface DashboardResponse {
  date: string;
  today: string;
  quota: DailyPostQuotaResult;
  storyCount: number;
  stories: Content[];
  unslottedItems: Content[];
  goldenSlots: GoldenSlotSummary[];
  tetCampaign: Content | null;
  takenotes: Content[];
  statusCounts: Record<ContentStatus, number>;
  totalContents: number;
  facultyCount: number;
}
