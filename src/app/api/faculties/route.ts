import { NextResponse } from 'next/server';
import { hasDatabaseUrl, sql, type Faculty } from '@/lib/db';

export const dynamic = 'force-dynamic';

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

    const faculties: Faculty[] = (rows as Record<string, unknown>[]).map((r) => ({
      id: r.id as Faculty['id'],
      name: String(r.name ?? ''),
      fanpage_url: r.fanpage_url != null ? String(r.fanpage_url) : null,
      contact_name: r.contact_name != null ? String(r.contact_name) : null,
      contact_phone: r.contact_phone != null ? String(r.contact_phone) : null,
      last_checked_at: r.last_checked_at ? new Date(String(r.last_checked_at)).toISOString() : null,
      notes: r.notes != null ? String(r.notes) : null,
      created_at: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
    }));

    return NextResponse.json({ faculties });
  } catch (error) {
    console.error('[GET /api/faculties] Lỗi truy vấn:', error);
    return NextResponse.json(
      { error: 'Không thể tải danh sách Khoa từ Neon.', faculties: [] },
      { status: 500 }
    );
  }
}
