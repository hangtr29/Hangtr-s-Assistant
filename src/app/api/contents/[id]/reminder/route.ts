import { NextRequest, NextResponse } from 'next/server';
import {
  ensureReminderColumns,
  hasDatabaseUrl,
  normalizeTextField,
  sql,
  type Content,
  type ContentMethod,
  type ContentPriority,
  type ContentStatus,
  type ContentType,
  type GoldenSlot,
} from '@/lib/db';
import { isValidContentPriority, normalizeDateValue } from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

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

interface PatchReminderPayload {
  priority?: ContentPriority;
  reminder_at?: string | null;
  deadline_at?: string | null;
  notes?: string | null;
  reminder_note?: string | null;
  dismissReminder?: boolean;
}

function parseIsoOrNull(val: unknown): string | null {
  if (val === null || val === '') return null;
  if (typeof val !== 'string') return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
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
    await ensureReminderColumns();
    const { id } = await context.params;
    const body = (await request.json()) as PatchReminderPayload;

    const existingRows = await sql`
      SELECT * FROM contents WHERE id::text = ${id} LIMIT 1
    `;

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài viết cần đặt nhắc hẹn.' },
        { status: 404 }
      );
    }

    const existing = normalizeContentRow(existingRows[0] as Record<string, unknown>);

    const nextPriority: ContentPriority = isValidContentPriority(body.priority)
      ? body.priority
      : existing.priority ?? 'normal';

    const nextReminderAt = body.dismissReminder
      ? null
      : body.reminder_at === undefined
        ? existing.reminder_at ?? null
        : parseIsoOrNull(body.reminder_at);

    const nextDeadlineAt =
      body.deadline_at === undefined
        ? existing.deadline_at ?? null
        : parseIsoOrNull(body.deadline_at);

    const rawNote = body.reminder_note !== undefined ? body.reminder_note : body.notes;
    const nextReminderNote =
      rawNote === undefined ? existing.reminder_note ?? null : rawNote?.trim() || null;

    const updatedRows = await sql`
      UPDATE contents
      SET priority = ${nextPriority},
          reminder_at = ${nextReminderAt},
          deadline_at = ${nextDeadlineAt},
          reminder_note = ${nextReminderNote}
      WHERE id::text = ${id}
      RETURNING *
    `;

    return NextResponse.json({
      content: normalizeContentRow(updatedRows[0] as Record<string, unknown>),
    });
  } catch (error) {
    console.error('[PATCH /api/contents/[id]/reminder] Lỗi cập nhật nhắc hẹn:', error);
    return NextResponse.json(
      { error: 'Không thể lưu nhắc hẹn trên Neon. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
