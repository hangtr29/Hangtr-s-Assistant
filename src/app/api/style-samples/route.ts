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

export async function GET() {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.', samples: [] },
      { status: 503 }
    );
  }

  try {
    const rows = await sql`
      SELECT id, title, content, engagement_note, is_active, created_at
      FROM style_samples
      ORDER BY is_active DESC, created_at DESC
    `;

    const samples = (rows as Record<string, unknown>[]).map(normalizeStyleSample);
    return NextResponse.json({ samples });
  } catch (error) {
    console.error('[GET /api/style-samples] Lỗi truy vấn:', error);
    return NextResponse.json(
      { error: 'Không thể tải kho mẫu văn phong từ Neon.', samples: [] },
      { status: 500 }
    );
  }
}

interface CreateStyleSamplePayload {
  title?: string;
  content?: string;
  engagement_note?: string | null;
  is_active?: boolean;
}

export async function POST(request: NextRequest) {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { error: 'Chưa cấu hình DATABASE_URL cho Neon PostgreSQL.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as CreateStyleSamplePayload;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung mẫu văn phong.' },
        { status: 400 }
      );
    }

    const engagementNote = body.engagement_note?.trim() || null;
    const isActive = body.is_active === undefined ? true : Boolean(body.is_active);

    const inserted = await sql`
      INSERT INTO style_samples (title, content, engagement_note, is_active)
      VALUES (${title}, ${content}, ${engagementNote}, ${isActive})
      RETURNING id, title, content, engagement_note, is_active, created_at
    `;

    return NextResponse.json(
      { sample: normalizeStyleSample(inserted[0] as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/style-samples] Lỗi tạo mẫu:', error);
    return NextResponse.json(
      { error: 'Không thể lưu mẫu văn phong mới vào Neon.' },
      { status: 500 }
    );
  }
}
