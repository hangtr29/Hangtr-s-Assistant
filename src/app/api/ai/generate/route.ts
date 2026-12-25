import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { hasDatabaseUrl, sql, type ContentMethod, type ContentType } from '@/lib/db';
import { BDU_ADMISSIONS_URL } from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

interface GenerateRequestBody {
  method?: ContentMethod;
  type?: ContentType;
  title?: string;
  source_text?: string;
  source_url?: string | null;
  cta_url?: string | null;
  faculty_id?: string | number | null;
  contact_person?: string | null;
  reference_caption?: string | null;
}

interface AiGenerateResult {
  caption_final: string;
  poster_brief: string;
  story_text: string;
  cta_suggestion: string;
  styleSamplesUsed: number;
  model: string;
}

interface StyleSampleRow {
  title: string;
  content: string;
  engagement_note: string | null;
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate) as Record<string, unknown>;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Chưa cấu hình GEMINI_API_KEY trên server. Vui lòng thêm biến môi trường GEMINI_API_KEY trong Vercel Settings hoặc .env.local.',
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as GenerateRequestBody;
    const method: ContentMethod = body.method === 'faculty' ? 'faculty' : 'event';
    const type: ContentType = body.type === 'story' ? 'story' : 'post';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const sourceText = typeof body.source_text === 'string' ? body.source_text.trim() : '';
    const sourceUrl = typeof body.source_url === 'string' ? body.source_url.trim() : '';
    const ctaUrl = typeof body.cta_url === 'string' ? body.cta_url.trim() : '';
    const contactPerson =
      typeof body.contact_person === 'string' ? body.contact_person.trim() : '';
    const referenceCaption =
      typeof body.reference_caption === 'string' ? body.reference_caption.trim() : '';
    const facultyId =
      body.faculty_id !== undefined && body.faculty_id !== null && String(body.faculty_id).trim() !== ''
        ? String(body.faculty_id).trim()
        : null;

    if (!sourceText && !title) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tiêu đề hoặc nội dung nguồn để AI biên tập.' },
        { status: 400 }
      );
    }

    // Lấy mẫu văn phong đang bật từ Neon làm few-shot context
    let styleSamples: StyleSampleRow[] = [];
    let facultyName: string | null = null;

    if (hasDatabaseUrl()) {
      try {
        const sampleRows = await sql`
          SELECT title, content, engagement_note
          FROM style_samples
          WHERE is_active = true
          ORDER BY created_at DESC
          LIMIT 5
        `;
        styleSamples = (sampleRows as Record<string, unknown>[]).map((r) => ({
          title: String(r.title ?? ''),
          content: String(r.content ?? ''),
          engagement_note: r.engagement_note != null ? String(r.engagement_note) : null,
        }));

        if (facultyId) {
          const facRows = await sql`
            SELECT name FROM faculties WHERE id::text = ${facultyId} LIMIT 1
          `;
          if (facRows.length > 0) {
            facultyName = String((facRows[0] as Record<string, unknown>).name ?? '');
          }
        }
      } catch (dbErr) {
        console.warn('[POST /api/ai/generate] Bỏ qua lỗi đọc style_samples/faculties:', dbErr);
      }
    }

    const fewShotBlock =
      styleSamples.length > 0
        ? `\n\nCÁC BÀI MẪU VĂN PHONG CHUẨN CỦA FANPAGE BDU (hãy học cách ngắt dòng, dùng icon và giọng điệu tương tự):\n${styleSamples
            .map(
              (sample, idx) =>
                `--- Mẫu ${idx + 1}: ${sample.title} ---\n${sample.content}${
                  sample.engagement_note ? `\n(Ghi chú hiệu quả: ${sample.engagement_note})` : ''
                }`
            )
            .join('\n\n')}`
        : '';

    const systemInstruction = `Bạn là chuyên viên truyền thông phụ trách Fanpage chính thức của Trường Đại học Bình Dương (BDU).
Nhiệm vụ của bạn là biên tập nội dung tiếng Việt chuẩn mực, tinh gọn, cô đọng, thân thiện và phù hợp hình ảnh thương hiệu môi trường giáo dục đại học.

Nguyên tắc biên tập bắt buộc:
1. Caption đăng Fanpage (caption_final):
   - Mở đầu thu hút, rõ trọng tâm ngay 2 dòng đầu.
   - Bố cục thoáng, gạch đầu dòng rõ ràng, chèn biểu tượng (icon) tiết chế, thanh lịch, phù hợp môi trường giáo dục (không lạm dụng emoji rườm rà).
   - Không bịa đặt mốc thời gian, số liệu hay chính sách không có trong nội dung nguồn. Nếu thiếu thông tin quan trọng, đánh dấu gọn dạng [Cập nhật ...].
   - Kết thúc bằng CTA phù hợp + 3-5 hashtag chuẩn BDU (ví dụ: #DaiHocBinhDuong #BDU #TuyenSinhBDU khi liên quan tuyển sinh).
2. Brief thiết kế Poster (poster_brief):
   - Liệt kê ngắn gọn để gửi bộ phận thiết kế: Headline chính, Sub-headline, các ý nội dung bắt buộc phải có trên poster, thông tin liên hệ/CTA, gợi ý bố cục & tông màu thương hiệu BDU.
3. Text Story (story_text):
   - Rất ngắn gọn (2-4 dòng), súc tích để đọc trong 3 giây trên Facebook Story, kèm lời kêu gọi bấm nút "Xem thêm".
4. Gợi ý CTA (cta_suggestion):
   - 1 dòng ngắn gọn gợi ý nút hành động và đường dẫn đích (ưu tiên link CTA người dùng cung cấp, link bài gốc Khoa, hoặc ${BDU_ADMISSIONS_URL} nếu liên quan tuyển sinh).${fewShotBlock}`;

    const methodInstruction =
      method === 'faculty'
        ? `PHƯƠNG THỨC 2 — TỔNG HỢP & KHAI THÁC TỪ FANPAGE KHOA TRỰC THUỘC${
            facultyName ? ` (${facultyName})` : ''
          }:
Hãy đánh giá, tóm tắt thông tin từ bài viết của Khoa để biên tập lại theo góc nhìn Fanpage chính thức của Trường ĐH Bình Dương, đồng thời tạo brief thiết kế poster đầy đủ thông tin và text Story dẫn về bài gốc hoặc trang tuyển sinh.`
        : `PHƯƠNG THỨC 1 — THEO SỰ KIỆN / THÔNG BÁO CHÍNH THỨC:
Hãy biên tập dựa trên thông tin sự kiện/văn bản thông báo từ đầu mối. Nếu có caption tham khảo từ đầu mối, hãy tham chiếu format nhưng tinh gọn lại cho đúng chuẩn Fanpage BDU.`;

    const userPrompt = `${methodInstruction}

- Loại đầu ra ưu tiên: ${type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'}
- Tiêu đề: ${title || '(Chưa có tiêu đề — hãy tự đề xuất tiêu đề gọn trong caption)'}
${facultyName ? `- Khoa / Đơn vị: ${facultyName}\n` : ''}${
      contactPerson ? `- Đầu mối cung cấp: ${contactPerson}\n` : ''
    }${sourceUrl ? `- Link bài gốc / nguồn: ${sourceUrl}\n` : ''}${
      ctaUrl ? `- Link CTA nút "Xem thêm": ${ctaUrl}\n` : ''
    }
--- NỘI DUNG NGUỒN ---
${sourceText || '(Chỉ có tiêu đề)'}
${
  referenceCaption
    ? `\n--- CAPTION THAM KHẢO TỪ ĐẦU MỐI ---\n${referenceCaption}\n`
    : ''
}
Hãy trả về đúng định dạng JSON với 4 trường: caption_final, poster_brief, story_text, cta_suggestion.`;

    const candidateModels = process.env.GEMINI_MODEL?.trim()
      ? [process.env.GEMINI_MODEL.trim()]
      : ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];

    const ai = new GoogleGenAI({ apiKey });

    let response = null;
    let usedModel = candidateModels[0];
    let lastError: unknown = null;

    for (const modelName of candidateModels) {
      try {
        usedModel = modelName;
        response = await ai.models.generateContent({
          model: modelName,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                caption_final: { type: Type.STRING },
                poster_brief: { type: Type.STRING },
                story_text: { type: Type.STRING },
                cta_suggestion: { type: Type.STRING },
              },
              required: ['caption_final', 'poster_brief', 'story_text', 'cta_suggestion'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available')) {
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastError ?? new Error('Không tìm thấy model Gemini khả dụng.');
    }

    const rawText = response.text ?? '';
    if (!rawText) {
      return NextResponse.json(
        { error: 'Gemini không trả về nội dung. Vui lòng thử lại.' },
        { status: 502 }
      );
    }

    const parsed = extractJsonObject(rawText);

    const result: AiGenerateResult = {
      caption_final: String(parsed.caption_final ?? '').trim(),
      poster_brief: String(parsed.poster_brief ?? '').trim(),
      story_text: String(parsed.story_text ?? '').trim(),
      cta_suggestion: String(parsed.cta_suggestion ?? '').trim(),
      styleSamplesUsed: styleSamples.length,
      model: usedModel,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('[POST /api/ai/generate] Lỗi gọi Gemini:', error);
    const message =
      error instanceof Error && error.message
        ? `Không thể biên tập bằng AI: ${error.message}`
        : 'Không thể biên tập bằng AI. Vui lòng kiểm tra GEMINI_API_KEY và thử lại.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
