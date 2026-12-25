import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getBduPosterPreset, type PosterPresetId } from '@/lib/bdu-rules';

export const dynamic = 'force-dynamic';

type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
type PosterStyleMode = 'clean' | 'poster';

const VALID_RATIOS: readonly AspectRatio[] = ['1:1', '4:5', '9:16', '16:9'] as const;

const DEFAULT_GEMINI_IMAGE_MODELS = [
  'gemini-3.1-flash-image-preview',
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image-preview',
] as const;

interface GenerateImageRequestBody {
  title?: string;
  poster_brief?: string;
  custom_prompt?: string;
  aspect_ratio?: AspectRatio;
  style_mode?: PosterStyleMode;
  preset?: PosterPresetId;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isModelNotFoundError(msg: string): boolean {
  return (
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('no longer available') ||
    msg.includes('not supported')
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

function buildImagePrompt(params: {
  title: string;
  posterBrief: string;
  customPrompt: string;
  aspectRatio: AspectRatio;
  styleMode: PosterStyleMode;
  presetId?: PosterPresetId;
}): string {
  const { title, posterBrief, customPrompt, aspectRatio, styleMode, presetId } = params;
  const preset = getBduPosterPreset(presetId);

  const textPolicy =
    styleMode === 'clean'
      ? 'STRICT RULE — NO TEXT OR LOGOS: Do NOT render ANY text, letters, numbers, university logos, crests, QR codes, or watermarks anywhere on the image. Keep the composition clean so a designer can overlay Vietnamese typography and official BDU assets in Canva.'
      : 'STRICT RULE — NO FAKE LOGOS OR QR CODES: Do NOT generate any university seal/logo or QR code (they distort). Keep only minimal clean visual framing and balanced layout zones for typography.';

  const safeZonePolicy =
    'MANDATORY BDU SAFE ZONES: Keep the top 15% strip clean and uncluttered as a safe header zone (for overlaying the official Binh Duong University logo bar or white logo pill), and keep the bottom 10% strip clean as a safe footer zone (for overlaying the official address and website bar).';

  const coreContext = [
    title ? `Topic / Event Title: ${title}` : '',
    posterBrief ? `Design Brief:\n${posterBrief}` : '',
    customPrompt ? `Additional Visual Direction:\n${customPrompt}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return `Create a high-quality social media visual for Binh Duong University (BDU) official Facebook Fanpage.
Aspect ratio: ${aspectRatio}.
BDU Visual Style Preset (${preset.label}): ${preset.promptDirective}
${safeZonePolicy}
${textPolicy}

${coreContext}`;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Chưa cấu hình GEMINI_API_KEY trên server. Vui lòng thêm biến môi trường GEMINI_API_KEY trong Vercel Settings.',
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as GenerateImageRequestBody;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const posterBrief = typeof body.poster_brief === 'string' ? body.poster_brief.trim() : '';
    const customPrompt = typeof body.custom_prompt === 'string' ? body.custom_prompt.trim() : '';
    const aspectRatio: AspectRatio =
      body.aspect_ratio && (VALID_RATIOS as readonly string[]).includes(body.aspect_ratio)
        ? body.aspect_ratio
        : '1:1';
    const styleMode: PosterStyleMode = body.style_mode === 'poster' ? 'poster' : 'clean';
    const presetId = body.preset;

    if (!title && !posterBrief && !customPrompt) {
      return NextResponse.json(
        { error: 'Vui lòng có tiêu đề, brief poster hoặc mô tả ảnh để AI tạo hình.' },
        { status: 400 }
      );
    }

    const prompt = buildImagePrompt({
      title,
      posterBrief,
      customPrompt,
      aspectRatio,
      styleMode,
      presetId,
    });

    const envImageModel = process.env.GEMINI_IMAGE_MODEL?.trim();
    const candidateModels: string[] = envImageModel
      ? [envImageModel, ...DEFAULT_GEMINI_IMAGE_MODELS.filter((m) => m !== envImageModel)]
      : [...DEFAULT_GEMINI_IMAGE_MODELS];

    const ai = new GoogleGenAI({ apiKey });

    let imageBase64: string | null = null;
    let imageMimeType = 'image/png';
    let usedModel = candidateModels[0];
    let lastError: unknown = null;

    // 1. Thử các model Gemini native image generation
    for (const modelName of candidateModels) {
      let attempts = 0;
      const maxAttempts = 2;

      while (attempts < maxAttempts) {
        attempts += 1;
        try {
          usedModel = modelName;
          const response = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              responseModalities: ['IMAGE'],
              imageConfig: {
                aspectRatio,
              },
            },
          });

          const parts = response.candidates?.[0]?.content?.parts ?? [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              imageBase64 = part.inlineData.data;
              imageMimeType = part.inlineData.mimeType || 'image/png';
              break;
            }
          }

          if (imageBase64) break;
          lastError = new Error(`Model ${modelName} không trả về dữ liệu ảnh.`);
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

      if (imageBase64) break;
    }

    // 2. Fallback cuối sang Imagen nếu Gemini image models không khả dụng
    if (!imageBase64) {
      try {
        usedModel = 'imagen-4.0-generate-001';
        const imagenRes = await ai.models.generateImages({
          model: usedModel,
          prompt,
          config: {
            numberOfImages: 1,
            aspectRatio: aspectRatio === '4:5' ? '3:4' : aspectRatio,
          },
        });
        const generated = imagenRes.generatedImages?.[0]?.image;
        if (generated?.imageBytes) {
          imageBase64 = generated.imageBytes;
          imageMimeType = generated.mimeType || 'image/png';
        }
      } catch (imagenErr) {
        lastError = imagenErr;
      }
    }

    if (!imageBase64) {
      const lastMsg = lastError instanceof Error ? lastError.message : String(lastError ?? '');
      if (isTransientOverloadError(lastMsg)) {
        return NextResponse.json(
          {
            error:
              'Máy chủ tạo ảnh Gemini đang quá tải tạm thời hoặc hết hạn mức phút (503/429). Vui lòng thử lại sau vài giây.',
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        {
          error: lastMsg
            ? `Không thể tạo ảnh bằng AI: ${lastMsg}`
            : 'Không thể tạo ảnh. Vui lòng kiểm tra quyền tạo ảnh của GEMINI_API_KEY trên Google AI Studio.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      dataUrl: `data:${imageMimeType};base64,${imageBase64}`,
      mimeType: imageMimeType,
      model: usedModel,
      aspectRatio,
    });
  } catch (error) {
    console.error('[POST /api/ai/generate-image] Lỗi tạo ảnh:', error);
    const message =
      error instanceof Error && error.message
        ? `Không thể tạo ảnh bằng AI: ${error.message}`
        : 'Không thể tạo ảnh bằng AI. Vui lòng thử lại.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
