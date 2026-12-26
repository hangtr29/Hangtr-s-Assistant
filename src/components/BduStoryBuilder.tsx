'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Trash2, X } from 'lucide-react';

export interface BduStoryBuilderProps {
  defaultTitle?: string;
  defaultUnit?: string;
  defaultDate?: string; // YYYY-MM-DD or DD/MM/YYYY
  onExportDataUrl?: (dataUrl: string) => void;
  onClose?: () => void;
}

type StoryThemeId = 'bdu_blue' | 'bdu_red';

const STORY_THEMES: Record<
  StoryThemeId,
  {
    label: string;
    bgTop: string;
    bgBottom: string;
    pillBg: string;
    line1Color: string;
    line2Color: string;
    wave1Color: string;
    wave2Color: string;
    footerTextColor: string;
  }
> = {
  bdu_blue: {
    label: 'Xanh BDU · Vàng (Chuẩn)',
    bgTop: '#F4F7FB',
    bgBottom: '#FFFFFF',
    pillBg: '#161E54',
    line1Color: '#131A4E',
    line2Color: '#3B82F6',
    wave1Color: '#FDE08D',
    wave2Color: '#3B82F6',
    footerTextColor: '#131A4E',
  },
  bdu_red: {
    label: 'Đỏ BDU · Vàng (Sự kiện)',
    bgTop: '#FFF7F7',
    bgBottom: '#FFFFFF',
    pillBg: '#9E0B0F',
    line1Color: '#7F1D1D',
    line2Color: '#DC2626',
    wave1Color: '#FDE08D',
    wave2Color: '#B91C1C',
    footerTextColor: '#7F1D1D',
  },
};

function formatDateDDMMYYYY(raw?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  if (raw && /^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function stripLeadingDecor(raw?: string): string {
  return (raw ?? '')
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
    .trim();
}

function truncateByWords(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const words = text.split(/\s+/);
  let out = '';
  for (const w of words) {
    const next = out ? `${out} ${w}` : w;
    if (next.length > maxChars) break;
    out = next;
  }
  return out || text.slice(0, maxChars);
}

function splitTitleToTwoLines(raw?: string): [string, string] {
  const clean = stripLeadingDecor(raw);
  if (!clean) return ['Break the ice', 'Speak up!'];
  const colonParts = clean
    .split(/[:–—-]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (colonParts.length >= 2) {
    return [truncateByWords(colonParts[0], 24), truncateByWords(colonParts[1], 24)];
  }
  const words = clean.split(/\s+/);
  if (words.length <= 3) return [clean, ''];
  const mid = Math.ceil(words.length / 2);
  return [
    truncateByWords(words.slice(0, mid).join(' '), 24),
    truncateByWords(words.slice(mid).join(' '), 24),
  ];
}

/**
 * Tự động giảm cỡ chữ đồng đều (không bao giờ bóp méo chiều ngang chữ).
 */
function measureFittedFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  weight: number,
  fontFamily: string
): number {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minSize;
}

/**
 * Tự động xuống dòng đúng từ trong vùng an toàn (tối đa maxLines dòng, tự thêm "..." nếu vượt quá).
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        let truncated = current || word;
        while (
          truncated.length > 1 &&
          ctx.measureText(`${truncated}…`).width > maxWidth
        ) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        lines.push(`${truncated}…`);
        return lines;
      }
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word);
        current = '';
      }
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function resolveCanvasFontFamily(): string {
  if (typeof window !== 'undefined') {
    const computed = getComputedStyle(document.documentElement)
      .getPropertyValue('--font-be-vietnam')
      .trim();
    if (computed) {
      return `${computed}, "Be Vietnam Pro", system-ui, sans-serif`;
    }
  }
  return '"Be Vietnam Pro", system-ui, -apple-system, sans-serif';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // Viền trắng mảnh quanh ảnh giống mẫu chính thức BDU
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function BduStoryBuilder({
  defaultTitle,
  defaultUnit,
  defaultDate,
  onExportDataUrl,
  onClose,
}: BduStoryBuilderProps) {
  const [initialLine1, initialLine2] = splitTitleToTwoLines(defaultTitle);
  const [themeId, setThemeId] = useState<StoryThemeId>('bdu_blue');
  const [dateText, setDateText] = useState<string>(() => formatDateDDMMYYYY(defaultDate));
  const [headline1, setHeadline1] = useState<string>(initialLine1);
  const [headline2, setHeadline2] = useState<string>(initialLine2);
  const [subtitle, setSubtitle] = useState<string>(
    stripLeadingDecor(defaultTitle) || 'Ra mắt Câu lạc bộ Tiếng Anh – BDU English Club'
  );
  const [unitText, setUnitText] = useState<string>(
    defaultUnit?.trim()
      ? `${defaultUnit.trim()} – Trường Đại học Bình Dương`
      : 'Trường Đại học Bình Dương'
  );
  const [photos, setPhotos] = useState<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font readiness errors
      }
    }

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    const theme = STORY_THEMES[themeId];
    const fontFamily = resolveCanvasFontFamily();

    // 1. Nền trắng tinh khiết pha ánh xanh rất nhẹ phía trên
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.4, theme.bgBottom);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Hai dải sóng mềm ở đáy ảnh (vàng nhạt + xanh dương BDU)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 1410);
    ctx.bezierCurveTo(280, 1340, 760, 1470, W, 1380);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = theme.wave1Color;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 1650);
    ctx.bezierCurveTo(320, 1585, 740, 1690, W, 1615);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = theme.wave2Color;
    ctx.fill();
    ctx.restore();

    // Lề an toàn chuẩn thiết kế Story 1080x1920 (76px trái & phải)
    const SAFE_X = 76;
    const SAFE_W = W - SAFE_X * 2; // 928px

    // 3. Header: Logo BDU thật bên trái + Pill ngày bên phải (căn chuẩn theo SAFE_X)
    try {
      const logoImg = await loadImage('/bdu-logo.jpg');
      ctx.save();
      ctx.beginPath();
      ctx.arc(SAFE_X + 46, 136, 46, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(logoImg, SAFE_X, 90, 92, 92);
      ctx.restore();
    } catch {
      // Fallback nếu logo chưa tải kịp
    }

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#B91C1C';
    ctx.font = `800 30px ${fontFamily}`;
    ctx.fillText('BINH DUONG', SAFE_X + 108, 92);
    ctx.font = `500 30px ${fontFamily}`;
    ctx.fillText('UNIVERSITY', SAFE_X + 108, 125);
    ctx.fillStyle = '#475569';
    ctx.font = `500 20px ${fontFamily}`;
    ctx.fillText('Vietnam, since 1997', SAFE_X + 108, 159);

    // Pill ngày góc phải (căn chuẩn theo SAFE_X)
    const cleanDate = dateText.trim() || formatDateDDMMYYYY();
    ctx.font = `700 28px ${fontFamily}`;
    const pillTextW = ctx.measureText(cleanDate).width;
    const pillW = Math.max(210, pillTextW + 56);
    const pillH = 56;
    const pillX = W - SAFE_X - pillW;
    const pillY = 108;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 28);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanDate, pillX + pillW / 2, pillY + pillH / 2 + 1);

    // 4. Headline 2 dòng cực lớn + Phụ đề tự xuống dòng gọn trong SAFE_W (tuyệt đối không tràn lề)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let cursorY = 236;

    const h1Text = headline1.trim();
    const h2Text = headline2.trim();

    let sharedHeadlineSize = 86;
    if (h1Text) {
      sharedHeadlineSize = Math.min(
        sharedHeadlineSize,
        measureFittedFontSize(ctx, h1Text, SAFE_W, 86, 36, 800, fontFamily)
      );
    }
    if (h2Text) {
      sharedHeadlineSize = Math.min(
        sharedHeadlineSize,
        measureFittedFontSize(ctx, h2Text, SAFE_W, 86, 36, 800, fontFamily)
      );
    }

    const headlineLineHeight = Math.round(sharedHeadlineSize * 1.15);

    if (h1Text) {
      ctx.fillStyle = theme.line1Color;
      ctx.font = `800 ${sharedHeadlineSize}px ${fontFamily}`;
      const [fitted1] = wrapTextLines(ctx, h1Text, SAFE_W, 1);
      if (fitted1) ctx.fillText(fitted1, SAFE_X, cursorY);
      cursorY += headlineLineHeight;
    }

    if (h2Text) {
      ctx.fillStyle = theme.line2Color;
      ctx.font = `800 ${sharedHeadlineSize}px ${fontFamily}`;
      const [fitted2] = wrapTextLines(ctx, h2Text, SAFE_W, 1);
      if (fitted2) ctx.fillText(fitted2, SAFE_X, cursorY);
      cursorY += headlineLineHeight + 10;
    }

    const subText = subtitle.trim();
    if (subText) {
      const subSize = 32;
      ctx.fillStyle = '#1E293B';
      ctx.font = `700 ${subSize}px ${fontFamily}`;
      const subLines = wrapTextLines(ctx, subText, SAFE_W, 2);
      for (const line of subLines) {
        ctx.fillText(line, SAFE_X, cursorY + 4);
        cursorY += Math.round(subSize * 1.38);
      }
      cursorY += 12;
    }

    // 5. Lưới 1–3 ảnh thật sự kiện bo góc viền trắng (căn chuẩn SAFE_X & SAFE_W)
    const gridX = SAFE_X;
    const gridW = SAFE_W;
    const gridY = Math.max(520, cursorY + 14);
    const gridH = 1480 - gridY;
    const gap = 24;

    const loadedImgs: HTMLImageElement[] = [];
    for (const src of photos.slice(0, 3)) {
      try {
        loadedImgs.push(await loadImage(src));
      } catch {
        // Ignore broken image
      }
    }

    if (loadedImgs.length === 0) {
      // Khung hướng dẫn khi chưa chọn ảnh
      ctx.save();
      drawRoundedRectPath(ctx, gridX, gridY, gridW, gridH, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.setLineDash([14, 10]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#64748B';
      ctx.font = `600 32px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Chọn 1–3 ảnh thật sự kiện để ghép vào khung BDU', W / 2, gridY + gridH / 2);
    } else if (loadedImgs.length === 1) {
      drawCoverImage(ctx, loadedImgs[0], gridX, gridY, gridW, gridH, 28);
    } else if (loadedImgs.length === 2) {
      const topH = Math.round(gridH * 0.56);
      const botH = gridH - topH - gap;
      drawCoverImage(ctx, loadedImgs[0], gridX, gridY, gridW, topH, 28);
      drawCoverImage(ctx, loadedImgs[1], gridX, gridY + topH + gap, gridW, botH, 28);
    } else {
      // Layout 3 ảnh chuẩn chính thức BDU: 1 ảnh ngang lớn trên + 2 ảnh nhỏ dưới
      const topH = Math.round(gridH * 0.56);
      const botH = gridH - topH - gap;
      const halfW = (gridW - gap) / 2;
      drawCoverImage(ctx, loadedImgs[0], gridX, gridY, gridW, topH, 28);
      drawCoverImage(ctx, loadedImgs[1], gridX, gridY + topH + gap, halfW, botH, 26);
      drawCoverImage(ctx, loadedImgs[2], gridX + halfW + gap, gridY + topH + gap, halfW, botH, 26);
    }

    // 6. Dòng tên Khoa / Đơn vị trên dải sóng vàng (tự co cỡ chữ đồng đều, không bóp méo)
    const cleanUnit = unitText.trim();
    if (cleanUnit) {
      const unitSize = measureFittedFontSize(ctx, cleanUnit, W - 120, 32, 22, 700, fontFamily);
      ctx.fillStyle = theme.footerTextColor;
      ctx.font = `700 ${unitSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanUnit, W / 2, 1552);
    }
  }, [themeId, dateText, headline1, headline2, subtitle, unitText, photos]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  function handleAddPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 3 - photos.length);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [...prev, reader.result as string].slice(0, 3));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    if (onExportDataUrl) onExportDataUrl(dataUrl);

    const slug = (headline1 || subtitle || 'story-bdu')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `bdu-story-${slug || 'official'}-1080x1920.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleApplyToPreview() {
    const canvas = canvasRef.current;
    if (!canvas || !onExportDataUrl) return;
    onExportDataUrl(canvas.toDataURL('image/png'));
  }

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-[#F5C6D7] bg-[#FFFFFF] p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-[#F5DDE5] pb-2">
        <div>
          <h3 className="text-xs font-bold text-[#2D2328]">
            Ghép khung Story chuẩn BDU (1080×1920)
          </h3>
          <p className="text-[11px] text-[#7A636E]">
            Dùng 1–3 ảnh thật sự kiện · Tự gắn Logo BDU, ngày &amp; sóng chân trang
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình ghép Story"
            className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {/* Chọn 1-3 ảnh thật */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#2D2328]">
            Ảnh thật sự kiện ({photos.length}/3)
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleAddPhotos}
            className="hidden"
          />
          {photos.length < 3 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1 text-[11px] font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Thêm ảnh ({3 - photos.length} ô trống)</span>
            </button>
          ) : null}
        </div>

        {photos.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((src, idx) => (
              <div
                key={idx}
                className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#F5DDE5] bg-[#FFF8FA]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Ảnh ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Xóa ảnh"
                  className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {idx === 0 ? 'Ảnh chính' : `Ảnh ${idx + 1}`}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Form chỉnh nhanh chữ trên Story */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={headline1}
          onChange={(e) => setHeadline1(e.target.value)}
          placeholder="Tiêu đề dòng 1 (VD: Break the ice)"
          className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
        />
        <input
          type="text"
          value={headline2}
          onChange={(e) => setHeadline2(e.target.value)}
          placeholder="Tiêu đề dòng 2 (VD: Speak up!)"
          className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
        />
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Phụ đề 1 dòng (VD: Ra mắt CLB Tiếng Anh – BDU English Club)"
          className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none sm:col-span-2"
        />
        <input
          type="text"
          value={unitText}
          onChange={(e) => setUnitText(e.target.value)}
          placeholder="Đơn vị đáy ảnh (VD: Khoa Kinh tế – Trường Đại học Bình Dương)"
          className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
        />
        <div className="flex gap-1.5">
          <input
            type="text"
            value={dateText}
            onChange={(e) => setDateText(e.target.value)}
            placeholder="22/12/2026"
            className="w-28 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          />
          <select
            aria-label="Màu khung Story"
            value={themeId}
            onChange={(e) => setThemeId(e.target.value as StoryThemeId)}
            className="min-w-0 flex-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-[11px] font-semibold text-[#2D2328]"
          >
            {Object.entries(STORY_THEMES).map(([id, t]) => (
              <option key={id} value={id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Preview Canvas trực tiếp chuẩn tỉ lệ 9:16 */}
      <div className="flex justify-center rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-2">
        <canvas
          ref={canvasRef}
          className="max-h-[420px] w-auto rounded-xl shadow-md"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onExportDataUrl ? (
          <button
            type="button"
            onClick={handleApplyToPreview}
            className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs font-semibold text-[#2D2328] hover:bg-[#FCEAF0]"
          >
            Gắn lên Xem trước
          </button>
        ) : null}
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Tải Story PNG (1080×1920)</span>
        </button>
      </div>
    </div>
  );
}
