import { NextRequest, NextResponse } from 'next/server';
import {
  ensureContentColumns,
  hasDatabaseUrl,
  normalizeTextField,
  sql,
  type Content,
  type ContentStatus,
  type GoldenSlot,
} from '@/lib/db';
import {
  evaluateDailyPostQuota,
  filterStories,
  getTodayInVietnam,
  GOLDEN_SLOTS,
  isValidContentPriority,
  isValidDateString,
  normalizeDateValue,
  STATUS_ORDER,
  type DashboardResponse,
  type GoldenSlotSummary,
} from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

function normalizeContentRow(row: Record<string, unknown>): Content {
  return {
    id: row.id as Content['id'],
    title: String(row.title ?? ''),
    type: (row.type === 'story' ? 'story' : 'post') as Content['type'],
    method: (row.method === 'faculty' ? 'faculty' : 'event') as Content['method'],
    faculty_id: (row.faculty_id as Content['faculty_id']) ?? null,
    source_text: row.source_text != null ? String(row.source_text) : null,
    source_url: row.source_url != null ? String(row.source_url) : null,
    cta_url: row.cta_url != null ? String(row.cta_url) : null,
    caption_final: row.caption_final != null ? String(row.caption_final) : null,
    poster_brief: normalizeTextField(row.poster_brief),
    story_text: normalizeTextField(row.story_text),
    cta_suggestion: normalizeTextField(row.cta_suggestion),
    status: (row.status as ContentStatus) ?? 'idea',
    scheduled_date: normalizeDateValue(row.scheduled_date),
    scheduled_slot: (row.scheduled_slot as GoldenSlot | null) ?? null,
    media_url: row.media_url != null ? String(row.media_url) : null,
    contact_person: row.contact_person != null ? String(row.contact_person) : null,
    priority: isValidContentPriority(row.priority) ? row.priority : 'normal',
    reminder_at: row.reminder_at ? new Date(String(row.reminder_at)).toISOString() : null,
    deadline_at: row.deadline_at ? new Date(String(row.deadline_at)).toISOString() : null,
    reminder_note: row.reminder_note != null ? String(row.reminder_note) : null,
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function GET(request: NextRequest) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      {
        error:
          'Chưa cấu hình biến môi trường DATABASE_URL cho Neon PostgreSQL. Vui lòng kiểm tra file .env.local hoặc Vercel Environment Variables.',
      },
      { status: 503 }
    );
  }

  try {
    await ensureContentColumns();
    const today = getTodayInVietnam();
    const rawDate = request.nextUrl.searchParams.get('date');
    const selectedDate = rawDate && isValidDateString(rawDate) ? rawDate : today;

    const [dailyRows, tetRows, statusRows, facultyRows, takenoteRows] = await Promise.all([
      sql`
        SELECT *
        FROM contents
        WHERE scheduled_date IS NOT NULL
          AND NULLIF(scheduled_date::text, '')::date = ${selectedDate}::date
        ORDER BY
          CASE scheduled_slot
            WHEN '10:00' THEN 1
            WHEN '14:00' THEN 2
            WHEN '16:00' THEN 3
            WHEN '19:00' THEN 4
            ELSE 5
          END,
          created_at ASC
      `,
      sql`
        SELECT *
        FROM contents
        WHERE title ILIKE '%1/1%'
           OR title ILIKE '%lì xì%'
           OR title ILIKE '%li xi%'
        ORDER BY
          CASE WHEN title = 'Kế hoạch Đợt 1/1: Lì xì đầu năm mới' THEN 0 ELSE 1 END,
          created_at ASC
        LIMIT 1
      `,
      sql`
        SELECT status, COUNT(*)::int AS count
        FROM contents
        GROUP BY status
      `,
      sql`
        SELECT COUNT(*)::int AS count
        FROM faculties
      `,
      sql`
        SELECT *
        FROM contents
        ORDER BY
          CASE WHEN status = 'published' THEN 1 ELSE 0 END,
          created_at DESC
        LIMIT 50
      `,
    ]);

    const dailyContents = (dailyRows as Record<string, unknown>[]).map(normalizeContentRow);
    const quota = evaluateDailyPostQuota(dailyContents);
    const stories = filterStories(dailyContents);

    const goldenSlots: GoldenSlotSummary[] = GOLDEN_SLOTS.map((slot) => {
      const slotItems = dailyContents.filter((item) => item.scheduled_slot === slot);
      const postCount = slotItems.filter((item) => item.type === 'post').length;
      const storyCount = slotItems.filter((item) => item.type === 'story').length;

      return {
        slot,
        items: slotItems,
        postCount,
        storyCount,
        isEmpty: slotItems.length === 0,
      };
    });

    const unslottedItems = dailyContents.filter(
      (item) => !item.scheduled_slot || !GOLDEN_SLOTS.includes(item.scheduled_slot)
    );

    const statusCounts: Record<ContentStatus, number> = {
      idea: 0,
      editing: 0,
      design: 0,
      scheduled: 0,
      published: 0,
    };

    for (const row of statusRows as Array<{ status: string; count: number }>) {
      if ((STATUS_ORDER as readonly string[]).includes(row.status)) {
        statusCounts[row.status as ContentStatus] = Number(row.count) || 0;
      }
    }

    const totalContents = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);
    const facultyCount = Number((facultyRows as Array<{ count: number }>)[0]?.count ?? 0);
    const tetCampaign =
      tetRows.length > 0
        ? normalizeContentRow(tetRows[0] as Record<string, unknown>)
        : null;

    const takenotes = (takenoteRows as Record<string, unknown>[]).map(normalizeContentRow);

    const payload: DashboardResponse = {
      date: selectedDate,
      today,
      quota,
      storyCount: stories.length,
      stories,
      unslottedItems,
      goldenSlots,
      tetCampaign,
      takenotes,
      statusCounts,
      totalContents,
      facultyCount,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('[GET /api/dashboard] Lỗi truy vấn Neon:', error);
    return NextResponse.json(
      {
        error: 'Không thể tải dữ liệu Dashboard từ Neon PostgreSQL. Vui lòng thử lại.',
      },
      { status: 500 }
    );
  }
}
