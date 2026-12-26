import { NextRequest, NextResponse } from 'next/server';
import {
  ensureContentColumns,
  hasDatabaseUrl,
  normalizeTextField,
  sql,
  type Content,
  type ContentCaptionOption,
  type ContentEditorialReview,
  type ContentMethod,
  type ContentStatus,
  type ContentType,
  type GoldenSlot,
} from '@/lib/db';
import {
  buildQuotaExceededMessage,
  isValidContentPriority,
  isValidContentStatus,
  isValidDateString,
  isValidGoldenSlot,
  MAX_DAILY_POSTS,
  normalizeDateValue,
} from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

function parseJsonField<T>(val: unknown): T | null {
  if (val == null) return null;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return null;
    }
  }
  if (typeof val === 'object') return val as T;
  return null;
}

function normalizeContentRow(row: Record<string, unknown>): Content {
  return {
    id: row.id as Content['id'],
    title: String(row.title ?? ''),
    type: (row.type === 'story' ? 'story' : 'post') as ContentType,
    method: (row.method === 'faculty' ? 'faculty' : 'event') as ContentMethod,
    faculty_id: (row.faculty_id as Content['faculty_id']) ?? null,
    source_text: row.source_text != null ? String(row.source_text) : null,
    source_url: row.source_url != null ? String(row.source_url) : null,
    cta_url: row.cta_url != null ? String(row.cta_url) : null,
    caption_final: row.caption_final != null ? String(row.caption_final) : null,
    poster_brief: normalizeTextField(row.poster_brief),
    story_text: normalizeTextField(row.story_text),
    cta_suggestion: normalizeTextField(row.cta_suggestion),
    caption_options: parseJsonField<ContentCaptionOption[]>(row.caption_options),
    editorial_review: parseJsonField<ContentEditorialReview>(row.editorial_review),
    reference_caption: normalizeTextField(row.reference_caption),
    status: (row.status as ContentStatus) ?? 'idea',
    scheduled_date: normalizeDateValue(row.scheduled_date),
    scheduled_slot: (row.scheduled_slot as GoldenSlot | null) ?? null,
    media_url: row.media_url != null ? String(row.media_url) : null,
    contact_person: row.contact_person != null ? String(row.contact_person) : null,
    priority: isValidContentPriority(row.priority) ? row.priority : 'normal',
    reminder_at: row.reminder_at ? new Date(String(row.reminder_at)).toISOString() : null,
    deadline_at: row.deadline_at ? new Date(String(row.deadline_at)).toISOString() : null,
    reminder_note: row.reminder_note != null ? String(row.reminder_note) : null,
    created_at: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

interface PatchContentPayload {
  title?: string;
  type?: ContentType;
  method?: ContentMethod;
  faculty_id?: string | number | null;
  source_text?: string | null;
  source_url?: string | null;
  cta_url?: string | null;
  caption_final?: string | null;
  poster_brief?: unknown;
  story_text?: unknown;
  cta_suggestion?: unknown;
  caption_options?: ContentCaptionOption[] | null;
  editorial_review?: ContentEditorialReview | null;
  reference_caption?: string | null;
  status?: ContentStatus;
  scheduled_date?: string | null;
  scheduled_slot?: GoldenSlot | null;
  contact_person?: string | null;
  media_url?: string | null;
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
    await ensureContentColumns();
    const { id } = await context.params;
    const body = (await request.json()) as PatchContentPayload;

    const existingRows = await sql`
      SELECT * FROM contents WHERE id::text = ${id} LIMIT 1
    `;

    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'Không tìm thấy nội dung cần cập nhật.' }, { status: 404 });
    }

    const existing = normalizeContentRow(existingRows[0] as Record<string, unknown>);

    const nextTitle =
      typeof body.title === 'string' && body.title.trim().length > 0
        ? body.title.trim()
        : existing.title;

    const nextType: ContentType =
      body.type === 'post' || body.type === 'story' ? body.type : existing.type;

    const nextMethod: ContentMethod =
      body.method === 'event' || body.method === 'faculty' ? body.method : existing.method;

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

    const nextFacultyId =
      body.faculty_id === undefined
        ? existing.faculty_id
        : body.faculty_id !== null && String(body.faculty_id).trim() !== ''
          ? body.faculty_id
          : null;

    const nextSourceText =
      body.source_text === undefined ? existing.source_text : body.source_text?.trim() || null;
    const nextSourceUrl =
      body.source_url === undefined ? existing.source_url : body.source_url?.trim() || null;
    const nextCtaUrl =
      body.cta_url === undefined ? existing.cta_url : body.cta_url?.trim() || null;
    const nextCaption =
      body.caption_final === undefined ? existing.caption_final : body.caption_final?.trim() || null;
    const nextBrief =
      body.poster_brief === undefined ? existing.poster_brief : normalizeTextField(body.poster_brief);
    const nextStoryText =
      body.story_text === undefined ? existing.story_text ?? null : normalizeTextField(body.story_text);
    const nextCtaSuggestion =
      body.cta_suggestion === undefined
        ? existing.cta_suggestion ?? null
        : normalizeTextField(body.cta_suggestion);
    const nextCaptionOptions =
      body.caption_options === undefined ? existing.caption_options ?? null : body.caption_options;
    const nextEditorialReview =
      body.editorial_review === undefined ? existing.editorial_review ?? null : body.editorial_review;
    const nextReferenceCaption =
      body.reference_caption === undefined
        ? existing.reference_caption ?? null
        : body.reference_caption?.trim() || null;
    const nextContact =
      body.contact_person === undefined
        ? existing.contact_person
        : body.contact_person?.trim() || null;
    const nextMediaUrl =
      body.media_url === undefined ? existing.media_url : body.media_url?.trim() || null;

    const nextCaptionOptionsJson =
      Array.isArray(nextCaptionOptions) && nextCaptionOptions.length > 0
        ? JSON.stringify(nextCaptionOptions)
        : null;
    const nextEditorialReviewJson =
      nextEditorialReview && typeof nextEditorialReview === 'object'
        ? JSON.stringify(nextEditorialReview)
        : null;

    // Kiểm tra hạn mức 3 Post/ngày nếu là bài Post ở trạng thái hoạt động có ngày đăng
    if (nextType === 'post' && nextStatus !== 'idea' && nextDate) {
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
      SET title = ${nextTitle},
          type = ${nextType},
          method = ${nextMethod},
          faculty_id = ${nextFacultyId},
          source_text = ${nextSourceText},
          source_url = ${nextSourceUrl},
          cta_url = ${nextCtaUrl},
          caption_final = ${nextCaption},
          poster_brief = ${nextBrief},
          story_text = ${nextStoryText},
          cta_suggestion = ${nextCtaSuggestion},
          caption_options = ${nextCaptionOptionsJson}::jsonb,
          editorial_review = ${nextEditorialReviewJson}::jsonb,
          reference_caption = ${nextReferenceCaption},
          status = ${nextStatus},
          scheduled_date = ${nextDate},
          scheduled_slot = ${nextSlot},
          contact_person = ${nextContact},
          media_url = ${nextMediaUrl}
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

export async function DELETE(
  _request: NextRequest,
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
    const deletedRows = await sql`
      DELETE FROM contents
      WHERE id::text = ${id}
      RETURNING id
    `;

    if (deletedRows.length === 0) {
      return NextResponse.json({ error: 'Không tìm thấy nội dung cần xóa.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error('[DELETE /api/contents/[id]] Lỗi xóa:', error);
    return NextResponse.json(
      { error: 'Không thể xóa nội dung. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
