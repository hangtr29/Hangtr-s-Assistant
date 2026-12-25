import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { getTodayInVietnam } from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
] as const;

export interface AiIdeaItem {
  title: string;
  angle: string;
  type: 'post' | 'story';
  outline: string;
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
    throw new Error('Phản hồi ý tưởng từ AI không phải JSON hợp lệ.');
  }
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Chưa cấu hình GEMINI_API_KEY trên server.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { topic?: string };
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const today = getTodayInVietnam();

    const prompt = topic
      ? `Hôm nay là ngày ${today}. Hãy đề xuất đúng 3 góc tiếp cận/chủ đề bài viết thu hút cho Fanpage chính thức Trường Đại học Bình Dương (BDU) xoay quanh chủ đề: "${topic}".`
      : `Hôm nay là ngày ${today}. Hãy đề xuất đúng 3 ý tưởng bài viết kịp thời, gần gũi với sinh viên và phụ huynh cho Fanpage chính thức Trường Đại học Bình Dương (BDU) (có thể kết hợp tuyển sinh, đời sống sinh viên, học tập, hoặc BDU Explore).`;

    const systemInstruction = `Bạn là chuyên viên sáng tạo nội dung Fanpage chính thức Trường Đại học Bình Dương (BDU).
Hãy trả về đúng 1 JSON gồm mảng "ideas" chứa đúng 3 đối tượng, mỗi đối tượng có:
- "title": tiêu đề ngắn gọn, bắt mắt (tiếng Việt).
- "angle": 1 câu mô tả góc tiếp cận / điểm thu hút.
- "type": "post" hoặc "story" (ưu tiên gợi ý đa dạng).
- "outline": 3-4 gạch đầu dòng nội dung khung để đưa thẳng vào AI Studio biên tập chi tiết (không bịa số liệu cụ thể).`;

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
      while (attempts < 2) {
        attempts += 1;
        try {
          usedModel = modelName;
          response = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  ideas: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        angle: { type: Type.STRING },
                        type: { type: Type.STRING },
                        outline: { type: Type.STRING },
                      },
                      required: ['title', 'angle', 'type', 'outline'],
                    },
                  },
                },
                required: ['ideas'],
              },
            },
          });
          break;
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (isModelNotFoundError(msg)) break;
          if (isTransientOverloadError(msg)) {
            if (attempts < 2) {
              await sleep(600);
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
      return NextResponse.json(
        {
          error: isTransientOverloadError(lastMsg)
            ? 'Máy chủ Gemini đang bận tạm thời (503). Vui lòng thử lại sau vài giây.'
            : 'Không thể gợi ý ý tưởng lúc này.',
        },
        { status: 503 }
      );
    }

    const parsed = extractJsonObject(response.text ?? '');
    const rawIdeas = Array.isArray(parsed.ideas) ? parsed.ideas : [];
    const ideas: AiIdeaItem[] = rawIdeas.slice(0, 3).map((item) => {
      const obj = item as Record<string, unknown>;
      return {
        title: String(obj.title ?? '').trim(),
        angle: String(obj.angle ?? '').trim(),
        type: obj.type === 'story' ? 'story' : 'post',
        outline: String(obj.outline ?? '').trim(),
      };
    });

    return NextResponse.json({ ideas, model: usedModel });
  } catch (error) {
    console.error('[POST /api/ai/ideas] Lỗi gợi ý ý tưởng:', error);
    return NextResponse.json(
      { error: 'Không thể gợi ý ý tưởng bằng AI. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
