import { NextRequest, NextResponse } from 'next/server';
import { hasDatabaseUrl, sql, type Faculty } from '@/lib/db';

export const dynamic = 'force-dynamic';

function normalizeFacultyRow(r: Record<string, unknown>): Faculty {
  return {
    id: r.id as Faculty['id'],
    name: String(r.name ?? ''),
    fanpage_url: r.fanpage_url != null ? String(r.fanpage_url) : null,
    contact_name: r.contact_name != null ? String(r.contact_name) : null,
    contact_phone: r.contact_phone != null ? String(r.contact_phone) : null,
    last_checked_at: r.last_checked_at ? new Date(String(r.last_checked_at)).toISOString() : null,
    notes: r.notes != null ? String(r.notes) : null,
    created_at: r.created_at
      ? new Date(String(r.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

interface PatchFacultyPayload {
  name?: string;
  fanpage_url?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
  markChecked?: boolean;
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
    const body = (await request.json()) as PatchFacultyPayload;

    const existingRows = await sql`
      SELECT id, name, fanpage_url, contact_name, contact_phone, last_checked_at, notes, created_at
      FROM faculties
      WHERE id::text = ${id}
      LIMIT 1
    `;

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy Khoa / Đơn vị cần cập nhật.' },
        { status: 404 }
      );
    }

    const existing = normalizeFacultyRow(existingRows[0] as Record<string, unknown>);

    const nextName =
      typeof body.name === 'string' && body.name.trim().length > 0
        ? body.name.trim()
        : existing.name;
    const nextFanpageUrl =
      body.fanpage_url === undefined ? existing.fanpage_url : body.fanpage_url?.trim() || null;
    const nextContactName =
      body.contact_name === undefined ? existing.contact_name : body.contact_name?.trim() || null;
    const nextContactPhone =
      body.contact_phone === undefined ? existing.contact_phone : body.contact_phone?.trim() || null;
    const nextNotes =
      body.notes === undefined ? existing.notes : body.notes?.trim() || null;
    const nextLastChecked = body.markChecked
      ? new Date().toISOString()
      : existing.last_checked_at;

    const updatedRows = await sql`
      UPDATE faculties
      SET name = ${nextName},
          fanpage_url = ${nextFanpageUrl},
          contact_name = ${nextContactName},
          contact_phone = ${nextContactPhone},
          notes = ${nextNotes},
          last_checked_at = ${nextLastChecked}
      WHERE id::text = ${id}
      RETURNING id, name, fanpage_url, contact_name, contact_phone, last_checked_at, notes, created_at
    `;

    return NextResponse.json({
      faculty: normalizeFacultyRow(updatedRows[0] as Record<string, unknown>),
    });
  } catch (error) {
    console.error('[PATCH /api/faculties/[id]] Lỗi cập nhật:', error);
    return NextResponse.json(
      { error: 'Không thể cập nhật thông tin Khoa trên Neon.' },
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
      DELETE FROM faculties
      WHERE id::text = ${id}
      RETURNING id
    `;

    if (deletedRows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy Khoa / Đơn vị cần xóa.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error('[DELETE /api/faculties/[id]] Lỗi xóa:', error);
    return NextResponse.json(
      { error: 'Không thể xóa Khoa (có thể đang được gắn với nội dung).' },
      { status: 500 }
    );
  }
}
