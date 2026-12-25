import { NextRequest, NextResponse } from 'next/server';
import {
  hasDatabaseUrl,
  sql,
  type Content,
  type ContentStatus,
  type GoldenSlot,
} from '@/lib/db';
import {
  buildQuotaExceededMessage,
  isValidContentStatus,
  isValidDateString,
  isValidGoldenSlot,
  MAX_DAILY_POSTS,
  normalizeDateValue,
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
    poster_brief: row.poster_brief != null ? String(row.poster_brief) : null,
    status: (row.status as ContentStatus) ?? 'idea',
    scheduled_date: normalizeDateValue(row.scheduled_date),
    scheduled_slot: (row.scheduled_slot as GoldenSlot | null) ?? null,
    media_url: row.media_url != null ? String(row.media_url) : null,
    contact_person: row.contact_person != null ? String(row.contact_person) : null,
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

interface PatchContentPayload {
  status?: ContentStatus;
  scheduled_date?: string | null;
  scheduled_slot?: GoldenSlot | null;
  caption_final?: string | null;
  poster_brief?: string | null;
  cta_url?: string | null;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.' },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as PatchContentPayload;

    const existingRows = await sql`
      SELECT * FROM contents WHERE id::text = ${id} LIMIT 1
    `;

    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'Không tìm thấy nội dung cần cập nhật.' }, { status: 404 });
    }

    const existing = normalizeContentRow(existingRows[0] as Record<string, unknown>);

    const nextStatus: ContentStatus = isValidContentStatus(body.status)
      ? body.status
      : existing.status;

    const nextDate: string | null =
      body.scheduled_date === undefined
        ? existing.scheduled_date
        : body.scheduled_date && isValidDateString(body.scheduled_date)
          ? body.scheduled_date
          : null;

    const nextSlot: GoldenSlot | null =
      body.scheduled_slot === undefined
        ? existing.scheduled_slot
        : isValidGoldenSlot(body.scheduled_slot)
          ? body.scheduled_slot
          : null;

    const nextCaption =
      body.caption_final === undefined ? existing.caption_final : body.caption_final;
    const nextBrief =
      body.poster_brief === undefined ? existing.poster_brief : body.poster_brief;
    const nextCtaUrl =
      body.cta_url === undefined ? existing.cta_url : body.cta_url;

    // Kiểm tra hạn mức 3 Post/ngày nếu bài Post chuyển sang trạng thái hoạt động trên ngày đã đầy
    if (existing.type === 'post' && nextStatus !== 'idea' && nextDate) {
      const countRows = await sql`
        SELECT COUNT(*)::int AS count
        FROM contents
        WHERE type = 'post'
          AND status != 'idea'
          AND id::text != ${id}
          AND scheduled_date IS NOT NULL
          AND NULLIF(scheduled_date::text, '')::date = ${nextDate}::date
      `;
      const otherActivePosts = Number((countRows as Array<{ count: number }>)[0]?.count ?? 0);
      if (otherActivePosts >= MAX_DAILY_POSTS) {
        return NextResponse.json(
          {
            error: buildQuotaExceededMessage(nextDate, otherActivePosts),
            code: 'DAILY_POST_LIMIT_REACHED',
          },
          { status: 409 }
        );
      }
    }

    const updatedRows = await sql`
      UPDATE contents
      SET status = ${nextStatus},
          scheduled_date = ${nextDate},
          scheduled_slot = ${nextSlot},
          caption_final = ${nextCaption},
          poster_brief = ${nextBrief},
          cta_url = ${nextCtaUrl}
      WHERE id::text = ${id}
      RETURNING *
    `;

    return NextResponse.json({
      content: normalizeContentRow(updatedRows[0] as Record<string, unknown>),
    });
  } catch (error) {
    console.error('[PATCH /api/contents/[id]] Lỗi cập nhật:', error);
    return NextResponse.json(
      { error: 'Không thể cập nhật nội dung. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
