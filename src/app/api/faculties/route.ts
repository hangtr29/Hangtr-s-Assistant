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

export async function GET() {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.', faculties: [] },
      { status: 503 }
    );
  }

  try {
    const rows = await sql`
      SELECT id, name, fanpage_url, contact_name, contact_phone, last_checked_at, notes, created_at
      FROM faculties
      ORDER BY name ASC
    `;

    const faculties = (rows as Record<string, unknown>[]).map(normalizeFacultyRow);

    return NextResponse.json({ faculties });
  } catch (error) {
    console.error('[GET /api/faculties] Lỗi truy vấn:', error);
    return NextResponse.json(
      { error: 'Không thể tải danh sách Khoa từ Neon.', faculties: [] },
      { status: 500 }
    );
  }
}

interface CreateFacultyPayload {
  name?: string;
  fanpage_url?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
}

export async function POST(request: NextRequest) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as CreateFacultyPayload;
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!name) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tên Khoa / Đơn vị.' },
        { status: 400 }
      );
    }

    const fanpageUrl = body.fanpage_url?.trim() || null;
    const contactName = body.contact_name?.trim() || null;
    const contactPhone = body.contact_phone?.trim() || null;
    const notes = body.notes?.trim() || null;

    const inserted = await sql`
      INSERT INTO faculties (name, fanpage_url, contact_name, contact_phone, notes)
      VALUES (${name}, ${fanpageUrl}, ${contactName}, ${contactPhone}, ${notes})
      RETURNING id, name, fanpage_url, contact_name, contact_phone, last_checked_at, notes, created_at
    `;

    return NextResponse.json(
      { faculty: normalizeFacultyRow(inserted[0] as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/faculties] Lỗi tạo Khoa:', error);
    return NextResponse.json(
      { error: 'Không thể thêm Fanpage Khoa mới vào Neon.' },
      { status: 500 }
    );
  }
}
