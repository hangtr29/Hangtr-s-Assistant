'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Download,
  ImagePlus,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';

import {
  clearStoryBuilderDraft,
  getCachedStoryDraft,
  loadStoryBuilderDraft,
  saveStoryBuilderDraft,
  setCachedStoryDraft,
  type StoryBuilderDraft,
  type StoryPhotoItem,
  type StoryThemeId,
} from '@/lib/story-builder-storage';

export interface BduStoryBuilderProps {
  defaultTitle?: string;
  defaultStoryText?: string;
  defaultUnit?: string;
  defaultDate?: string; // YYYY-MM-DD or DD/MM/YYYY
  onExportDataUrl?: (dataUrl: string) => void;
  onClose?: () => void;
}

interface PhotoBoxRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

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
    label: 'Xanh BDU',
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
    label: 'Đỏ BDU',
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

function cleanStoryCopy(raw?: string): string {
  return stripLeadingDecor(raw)
    .replace(
      /\s*(Xem chi tiết ngay|Bấm\s*["“]?Xem thêm["”]?\s*ngay|Nhấn\s*["“]?Xem thêm["”]?.*)[.!]?$/i,
      ''
    )
    .trim();
}

function buildSmartStoryFields(
  defaultTitle?: string,
  defaultStoryText?: string
): { h1: string; h2: string; sub: string } {
  const storyClean = cleanStoryCopy(defaultStoryText);
  const titleClean = stripLeadingDecor(defaultTitle);
  const primary = storyClean || titleClean;

  if (!primary) {
    return {
      h1: 'Break the ice',
      h2: 'Speak up!',
      sub: 'Ra mắt Câu lạc bộ Tiếng Anh – BDU English Club',
    };
  }

  const colonIdx = primary.indexOf(':');
  if (colonIdx > 2 && colonIdx < 36) {
    const left = primary.slice(0, colonIdx).trim();
    const right = primary.slice(colonIdx + 1).trim();
    const rightWords = right.split(/\s+/);
    if (rightWords.length <= 7) {
      return { h1: left, h2: right, sub: '' };
    }
    return {
      h1: left,
      h2: rightWords.slice(0, 4).join(' '),
      sub: right,
    };
  }

  const dashParts = primary
    .split(/\s+[–—-]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (dashParts.length >= 2) {
    return {
      h1: truncateByWords(dashParts[0], 24),
      h2: truncateByWords(dashParts[1], 24),
      sub: dashParts.slice(2).join(' – ') || primary,
    };
  }

  const [h1, h2] = splitTitleToTwoLines(primary);
  return { h1, h2, sub: storyClean || '' };
}

/**
 * Tự động xuống dòng đúng từ trong vùng an toàn và tự giảm cỡ chữ để KHÔNG BAO GIỜ bị cắt "..." trên poster.
 */
function fitWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  maxSize: number,
  minSize: number,
  weight: number,
  fontFamily: string
): { fontSize: number; lines: string[] } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { fontSize: maxSize, lines: [] };

  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    const lines: string[] = [];
    let current = '';
    let overflowed = false;

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) {
          overflowed = true;
          break;
        }
      }
    }
    if (current) lines.push(current);

    if (!overflowed && lines.length <= maxLines) {
      const allFit = lines.every((l) => ctx.measureText(l).width <= maxWidth);
      if (allFit) {
        return { fontSize: size, lines };
      }
    }
  }

  ctx.font = `${weight} ${minSize}px ${fontFamily}`;
  const fallbackLines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      fallbackLines.push(current);
      current = word;
    }
  }
  if (current) fallbackLines.push(current);
  return { fontSize: minSize, lines: fallbackLines.slice(0, maxLines + 1) };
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
  radius: number,
  focalX: number,
  focalY: number,
  zoom: number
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
  let baseW = w;
  let baseH = h;

  if (imgRatio > boxRatio) {
    baseH = h;
    baseW = h * imgRatio;
  } else {
    baseW = w;
    baseH = w / imgRatio;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const maxPanX = Math.max(0, drawW - w);
  const maxPanY = Math.max(0, drawH - h);

  const clampedX = Math.min(1, Math.max(0, focalX));
  const clampedY = Math.min(1, Math.max(0, focalY));

  const offsetX = x - maxPanX * clampedX;
  const offsetY = y - maxPanY * clampedY;

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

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
  defaultStoryText,
  defaultUnit,
  defaultDate,
  onExportDataUrl,
  onClose,
}: BduStoryBuilderProps) {
  const initialFields = buildSmartStoryFields(defaultTitle, defaultStoryText);
  const [themeId, setThemeId] = useState<StoryThemeId>('bdu_blue');
  const [dateText, setDateText] = useState<string>(() => formatDateDDMMYYYY(defaultDate));
  const [headline1, setHeadline1] = useState<string>(initialFields.h1);
  const [headline2, setHeadline2] = useState<string>(initialFields.h2);
  const [subtitle, setSubtitle] = useState<string>(initialFields.sub);
  const [unitText, setUnitText] = useState<string>(
    defaultUnit?.trim()
      ? `${defaultUnit.trim()} – Trường Đại học Bình Dương`
      : 'Trường Đại học Bình Dương'
  );

  const [photos, setPhotos] = useState<StoryPhotoItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [draftHydrated, setDraftHydrated] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const datePickerRef = useRef<HTMLInputElement | null>(null);
  const photoRectsRef = useRef<PhotoBoxRect[]>([]);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const latestDraftRef = useRef<StoryBuilderDraft | null>(null);
  const renderSeqRef = useRef<number>(0);
  const dragStateRef = useRef<{
    index: number;
    startClientX: number;
    startClientY: number;
    startFocalX: number;
    startFocalY: number;
    boxW: number;
    boxH: number;
  } | null>(null);

  // Khôi phục bản dựng Story BDU khi quay lại từ trang/tab khác (memory cache + IndexedDB)
  useEffect(() => {
    let cancelled = false;

    const applySaved = (saved: StoryBuilderDraft) => {
      setThemeId(saved.themeId === 'bdu_red' ? 'bdu_red' : 'bdu_blue');
      setDateText(saved.dateText);
      setHeadline1(saved.headline1);
      setHeadline2(saved.headline2);
      setSubtitle(saved.subtitle);
      setUnitText(saved.unitText);
      setPhotos(Array.isArray(saved.photos) ? saved.photos.slice(0, 3) : []);
      setSelectedIdx(typeof saved.selectedIdx === 'number' ? saved.selectedIdx : 0);
    };

    const cached = getCachedStoryDraft();
    if (cached) {
      applySaved(cached);
      setDraftHydrated(true);
      return;
    }

    loadStoryBuilderDraft().then((saved) => {
      if (cancelled) return;
      if (saved) applySaved(saved);
      setDraftHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Tự động lưu bản dựng vào bộ nhớ + IndexedDB (debounce 250ms & flush khi rời trang)
  useEffect(() => {
    if (!draftHydrated) return;

    const nextDraft: StoryBuilderDraft = {
      themeId,
      dateText,
      headline1,
      headline2,
      subtitle,
      unitText,
      photos,
      selectedIdx,
      updatedAt: Date.now(),
    };

    latestDraftRef.current = nextDraft;
    setCachedStoryDraft(nextDraft);

    const timer = window.setTimeout(() => {
      void saveStoryBuilderDraft(nextDraft);
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [draftHydrated, themeId, dateText, headline1, headline2, subtitle, unitText, photos, selectedIdx]);

  useEffect(() => {
    return () => {
      if (latestDraftRef.current) {
        void saveStoryBuilderDraft(latestDraftRef.current);
      }
    };
  }, []);

  function handleResetBuilder() {
    const fresh = buildSmartStoryFields(defaultTitle, defaultStoryText);
    setThemeId('bdu_blue');
    setDateText(formatDateDDMMYYYY(defaultDate));
    setHeadline1(fresh.h1);
    setHeadline2(fresh.h2);
    setSubtitle(fresh.sub);
    setUnitText(
      defaultUnit?.trim()
        ? `${defaultUnit.trim()} – Trường Đại học Bình Dương`
        : 'Trường Đại học Bình Dương'
    );
    setPhotos([]);
    setSelectedIdx(0);
    latestDraftRef.current = null;
    void clearStoryBuilderDraft();
  }

  const getCachedImage = useCallback(async (src: string): Promise<HTMLImageElement> => {
    const cached = imageCacheRef.current.get(src);
    if (cached) return cached;
    const loaded = await loadImage(src);
    imageCacheRef.current.set(src, loaded);
    return loaded;
  }, []);

  const renderCanvas = useCallback(async () => {
    if (!draftHydrated) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mySeq = ++renderSeqRef.current;

    // 0. Tải trước toàn bộ font, logo & ảnh trước khi vẽ để tránh vẽ chồng khi gõ/khôi phục nháp
    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font readiness errors
      }
    }
    if (renderSeqRef.current !== mySeq) return;

    const [logoImg, loadedPairs] = await Promise.all([
      getCachedImage('/bdu-logo.png').catch(() => null),
      Promise.all(
        photos.slice(0, 3).map(async (item) => {
          try {
            const img = await getCachedImage(item.src);
            return { item, img };
          } catch {
            return null;
          }
        })
      ).then((arr) =>
        arr.filter((x): x is { item: StoryPhotoItem; img: HTMLImageElement } => x !== null)
      ),
    ]);
    if (renderSeqRef.current !== mySeq) return;

    // Từ đây trở xuống vẽ đồng bộ 100% (không còn await) -> không bao giờ bị chồng chữ
    // Xuất siêu nét 3x Ultra-HD (3240x5760px) để chữ & ảnh đạt độ nét tuyệt đối khi phóng to
    const EXPORT_SCALE = 3;
    const W = 1080;
    const H = 1920;
    canvas.width = W * EXPORT_SCALE;
    canvas.height = H * EXPORT_SCALE;
    ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if ('textRendering' in ctx) {
      (ctx as CanvasRenderingContext2D & { textRendering?: string }).textRendering =
        'geometricPrecision';
    }

    const theme = STORY_THEMES[themeId];
    const fontFamily = resolveCanvasFontFamily();

    // 1. Nền trắng tinh khiết pha ánh màu nhẹ phía trên
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.4, theme.bgBottom);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Hai dải sóng mềm ở đáy ảnh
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

    const SAFE_X = 76;
    const SAFE_W = W - SAFE_X * 2; // 928px

    // 3. Header: Logo BDU nền trong suốt sắc nét bên trái + Pill ngày bên phải
    if (logoImg) {
      ctx.drawImage(logoImg, SAFE_X - 4, 84, 102, 102);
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

    // 4. Headline 2 dòng + Phụ đề (gọn trong SAFE_W)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let cursorY = 236;

    const h1Text = headline1.trim();
    const h2Text = headline2.trim();

    let sharedHeadlineSize = 86;
    if (h1Text) {
      sharedHeadlineSize = Math.min(
        sharedHeadlineSize,
        measureFittedFontSize(ctx, h1Text, SAFE_W, 86, 30, 800, fontFamily)
      );
    }
    if (h2Text) {
      sharedHeadlineSize = Math.min(
        sharedHeadlineSize,
        measureFittedFontSize(ctx, h2Text, SAFE_W, 86, 30, 800, fontFamily)
      );
    }

    const headlineLineHeight = Math.round(sharedHeadlineSize * 1.15);

    if (h1Text) {
      ctx.fillStyle = theme.line1Color;
      ctx.font = `800 ${sharedHeadlineSize}px ${fontFamily}`;
      ctx.fillText(h1Text, SAFE_X, cursorY);
      cursorY += headlineLineHeight;
    }

    if (h2Text) {
      ctx.fillStyle = theme.line2Color;
      ctx.font = `800 ${sharedHeadlineSize}px ${fontFamily}`;
      ctx.fillText(h2Text, SAFE_X, cursorY);
      cursorY += headlineLineHeight + 10;
    }

    const subText = subtitle.trim();
    if (subText) {
      const fittedSub = fitWrappedText(ctx, subText, SAFE_W, 2, 34, 22, 700, fontFamily);
      ctx.fillStyle = '#1E293B';
      ctx.font = `700 ${fittedSub.fontSize}px ${fontFamily}`;
      for (const line of fittedSub.lines) {
        ctx.fillText(line, SAFE_X, cursorY + 4);
        cursorY += Math.round(fittedSub.fontSize * 1.38);
      }
      cursorY += 12;
    }

    // 5. Lưới 1–3 ảnh thật (lưu lại tọa độ để hỗ trợ kéo trực tiếp trên Canvas)
    const gridX = SAFE_X;
    const gridW = SAFE_W;
    const gridY = Math.max(520, cursorY + 14);
    const gridH = 1480 - gridY;
    const gap = 24;

    const rects: PhotoBoxRect[] = [];

    if (loadedPairs.length === 0) {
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
    } else if (loadedPairs.length === 1) {
      rects.push({ index: 0, x: gridX, y: gridY, w: gridW, h: gridH });
      drawCoverImage(
        ctx,
        loadedPairs[0].img,
        gridX,
        gridY,
        gridW,
        gridH,
        28,
        loadedPairs[0].item.focalX,
        loadedPairs[0].item.focalY,
        loadedPairs[0].item.zoom
      );
    } else if (loadedPairs.length === 2) {
      const topH = Math.round(gridH * 0.56);
      const botH = gridH - topH - gap;
      rects.push({ index: 0, x: gridX, y: gridY, w: gridW, h: topH });
      rects.push({ index: 1, x: gridX, y: gridY + topH + gap, w: gridW, h: botH });

      drawCoverImage(
        ctx,
        loadedPairs[0].img,
        gridX,
        gridY,
        gridW,
        topH,
        28,
        loadedPairs[0].item.focalX,
        loadedPairs[0].item.focalY,
        loadedPairs[0].item.zoom
      );
      drawCoverImage(
        ctx,
        loadedPairs[1].img,
        gridX,
        gridY + topH + gap,
        gridW,
        botH,
        28,
        loadedPairs[1].item.focalX,
        loadedPairs[1].item.focalY,
        loadedPairs[1].item.zoom
      );
    } else {
      const topH = Math.round(gridH * 0.56);
      const botH = gridH - topH - gap;
      const halfW = (gridW - gap) / 2;

      rects.push({ index: 0, x: gridX, y: gridY, w: gridW, h: topH });
      rects.push({ index: 1, x: gridX, y: gridY + topH + gap, w: halfW, h: botH });
      rects.push({ index: 2, x: gridX + halfW + gap, y: gridY + topH + gap, w: halfW, h: botH });

      drawCoverImage(
        ctx,
        loadedPairs[0].img,
        gridX,
        gridY,
        gridW,
        topH,
        28,
        loadedPairs[0].item.focalX,
        loadedPairs[0].item.focalY,
        loadedPairs[0].item.zoom
      );
      drawCoverImage(
        ctx,
        loadedPairs[1].img,
        gridX,
        gridY + topH + gap,
        halfW,
        botH,
        26,
        loadedPairs[1].item.focalX,
        loadedPairs[1].item.focalY,
        loadedPairs[1].item.zoom
      );
      drawCoverImage(
        ctx,
        loadedPairs[2].img,
        gridX + halfW + gap,
        gridY + topH + gap,
        halfW,
        botH,
        26,
        loadedPairs[2].item.focalX,
        loadedPairs[2].item.focalY,
        loadedPairs[2].item.zoom
      );
    }

    photoRectsRef.current = rects;

    // 6. Dòng tên Khoa / Đơn vị trên dải sóng vàng
    const cleanUnit = unitText.trim();
    if (cleanUnit) {
      const unitSize = measureFittedFontSize(ctx, cleanUnit, W - 120, 32, 22, 700, fontFamily);
      ctx.fillStyle = theme.footerTextColor;
      ctx.font = `700 ${unitSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanUnit, W / 2, 1552);
    }
  }, [draftHydrated, themeId, dateText, headline1, headline2, subtitle, unitText, photos, getCachedImage]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  function handleAddPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 3 - photos.length);
    files.forEach((file, offset) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const item: StoryPhotoItem = {
            id: `${Date.now()}-${offset}-${Math.random().toString(36).slice(2, 6)}`,
            src: reader.result,
            focalX: 0.5,
            focalY: 0.35,
            zoom: 1,
          };
          setPhotos((prev) => [...prev, item].slice(0, 3));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  }

  function movePhoto(fromIdx: number, toIdx: number) {
    if (toIdx < 0 || toIdx >= photos.length) return;
    setPhotos((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setSelectedIdx(toIdx);
  }

  function removePhoto(idx: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
  }

  function updatePhoto(idx: number, patch: Partial<StoryPhotoItem>) {
    setPhotos((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  // Kéo trực tiếp trên Canvas để di chuyển vùng hiển thị của từng ảnh (tính theo hệ tọa độ 1080x1920)
  function handleCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || photos.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1080 / rect.width;
    const scaleY = 1920 / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const hit = photoRectsRef.current.find(
      (b) => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h
    );
    if (!hit || !photos[hit.index]) return;

    setSelectedIdx(hit.index);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      index: hit.index,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startFocalX: photos[hit.index].focalX,
      startFocalY: photos[hit.index].focalY,
      boxW: hit.w / scaleX,
      boxH: hit.h / scaleY,
    };
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    // Kéo sang phải -> hiển thị phần bên trái ảnh (giảm focalX), kéo xuống -> hiển thị phần trên ảnh (giảm focalY)
    const nextX = Math.min(1, Math.max(0, drag.startFocalX - dx / Math.max(80, drag.boxW * 0.9)));
    const nextY = Math.min(1, Math.max(0, drag.startFocalY - dy / Math.max(80, drag.boxH * 0.9)));

    updatePhoto(drag.index, { focalX: nextX, focalY: nextY });
  }

  function handleCanvasPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const slug = (headline1 || subtitle || 'story-bdu')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);

    const filename = `bdu-story-${slug || 'official'}.png`;

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'image/png');
  }

  function openDatePicker() {
    const el = datePickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      el.showPicker();
    } else {
      el.focus();
      el.click();
    }
  }

  function toIsoDate(ddmmyyyy: string): string {
    const m = ddmmyyyy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  }

  function handleApplyToPreview() {
    const canvas = canvasRef.current;
    if (!canvas || !onExportDataUrl) return;
    onExportDataUrl(canvas.toDataURL('image/jpeg', 0.94));
  }

  const activePhoto = photos[selectedIdx] ?? null;

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-[#F5C6D7] bg-[#FFFFFF] p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-[#F5DDE5] pb-2">
        <h3 className="text-xs font-bold text-[#2D2328]">Ghép khung Story BDU</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleResetBuilder}
            title="Làm mới khung Story"
            aria-label="Làm mới khung Story"
            className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Chọn 1-3 ảnh thật + đổi vị trí + chọn ảnh để zoom/căn khung */}
      <div className="space-y-2">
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
            {photos.map((photo, idx) => {
              const isSelected = idx === selectedIdx;
              return (
                <div
                  key={photo.id}
                  onClick={() => setSelectedIdx(idx)}
                  className={`relative cursor-pointer overflow-hidden rounded-xl border-2 bg-[#FFF8FA] transition ${
                    isSelected ? 'border-[#E87AA4]' : 'border-[#F5DDE5]'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.src}
                      alt={`Ảnh ${idx + 1}`}
                      style={{
                        objectPosition: `${Math.round(photo.focalX * 100)}% ${Math.round(photo.focalY * 100)}%`,
                      }}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* Nút đổi vị trí trái/phải + xóa */}
                  <div className="absolute top-1 right-1 left-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-0.5">
                      {idx > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePhoto(idx, idx - 1);
                          }}
                          title="Đưa lên trước"
                          className="rounded-full bg-black/65 p-1 text-white hover:bg-black"
                        >
                          <ArrowLeft className="h-2.5 w-2.5" />
                        </button>
                      ) : null}
                      {idx < photos.length - 1 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePhoto(idx, idx + 1);
                          }}
                          title="Đưa ra sau"
                          className="rounded-full bg-black/65 p-1 text-white hover:bg-black"
                        >
                          <ArrowRight className="h-2.5 w-2.5" />
                        </button>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePhoto(idx);
                      }}
                      aria-label="Xóa ảnh"
                      className="rounded-full bg-black/65 p-1 text-white hover:bg-red-600"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>

                  <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    {idx === 0 ? 'Ảnh chính' : `Ảnh ${idx + 1}`}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Thanh điều chỉnh Zoom + Căn vùng cho ảnh đang chọn */}
        {activePhoto ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2D2328]">
              <ZoomIn className="h-3.5 w-3.5 text-[#E87AA4]" />
              <span>{selectedIdx === 0 ? 'Ảnh chính' : `Ảnh ${selectedIdx + 1}`}:</span>
            </span>

            <input
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={activePhoto.zoom}
              onChange={(e) => updatePhoto(selectedIdx, { zoom: Number(e.target.value) })}
              aria-label="Phóng to ảnh"
              className="h-1.5 flex-1 cursor-pointer accent-[#E87AA4]"
            />

            <span className="w-10 text-right font-semibold text-[#7A636E]">
              {Math.round(activePhoto.zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() =>
                updatePhoto(selectedIdx, { focalX: 0.5, focalY: 0.35, zoom: 1 })
              }
              title="Đặt lại khung ảnh"
              className="inline-flex items-center gap-0.5 rounded-lg border border-[#F5DDE5] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#7A636E] hover:text-[#2D2328]"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Đặt lại</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Form chỉnh nhanh chữ trên Story — bố cục gọn, không bị cắt chữ */}
      <div className="space-y-2.5">
        <div className="space-y-1.5">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A636E]">
            Tiêu đề trên khung
          </label>
          <input
            type="text"
            value={headline1}
            onChange={(e) => setHeadline1(e.target.value)}
            placeholder="Dòng 1 (VD: Break the ice)"
            className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={headline2}
            onChange={(e) => setHeadline2(e.target.value)}
            placeholder="Dòng 2 (VD: Speak up!)"
            className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A636E]">
            Phụ đề
          </label>
          <textarea
            rows={2}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Mô tả ngắn hiển thị dưới tiêu đề..."
            className="w-full resize-none rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A636E]">
            Đơn vị đáy ảnh
          </label>
          <input
            type="text"
            value={unitText}
            onChange={(e) => setUnitText(e.target.value)}
            placeholder="VD: Khoa Kinh tế – Trường Đại học Bình Dương"
            className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A636E]">
              Ngày
            </label>
            <div className="relative flex items-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] pr-1.5 focus-within:border-[#E87AA4] focus-within:bg-white">
              <input
                type="text"
                value={dateText}
                onChange={(e) => setDateText(e.target.value)}
                placeholder="22/12/2026"
                className="w-full min-w-0 bg-transparent px-3 py-1.5 text-xs font-semibold text-[#2D2328] focus:outline-none"
              />
              <button
                type="button"
                onClick={openDatePicker}
                title="Chọn ngày từ lịch"
                aria-label="Chọn ngày từ lịch"
                className="shrink-0 rounded-lg p-1 text-[#7A636E] hover:text-[#E87AA4]"
              >
                <Calendar className="h-3.5 w-3.5" />
              </button>
              <input
                ref={datePickerRef}
                type="date"
                tabIndex={-1}
                value={toIsoDate(dateText)}
                onChange={(e) => {
                  if (e.target.value) setDateText(formatDateDDMMYYYY(e.target.value));
                }}
                className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A636E]">
              Màu khung
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
              {(
                [
                  { id: 'bdu_blue' as const, label: 'Xanh', dot: 'bg-[#2563EB]' },
                  { id: 'bdu_red' as const, label: 'Đỏ', dot: 'bg-[#DC2626]' },
                ] as const
              ).map((opt) => {
                const active = themeId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setThemeId(opt.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#E87AA4] text-white shadow-xs'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Canvas trực tiếp */}
      <div className="flex justify-center rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-2">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className={`max-h-[440px] w-auto touch-none rounded-xl shadow-md ${
            photos.length > 0 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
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
          <span>Tải PNG</span>
        </button>
      </div>
    </div>
  );
}
