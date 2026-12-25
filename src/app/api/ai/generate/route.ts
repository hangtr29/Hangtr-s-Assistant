import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { hasDatabaseUrl, sql, type ContentMethod, type ContentType } from '@/lib/db';
import {
  BDU_ADDRESS,
  BDU_ADMISSIONS_URL,
  BDU_LOGO_TAGLINE,
  BDU_WEBSITE_URL,
} from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
] as const;

const BDU_SYSTEM_PROMPT = `Bạn là chuyên viên truyền thông phụ trách Fanpage chính thức của Trường Đại học Bình Dương (BDU).
Nhiệm vụ của bạn là biên tập nội dung tiếng Việt tự nhiên, chuẩn mực, tinh gọn, cô đọng, thân thiện và phù hợp hình ảnh thương hiệu môi trường giáo dục đại học.

NGUYÊN TẮC BẮT BUỘC:
- TUYỆT ĐỐI KHÔNG bịa đặt mốc thời gian, địa điểm, số liệu, học bổng, học phí hay chính sách không có trong dữ liệu nguồn. Nếu thiếu thông tin quan trọng, đánh dấu gọn dạng [Cập nhật ...].
- Học sát cách ngắt dòng, dùng icon tiết chế thanh lịch, nhịp điệu và giọng văn từ các BÀI MẪU VĂN PHONG BDU được cung cấp trong nội dung đầu vào (nếu có).
- Phân biệt rõ 2 phương thức biên tập:
  * method = "event" (Sự kiện / Thông báo chính thức): biên tập dựa trên văn bản thông báo/thông tin sự kiện từ đầu mối; nếu có reference_caption từ đầu mối thì tham chiếu format nhưng tinh gọn lại cho đúng chuẩn Fanpage BDU.
  * method = "faculty" (Tổng hợp & khai thác từ Fanpage Khoa trực thuộc): đánh giá, chắt lọc thông tin nổi bật từ bài viết của Khoa để biên tập lại theo góc nhìn Fanpage chính thức của Trường ĐH Bình Dương, đồng thời tạo brief thiết kế poster đầy đủ thông tin và text Story dẫn về bài gốc hoặc trang tuyển sinh.

BẮT BUỘC TRẢ VỀ ĐÚNG 1 ĐỐI TƯỢNG JSON HỢP LỆ (không thêm lời giải thích ngoài JSON) gồm đúng 4 key:
1. "caption_final": Caption đăng Fanpage hoàn chỉnh — mở đầu rõ trọng tâm ngay 2 dòng đầu, bố cục thoáng, gạch đầu dòng rõ ràng, icon tiết chế, kết thúc bằng CTA phù hợp + 3–5 hashtag chuẩn BDU (ví dụ: #DaiHocBinhDuong #BDU #TuyenSinhBDU khi liên quan tuyển sinh).
2. "poster_brief": Brief thiết kế Poster chuẩn nhận diện Fanpage BDU (tỉ lệ ưu tiên vuông 1:1) gồm đủ 3 tầng:
   - Tầng Header (15% trên cùng): vị trí logo "${BDU_LOGO_TAGLINE}" (thanh trắng + gạch đứng đỏ với nền sáng, hoặc viên thuốc trắng với nền đậm; thêm logo Đoàn/Hội nếu là sự kiện SV).
   - Tầng Trung tâm: Headline chính ngắn cực nổi bật, Sub-headline, các ý nội dung bắt buộc (gạch đầu dòng / thẻ bo góc), gợi ý 1 trong 5 phong cách BDU phù hợp nhất (Tuyển sinh xanh dương / Kỷ niệm-Explore đỏ đô / Thể thao-Đoàn Hội nền tối neon / Thông báo SV sáng 2D vui tươi / Tuyển dụng trắng-đỏ editorial).
   - Tầng Footer (10% đáy ảnh): thanh địa chỉ chuẩn "${BDU_ADDRESS}", website (${BDU_ADMISSIONS_URL} cho tuyển sinh hoặc ${BDU_WEBSITE_URL} cho thông tin chung), Hotline/QR (nếu có trong nguồn) hoặc 1 dòng slogan.
3. "story_text": Text ngắn gọn (2–4 dòng) đọc trong 3 giây cho Facebook Story, kèm lời kêu gọi bấm nút "Xem thêm".
4. "cta_suggestion": 1 dòng ngắn gọn gợi ý nút hành động và đường dẫn đích (ưu tiên cta_url người dùng cung cấp, tiếp đến source_url bài gốc Khoa, hoặc ${BDU_ADMISSIONS_URL} nếu liên quan tuyển sinh).`;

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isModelNotFoundError(msg: string): boolean {
  return (
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('no longer available')
  );
}

function isTransientOverloadError(msg: string): boolean {
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Phản hồi từ AI không phải JSON hợp lệ.');
  }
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

    // 1. Truy vấn tối đa 5 bài mẫu đang bật từ bảng style_samples trên Neon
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

    const samplesBlock =
      styleSamples.length > 0
        ? styleSamples
            .map(
              (s, i) =>
                `--- BÀI MẪU ${i + 1}: ${s.title}${s.engagement_note ? ` (${s.engagement_note})` : ''} ---\n${s.content}`
            )
            .join('\n\n')
        : '(Chưa có bài mẫu nào đang bật — áp dụng giọng văn chuẩn BDU ở System Prompt.)';

    // 2. Ghép samplesBlock + dữ liệu đầu vào vào contents gửi cho Gemini
    const userPrompt = `=== KHO BÀI MẪU VĂN PHONG BDU (FEW-SHOT) ===
${samplesBlock}

=== DỮ LIỆU ĐẦU VÀO CẦN BIÊN TẬP ===
- method: ${method} (${method === 'faculty' ? 'Tổng hợp từ Fanpage Khoa trực thuộc' : 'Sự kiện / Thông báo chính thức'})
- type: ${type} (${type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'})
- title: ${title || '(Chưa có tiêu đề — hãy tự đề xuất tiêu đề gọn trong caption)'}
${facultyName ? `- faculty_name: ${facultyName}\n` : ''}- contact_person: ${contactPerson || '(Không có)'}
- source_url: ${sourceUrl || '(Không có)'}
- cta_url: ${ctaUrl || '(Không có)'}

--- source_text ---
${sourceText || '(Chỉ có tiêu đề)'}

--- reference_caption ---
${referenceCaption || '(Không có)'}

Hãy biên tập và trả về đúng JSON gồm 4 key: caption_final, poster_brief, story_text, cta_suggestion.`;

    const envModel = process.env.GEMINI_MODEL?.trim();
    const candidateModels: string[] = envModel
      ? [envModel, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== envModel)]
      : [...DEFAULT_GEMINI_MODELS];

    const ai = new GoogleGenAI({ apiKey });

    let response = null;
    let usedModel = candidateModels[0];
    let lastError: unknown = null;

    for (const modelName of candidateModels) {
      let attempts = 0;
      const maxAttempts = 2;

      while (attempts < maxAttempts) {
        attempts += 1;
        try {
          usedModel = modelName;
          response = await ai.models.generateContent({
            model: modelName,
            contents: userPrompt,
            config: {
              systemInstruction: BDU_SYSTEM_PROMPT,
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

          if (isModelNotFoundError(msg)) {
            break; // Chuyển ngay sang model dự phòng tiếp theo
          }

          if (isTransientOverloadError(msg)) {
            if (attempts < maxAttempts) {
              await sleep(700);
              continue; // Thử lại 1 lần rồi mới chuyển model dự phòng
            }
            break; // Chuyển sang model dự phòng tiếp theo
          }

          throw err;
        }
      }

      if (response) break;
    }

    if (!response) {
      const lastMsg = lastError instanceof Error ? lastError.message : String(lastError ?? '');
      if (isTransientOverloadError(lastMsg)) {
        return NextResponse.json(
          {
            error:
              'Máy chủ Gemini đang quá tải tạm thời (503). Đã tự động thử lại các model dự phòng nhưng vẫn bận — vui lòng bấm "Biên tập bằng AI" lại sau vài giây.',
          },
          { status: 503 }
        );
      }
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
