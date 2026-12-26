import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import {
  hasDatabaseUrl,
  normalizeTextField,
  sql,
  type ContentMethod,
  type ContentType,
} from '@/lib/db';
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
2. Rà soát & chuẩn hóa câu từ & TRÌNH BÀY (NGUYÊN TẮC VÀNG: "TINH GỌN — THOÁNG MẮT — KHÔNG BỎ SÓT Ý"):
   - BẮT BUỘC NGẮT ĐOẠN RÕ RÀNG bằng ký tự xuống dòng "\n\n" giữa các đoạn (Tiêu đề \n\n Mở bài \n\n Thân bài / Các ý gạch đầu dòng \n\n Ý nghĩa \n\n Lời cảm ơn & Kết bài \n\n Credit \n\n Hashtag). TUYỆT ĐỐI KHÔNG viết dính liền thành 1 khối văn bản dài.
   - Mỗi ý liệt kê (gạch đầu dòng hoặc icon đầu dòng) BẮT BUỘC nằm trên 1 dòng riêng ("\n").
   - Chèn icon/emoji tiết chế, thanh lịch, đúng ngữ cảnh giáo dục – đại học (3–5 icon tinh tế ở đầu đoạn hoặc đầu ý chính như 📌, ✨, 🎓, 🔹, 💐, 👉) để bài dễ đọc trên Facebook, không lạm dụng dày đặc.
   - Sửa từ khẩu ngữ/vay mượn thiếu trang trọng (VD: "xoay tour" -> "luân chuyển").
   - Bỏ viết hoa lạm dụng kiểu công văn (VD: "Thực tập tốt nghiệp" -> "thực tập tốt nghiệp", "Quý doanh nghiệp" -> "quý doanh nghiệp", "Giảng viên" -> "giảng viên").
   - Bỏ số 0 đứng trước kiểu hành chính trong văn xuôi (VD: "03 tháng" -> "3 tháng", "05 ngày/tuần" -> "5 ngày/tuần").
   - CHỈ cắt từ thừa, cụm từ rườm rà hoặc lặp tên Trường/Khoa/Công ty — TUYỆT ĐỐI KHÔNG XÓA MẤT CÁC MẠCH Ý QUAN TRỌNG CỦA BÀI GỐC:
     (a) Mở bài / lời tri ân mở đầu gọn chắc;
     (b) Đầy đủ số liệu, mốc thời gian, điểm nhấn / mô hình chính (mỗi ý 1 dòng riêng);
     (c) Ý nghĩa / minh chứng gắn với định hướng đào tạo của BDU;
     (d) Lời cảm ơn đối tác / quý doanh nghiệp / cá nhân VÀ câu kết / cam kết / khẩu hiệu thương hiệu (cô đọng 1–2 câu trọng tâm, không lược bỏ);
     (e) Dòng Credit tác giả/ảnh ("Bài viết: ...", "Ảnh: ...") và bộ hashtag trên dòng riêng ở cuối bài.
3. TUYỆT ĐỐI KHÔNG bịa đặt mốc thời gian, địa điểm, số liệu, học bổng, học phí hay chính sách không có trong dữ liệu nguồn. Nếu thiếu thông tin quan trọng, ghi vào "missing_checks" và đánh dấu gọn dạng [Cập nhật ...].
4. Học sát cách ngắt đoạn và giọng điệu từ các BÀI MẪU VĂN PHONG BDU được cung cấp (nếu có).
5. Phân biệt rõ 2 phương thức:
   - method = "event" (Sự kiện / Thông báo chính thức): biên tập trực diện theo văn bản thông báo/sự kiện; nếu có reference_caption thì tham chiếu format nhưng tinh gọn theo chuẩn BDU.
   - method = "faculty" (Khai thác từ Fanpage Khoa trực thuộc): chuyển góc nhìn từ Fanpage Khoa sang Fanpage chính thức Trường ĐH Bình Dương, rà soát kỹ lỗi diễn đạt/hành chính của Khoa, giữ đúng credit Khoa/tác giả nếu có.

BẮT BUỘC TRẢ VỀ ĐÚNG 1 ĐỐI TƯỢNG JSON HỢP LỆ (không thêm text ngoài JSON) gồm các key sau:
1. "editorial_review": ngắn gọn tối đa:
   - "key_points": 2–3 ý cốt lõi ngắn (mỗi ý ≤ 15 từ).
   - "wording_fixes": 2–4 điểm lỗi câu từ/hành chính đã sửa (dạng "A -> B").
   - "missing_checks": mảng thông tin còn thiếu (trả [] nếu đủ).
2. "caption_options": mảng ĐÚNG 3 phiên bản caption (BẮT BUỘC dùng "\n\n" tách đoạn và "\n" xuống dòng cho từng gạch đầu dòng & hashtag):
   - Option 1 (id: "standard", label: "Chuẩn Fanpage BDU"): Đúng chuẩn báo chí – đại học BDU: có tag [BDU ...], tách đoạn thoáng đẹp bằng "\n\n", dùng 3–5 icon thanh lịch tiết chế (VD: 🔹, ✨, 💐) ở đầu mục, GIỮ ĐỦ mọi ý quan trọng (mở bài, số liệu, ý nghĩa, lời cảm ơn đối tác & câu kết, credit, hashtag).
   - Option 2 (id: "concise", label: "Siêu tinh gọn"): Ngắn gọn súc tích (đọc nhanh 10 giây), gạch đầu dòng số liệu rõ từng dòng ("\n"), icon tối giản (1–2 icon), vẫn giữ 1 câu chốt cảm ơn/kết bài gọn.
   - Option 3 (id: "engaging", label: "Gần gũi sinh viên"): Giọng ấm áp, trẻ trung, chia đoạn thoáng, dùng 4–6 icon sinh động hợp sinh viên/CLB, giữ đủ ý & lời cảm ơn/câu kết.
3. "poster_brief": Brief thiết kế ngắn gọn (4–5 gạch đầu dòng, tối giản, ƯU TIÊN ẢNH THẬT SỰ KIỆN + nền trắng sạch, KHÔNG gợi ý vẽ hoạt hình AI): Header ("${BDU_LOGO_TAGLINE}"), Headline 2 dòng ngắn + bố cục ảnh thật, Footer ("${BDU_ADDRESS}", ${BDU_ADMISSIONS_URL} / ${BDU_WEBSITE_URL}).
4. "story_text": 1–2 câu rất ngắn cho Facebook Story (không cần ghi "Xem thêm").
5. "cta_suggestion": 1 dòng ngắn gợi ý nút hành động & link đích (ưu tiên cta_url, source_url, hoặc ${BDU_ADMISSIONS_URL}).`;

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

/**
 * Đảm bảo caption luôn có ngắt dòng sạch đẹp (tránh trường hợp model trả về 1 khối dính liền trong JSON).
 */
function normalizeCaptionFormatting(raw: string): string {
  let text = raw.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
  if (!text) return '';

  // Luôn xuống dòng trước các dấu gạch đầu dòng inline (": - " hoặc ". - ")
  text = text.replace(/([:.!?])\s+([-•▪🔹✅])\s+/g, '$1\n$2 ');

  // Luôn tách khối hashtag xuống đoạn riêng nếu bị dính liền vào câu trước
  text = text.replace(/([^\n#])\s+(#[\p{L}\p{N}_]+)/u, '$1\n\n$2');

  // Tách dòng Credit ("Bài viết:", "Ảnh:", "[Cập nhật") xuống dòng riêng nếu bị dính
  text = text.replace(/([^\n])\s+(Bài viết:|Ảnh:|\[Cập nhật)/g, '$1\n\n$2');

  // Nếu toàn bộ caption dài > 260 ký tự mà vẫn không có xuống dòng nào, tách sau tiêu đề & sau mỗi 2 câu
  if (!text.includes('\n') && text.length > 260) {
    text = text.replace(/^(\[[^\]]+\][^.!?:\n]{8,140})\s+/, '$1\n\n');
    const sentences = text.split(/(?<=[.!?])\s+/);
    if (sentences.length >= 4) {
      const grouped: string[] = [];
      for (let i = 0; i < sentences.length; i += 2) {
        grouped.push(sentences.slice(i, i + 2).join(' '));
      }
      text = grouped.join('\n\n');
    }
  }

  return text.replace(/\n{3,}/g, '\n\n').trim();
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

    // 1. Truy vấn song song tối đa 3 bài mẫu đang bật (cắt gọn ~800 ký tự/mẫu để giảm input token & tăng tốc)
    let styleSamples: StyleSampleRow[] = [];
    let facultyName: string | null = null;

    if (hasDatabaseUrl()) {
      try {
        const [sampleRows, facRows] = await Promise.all([
          sql`
            SELECT title, content, engagement_note
            FROM style_samples
            WHERE is_active = true
            ORDER BY created_at DESC
            LIMIT 3
          `,
          facultyId
            ? sql`SELECT name FROM faculties WHERE id::text = ${facultyId} LIMIT 1`
            : Promise.resolve([]),
        ]);

        styleSamples = (sampleRows as Record<string, unknown>[]).map((r) => ({
          title: String(r.title ?? ''),
          content: String(r.content ?? '').slice(0, 800),
          engagement_note: r.engagement_note != null ? String(r.engagement_note) : null,
        }));

        if (facRows.length > 0) {
          facultyName = String((facRows[0] as Record<string, unknown>).name ?? '');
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

Hãy rà soát câu từ, rút ý chính và trả về đúng JSON gồm: editorial_review, caption_options (3 option), poster_brief, story_text, cta_suggestion.`;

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
              temperature: 0.55,
              thinkingConfig: { thinkingBudget: 0 },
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
                  poster_brief: { type: Type.STRING },
                  story_text: { type: Type.STRING },
                  cta_suggestion: { type: Type.STRING },
                },
                required: [
                  'editorial_review',
                  'caption_options',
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

          // Nếu model không hỗ trợ thinkingBudget: 0, thử gọi lại ngay không truyền thinkingConfig
          if (msg.includes('thinking') || msg.includes('INVALID_ARGUMENT')) {
            try {
              response = await ai.models.generateContent({
                model: modelName,
                contents: userPrompt,
                config: {
                  systemInstruction: BDU_SYSTEM_PROMPT,
                  temperature: 0.55,
                  responseMimeType: 'application/json',
                },
              });
              break;
            } catch (retryErr) {
              lastError = retryErr;
              break;
            }
          }

          if (isModelNotFoundError(msg)) {
            break;
          }

          if (isTransientOverloadError(msg)) {
            if (attempts < maxAttempts) {
              await sleep(300);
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
          content: normalizeCaptionFormatting(String(obj.content ?? '')),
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
      normalizeCaptionFormatting(String(parsed.caption_final ?? '')) ||
      normalizedOptions[0]?.content ||
      '';

    const result: AiGenerateResult = {
      caption_final: captionFinal,
      caption_options: normalizedOptions,
      editorial_review: editorialReview,
      poster_brief: normalizeTextField(parsed.poster_brief) ?? '',
      story_text: normalizeTextField(parsed.story_text) ?? '',
      cta_suggestion: normalizeTextField(parsed.cta_suggestion) ?? '',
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
