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

const BDU_SYSTEM_PROMPT = `Bạn là Trưởng nhóm biên tập Fanpage chính thức của Trường Đại học Bình Dương (BDU).
Nhiệm vụ của bạn là RÀ SOÁT CÂU TỪ, RÚT Ý CHÍNH và BIÊN TẬP nội dung tiếng Việt theo đúng chuẩn báo chí – đại học của Fanpage BDU: tinh gọn, mạch lạc, sang trọng, tự nhiên, không sáo rỗng.

QUY CHUẨN BIÊN TẬP THỰC CHIẾN CỦA FANPAGE BDU (BẮT BUỘC TUÂN THỦ):
1. Tiêu đề:
   - Mở đầu bằng Tag chuyên mục phù hợp trong ngoặc vuông: [BDU PARTNERS] (đối tác/doanh nghiệp), [BDU NEWS] (tin tức/sự kiện Trường), [BDU STUDENTS] (hoạt động sinh viên/CLB), [BDU ADMISSIONS] (tuyển sinh/khóa học), [BDU EXPLORE] (ngày lễ/kiến thức), [BDU NOTICE] (thông báo).
   - Nếu là bài hợp tác/tri ân doanh nghiệp, ưu tiên cấu trúc "BDU x [Tên đối tác]: [Con số / Dấu ấn nổi bật nhất]".
   - Tiêu đề KHÔNG dùng emoji rườm rà, bỏ các vế hô khẩu hiệu sáo rỗng ở đuôi.
2. Rà soát & chuẩn hóa câu từ (NGUYÊN TẮC VÀNG: "TINH GỌN CÂU CHỮ — KHÔNG BỎ SÓT Ý"):
   - Sửa từ khẩu ngữ/vay mượn thiếu trang trọng (VD: "xoay tour" -> "luân chuyển").
   - Bỏ viết hoa lạm dụng kiểu công văn (VD: "Thực tập tốt nghiệp" -> "thực tập tốt nghiệp", "Quý doanh nghiệp" -> "quý doanh nghiệp", "Giảng viên" -> "giảng viên").
   - Bỏ số 0 đứng trước kiểu hành chính trong văn xuôi (VD: "03 tháng" -> "3 tháng", "05 ngày/tuần" -> "5 ngày/tuần").
   - CHỈ cắt từ thừa, cụm từ rườm rà hoặc lặp tên Trường/Khoa/Công ty nhiều lần trong cùng một đoạn — TUYỆT ĐỐI KHÔNG ĐƯỢC XÓA MẤT CÁC MẠCH Ý QUAN TRỌNG CỦA BÀI GỐC.
   - BẮT BUỘC GIỮ ĐỦ 5 PHẦN (nếu bài gốc có):
     (a) Mở bài / lời tri ân mở đầu gọn chắc;
     (b) Đầy đủ số liệu, mốc thời gian, điểm nhấn / mô hình chính;
     (c) Ý nghĩa / minh chứng gắn với định hướng đào tạo của BDU;
     (d) Lời cảm ơn đối tác / quý doanh nghiệp / cá nhân VÀ câu kết / cam kết / khẩu hiệu thương hiệu (TUYỆT ĐỐI KHÔNG LƯỢC BỎ đoạn cảm ơn & lời kết — hãy cô đọng lại thành 1–2 câu trọng tâm, chân thành);
     (e) Dòng Credit tác giả/ảnh ("Bài viết: ...", "Ảnh: ...") và bộ hashtag phù hợp.
3. TUYỆT ĐỐI KHÔNG bịa đặt mốc thời gian, địa điểm, số liệu, học bổng, học phí hay chính sách không có trong dữ liệu nguồn. Nếu thiếu thông tin quan trọng, ghi vào "missing_checks" và đánh dấu gọn dạng [Cập nhật ...].
4. Học sát cách ngắt đoạn và giọng điệu từ các BÀI MẪU VĂN PHONG BDU được cung cấp (nếu có).
5. Phân biệt rõ 2 phương thức:
   - method = "event" (Sự kiện / Thông báo chính thức): biên tập trực diện theo văn bản thông báo/sự kiện; nếu có reference_caption thì tham chiếu format nhưng tinh gọn theo chuẩn BDU.
   - method = "faculty" (Khai thác từ Fanpage Khoa trực thuộc): chuyển góc nhìn từ Fanpage Khoa sang Fanpage chính thức Trường ĐH Bình Dương, rà soát kỹ lỗi diễn đạt/hành chính của Khoa, giữ đúng credit Khoa/tác giả nếu có.

BẮT BUỘC TRẢ VỀ ĐÚNG 1 ĐỐI TƯỢNG JSON HỢP LỆ (không thêm text ngoài JSON) gồm các key sau:
1. "editorial_review": đối tượng rà soát nhanh gồm:
   - "key_points": mảng 3–4 ý cốt lõi nhất rút từ bài nguồn (mỗi ý 1 câu ngắn).
   - "wording_fixes": mảng 2–5 điểm câu từ/lỗi viết hoa/số hành chính/đoạn lặp đã phát hiện & chỉnh sửa (dạng "A -> B" hoặc nhận xét ngắn gọn).
   - "missing_checks": mảng các thông tin còn thiếu cần kiểm tra (VD: "Chưa có dòng Credit tác giả", "Chưa có link đăng ký") — trả mảng rỗng [] nếu đã đủ.
2. "caption_options": mảng ĐÚNG 3 phiên bản caption để người dùng chọn 1 chạm:
   - Option 1 (id: "standard", label: "Chuẩn Fanpage BDU"): Đúng chuẩn báo chí – đại học BDU: có tag [BDU ...], KHÔNG dùng emoji rườm rà, câu từ sạch mượt; GIỮ ĐỦ mọi ý quan trọng của bài gốc (bao gồm cả lời cảm ơn đối tác, câu kết/cam kết, khẩu hiệu, credit và hashtag) nhưng diễn đạt cô đọng, trọng tâm.
   - Option 2 (id: "concise", label: "Siêu tinh gọn"): Rất ngắn gọn (đọc nhanh 10 giây), ưu tiên gạch đầu dòng số liệu, sạch emoji, vẫn giữ 1 câu chốt cảm ơn/kết bài gọn (nếu bài gốc có).
   - Option 3 (id: "engaging", label: "Gần gũi sinh viên"): Giọng ấm áp, trẻ trung, giữ đủ ý & lời cảm ơn/câu kết, dùng emoji tiết chế (tối đa 3–4 icon thanh lịch).
3. "caption_final": trùng nội dung với Option 1 ("standard").
4. "poster_brief": Brief thiết kế Poster/Story chuẩn nhận diện Fanpage BDU (tối giản, sang trọng, ƯU TIÊN DÙNG ẢNH THẬT SỰ KIỆN dạng lưới 1–3 ảnh bo góc trên nền trắng sạch + 2 màu nhấn thương hiệu; TUYỆT ĐỐI KHÔNG gợi ý vẽ tranh hoạt hình AI chung chung hay chữ viền đen kiểu tờ rơi cũ) gồm đủ 3 tầng:
   - Tầng Header (15% trên cùng): logo "${BDU_LOGO_TAGLINE}" góc trái + pill ngày hoặc tên Khoa/gạch đứng đỏ góc phải.
   - Tầng Trung tâm: Headline 2 dòng cực ngắn & sạch (2 tông màu thương hiệu), 1 dòng phụ đề gọn, bố cục lưới ảnh thật (1 ảnh chính ngang + 2 ảnh phụ) hoặc 1 trong 5 phong cách BDU phù hợp (Tuyển sinh xanh dương / Kỷ niệm-Explore đỏ đô / Thể thao-Đoàn Hội nền tối neon / Thông báo SV sáng tối giản / Tuyển dụng trắng-đỏ editorial).
   - Tầng Footer (10% đáy ảnh): tên Khoa/Trường hoặc thanh địa chỉ "${BDU_ADDRESS}" + website (${BDU_ADMISSIONS_URL} / ${BDU_WEBSITE_URL}), chừa trống đáy cho nút "Xem thêm" nếu là Story.
5. "story_text": Text ngắn gọn (2–4 dòng) đọc trong 3 giây cho Facebook Story, kèm lời kêu gọi bấm nút "Xem thêm".
6. "cta_suggestion": 1 dòng ngắn gọn gợi ý nút hành động và đường dẫn đích (ưu tiên cta_url, tiếp đến source_url, hoặc ${BDU_ADMISSIONS_URL} nếu liên quan tuyển sinh).`;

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

interface CaptionOption {
  id: 'standard' | 'concise' | 'engaging';
  label: string;
  description: string;
  content: string;
}

interface EditorialReview {
  key_points: string[];
  wording_fixes: string[];
  missing_checks: string[];
}

interface AiGenerateResult {
  caption_final: string;
  caption_options: CaptionOption[];
  editorial_review: EditorialReview;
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

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => String(item ?? '').trim()).filter(Boolean);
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

=== DỮ LIỆU ĐẦU VÀO CẦN RÀ SOÁT & BIÊN TẬP ===
- method: ${method} (${method === 'faculty' ? 'Tổng hợp từ Fanpage Khoa trực thuộc' : 'Sự kiện / Thông báo chính thức'})
- type: ${type} (${type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'})
- title: ${title || '(Chưa có tiêu đề — hãy tự đề xuất tiêu đề gọn có tag [BDU ...])'}
${facultyName ? `- faculty_name: ${facultyName}\n` : ''}- contact_person: ${contactPerson || '(Không có)'}
- source_url: ${sourceUrl || '(Không có)'}
- cta_url: ${ctaUrl || '(Không có)'}

--- source_text ---
${sourceText || '(Chỉ có tiêu đề)'}

--- reference_caption ---
${referenceCaption || '(Không có)'}

Hãy rà soát câu từ, rút ý chính và trả về đúng JSON gồm: editorial_review, caption_options (3 option), caption_final, poster_brief, story_text, cta_suggestion.`;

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
                  editorial_review: {
                    type: Type.OBJECT,
                    properties: {
                      key_points: { type: Type.ARRAY, items: { type: Type.STRING } },
                      wording_fixes: { type: Type.ARRAY, items: { type: Type.STRING } },
                      missing_checks: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['key_points', 'wording_fixes', 'missing_checks'],
                  },
                  caption_options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        label: { type: Type.STRING },
                        description: { type: Type.STRING },
                        content: { type: Type.STRING },
                      },
                      required: ['id', 'label', 'description', 'content'],
                    },
                  },
                  caption_final: { type: Type.STRING },
                  poster_brief: { type: Type.STRING },
                  story_text: { type: Type.STRING },
                  cta_suggestion: { type: Type.STRING },
                },
                required: [
                  'editorial_review',
                  'caption_options',
                  'caption_final',
                  'poster_brief',
                  'story_text',
                  'cta_suggestion',
                ],
              },
            },
          });
          break;
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);

          if (isModelNotFoundError(msg)) {
            break;
          }

          if (isTransientOverloadError(msg)) {
            if (attempts < maxAttempts) {
              await sleep(700);
              continue;
            }
            break;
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

    const rawOptions = Array.isArray(parsed.caption_options) ? parsed.caption_options : [];
    const normalizedOptions: CaptionOption[] = rawOptions
      .slice(0, 3)
      .map((item, idx) => {
        const obj = item as Record<string, unknown>;
        const fallbackId = idx === 0 ? 'standard' : idx === 1 ? 'concise' : 'engaging';
        const rawId = String(obj.id ?? fallbackId);
        const id: CaptionOption['id'] =
          rawId === 'standard' || rawId === 'concise' || rawId === 'engaging'
            ? rawId
            : fallbackId;
        return {
          id,
          label:
            String(obj.label ?? '').trim() ||
            (id === 'standard'
              ? 'Chuẩn Fanpage BDU'
              : id === 'concise'
                ? 'Siêu tinh gọn'
                : 'Gần gũi sinh viên'),
          description: String(obj.description ?? '').trim(),
          content: String(obj.content ?? '').trim(),
        };
      })
      .filter((opt) => opt.content.length > 0);

    const rawReview = (parsed.editorial_review ?? {}) as Record<string, unknown>;
    const editorialReview: EditorialReview = {
      key_points: toStringArray(rawReview.key_points),
      wording_fixes: toStringArray(rawReview.wording_fixes),
      missing_checks: toStringArray(rawReview.missing_checks),
    };

    const captionFinal =
      String(parsed.caption_final ?? '').trim() || normalizedOptions[0]?.content || '';

    const result: AiGenerateResult = {
      caption_final: captionFinal,
      caption_options: normalizedOptions,
      editorial_review: editorialReview,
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
