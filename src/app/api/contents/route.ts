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
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function GET(request: NextRequest) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.' },
      { status: 503 }
    );
  }

  try {
    await ensureContentColumns();
    const { searchParams } = request.nextUrl;
    const rawDate = searchParams.get('date');
    const rawStatus = searchParams.get('status');
    const rawType = searchParams.get('type');

    const dateFilter = rawDate && isValidDateString(rawDate) ? rawDate : null;
    const statusFilter = rawStatus && isValidContentStatus(rawStatus) ? rawStatus : null;
    const typeFilter = rawType === 'post' || rawType === 'story' ? rawType : null;

    const rows = await sql`
      SELECT *
      FROM contents
      WHERE (${dateFilter}::text IS NULL OR (scheduled_date IS NOT NULL AND NULLIF(scheduled_date::text, '')::date = ${dateFilter}::date))
        AND (${statusFilter}::text IS NULL OR status = ${statusFilter})
        AND (${typeFilter}::text IS NULL OR type = ${typeFilter})
      ORDER BY scheduled_date ASC NULLS LAST, scheduled_slot ASC NULLS LAST, created_at DESC
    `;

    const contents = (rows as Record<string, unknown>[]).map(normalizeContentRow);

    return NextResponse.json({
      contents,
      total: contents.length,
    });
  } catch (error) {
    console.error('[GET /api/contents] Lỗi truy vấn:', error);
    return NextResponse.json(
      { error: 'Không thể lấy danh sách nội dung từ cơ sở dữ liệu.' },
      { status: 500 }
    );
  }
}

interface CreateContentPayload {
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
  media_url?: string | null;
  contact_person?: string | null;
  allowIdeaDraftOnFullDay?: boolean;
}

export async function POST(request: NextRequest) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.' },
      { status: 503 }
    );
  }

  try {
    await ensureContentColumns();
    const body = (await request.json()) as CreateContentPayload;
    const title = typeof body.title === 'string' ? body.title.trim() : '';

    if (!title) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tiêu đề nội dung.' },
        { status: 400 }
      );
    }

    const type: ContentType = body.type === 'story' ? 'story' : 'post';
    const method: ContentMethod = body.method === 'faculty' ? 'faculty' : 'event';
    const scheduledDate =
      typeof body.scheduled_date === 'string' && isValidDateString(body.scheduled_date)
        ? body.scheduled_date
        : null;
    const scheduledSlot: GoldenSlot | null = isValidGoldenSlot(body.scheduled_slot)
      ? body.scheduled_slot
      : null;

    const defaultStatus: ContentStatus = scheduledDate ? 'scheduled' : 'idea';
    const status: ContentStatus = isValidContentStatus(body.status) ? body.status : defaultStatus;

    let warning = false;
    let warningMessage: string | null = null;

    // Quy tắc nghiệp vụ BDU: tối đa 3 Bài viết (Post)/ngày (không tính 'idea')
    if (type === 'post' && scheduledDate) {
      const countRows = await sql`
        SELECT COUNT(*)::int AS count
        FROM contents
        WHERE type = 'post'
          AND status != 'idea'
          AND scheduled_date IS NOT NULL
          AND NULLIF(scheduled_date::text, '')::date = ${scheduledDate}::date
      `;

      const existingPostCount = Number((countRows as Array<{ count: number }>)[0]?.count ?? 0);

      if (existingPostCount >= MAX_DAILY_POSTS) {
        if (status !== 'idea') {
          return NextResponse.json(
            {
              error: buildQuotaExceededMessage(scheduledDate, existingPostCount),
              code: 'DAILY_POST_LIMIT_REACHED',
              currentCount: existingPostCount,
              maxPosts: MAX_DAILY_POSTS,
            },
            { status: 409 }
          );
        }

        warning = true;
        warningMessage = `Đã lưu nháp Ý tưởng cho ngày ${scheduledDate}. Lưu ý: ngày này đã đủ ${existingPostCount}/${MAX_DAILY_POSTS} Post chính thức.`;
      }
    }

    const facultyId =
      body.faculty_id !== undefined &&
      body.faculty_id !== null &&
      String(body.faculty_id).trim() !== ''
        ? body.faculty_id
        : null;
    const sourceText = body.source_text?.trim() || null;
    const sourceUrl = body.source_url?.trim() || null;
    const ctaUrl = body.cta_url?.trim() || null;
    const captionFinal = body.caption_final?.trim() || null;
    const posterBrief = normalizeTextField(body.poster_brief);
    const storyText = normalizeTextField(body.story_text);
    const ctaSuggestion = normalizeTextField(body.cta_suggestion);
    const captionOptionsJson =
      Array.isArray(body.caption_options) && body.caption_options.length > 0
        ? JSON.stringify(body.caption_options)
        : null;
    const editorialReviewJson =
      body.editorial_review && typeof body.editorial_review === 'object'
        ? JSON.stringify(body.editorial_review)
        : null;
    const referenceCaption = body.reference_caption?.trim() || null;
    const mediaUrl = body.media_url?.trim() || null;
    const contactPerson = body.contact_person?.trim() || null;

    const insertedRows = await sql`
      INSERT INTO contents (
        title,
        type,
        method,
        faculty_id,
        source_text,
        source_url,
        cta_url,
        caption_final,
        poster_brief,
        story_text,
        cta_suggestion,
        caption_options,
        editorial_review,
        reference_caption,
        status,
        scheduled_date,
        scheduled_slot,
        media_url,
        contact_person
      )
      VALUES (
        ${title},
        ${type},
        ${method},
        ${facultyId},
        ${sourceText},
        ${sourceUrl},
        ${ctaUrl},
        ${captionFinal},
        ${posterBrief},
        ${storyText},
        ${ctaSuggestion},
        ${captionOptionsJson}::jsonb,
        ${editorialReviewJson}::jsonb,
        ${referenceCaption},
        ${status},
        ${scheduledDate},
        ${scheduledSlot},
        ${mediaUrl},
        ${contactPerson}
      )
      RETURNING *
    `;

    const created = normalizeContentRow(insertedRows[0] as Record<string, unknown>);

    return NextResponse.json(
      {
        content: created,
        warning,
        warningMessage,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/contents] Lỗi tạo nội dung:', error);
    return NextResponse.json(
      { error: 'Không thể lưu nội dung mới. Vui lòng kiểm tra lại dữ liệu và thử lại.' },
      { status: 500 }
    );
  }
}
