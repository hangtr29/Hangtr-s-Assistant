import { NextRequest, NextResponse } from 'next/server';
import { hasDatabaseUrl, sql, type StyleSample } from '@/lib/db';

export const dynamic = 'force-dynamic';

function normalizeStyleSample(r: Record<string, unknown>): StyleSample {
  return {
    id: r.id as StyleSample['id'],
    title: String(r.title ?? ''),
    content: String(r.content ?? ''),
    engagement_note: r.engagement_note != null ? String(r.engagement_note) : null,
    is_active: Boolean(r.is_active),
    created_at: r.created_at
      ? new Date(String(r.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

interface PatchStyleSamplePayload {
  title?: string;
  content?: string;
  engagement_note?: string | null;
  is_active?: boolean;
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
    const body = (await request.json()) as PatchStyleSamplePayload;

    const existingRows = await sql`
      SELECT id, title, content, engagement_note, is_active, created_at
      FROM style_samples
      WHERE id::text = ${id}
      LIMIT 1
    `;

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy mẫu văn phong cần cập nhật.' },
        { status: 404 }
      );
    }

    const existing = normalizeStyleSample(existingRows[0] as Record<string, unknown>);

    const nextTitle =
      typeof body.title === 'string' && body.title.trim().length > 0
        ? body.title.trim()
        : existing.title;
    const nextContent =
      typeof body.content === 'string' && body.content.trim().length > 0
        ? body.content.trim()
        : existing.content;
    const nextNote =
      body.engagement_note === undefined
        ? existing.engagement_note
        : body.engagement_note?.trim() || null;
    const nextActive =
      body.is_active === undefined ? existing.is_active : Boolean(body.is_active);

    const updatedRows = await sql`
      UPDATE style_samples
      SET title = ${nextTitle},
          content = ${nextContent},
          engagement_note = ${nextNote},
          is_active = ${nextActive}
      WHERE id::text = ${id}
      RETURNING id, title, content, engagement_note, is_active, created_at
    `;

    return NextResponse.json({
      sample: normalizeStyleSample(updatedRows[0] as Record<string, unknown>),
    });
  } catch (error) {
    console.error('[PATCH /api/style-samples/[id]] Lỗi cập nhật:', error);
    return NextResponse.json(
      { error: 'Không thể cập nhật mẫu văn phong trên Neon.' },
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
      DELETE FROM style_samples
      WHERE id::text = ${id}
      RETURNING id
    `;

    if (deletedRows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy mẫu văn phong cần xóa.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error('[DELETE /api/style-samples/[id]] Lỗi xóa:', error);
    return NextResponse.json(
      { error: 'Không thể xóa mẫu văn phong trên Neon.' },
      { status: 500 }
    );
  }
}
