'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Monitor,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  Smartphone,
  Sparkles,
  ThumbsUp,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  Content,
  ContentMethod,
  ContentStatus,
  ContentType,
  Faculty,
  GoldenSlot,
  StyleSample,
} from '@/lib/db';
import {
  BDU_ADDRESS,
  BDU_ADMISSIONS_URL,
  BDU_POSTER_PRESETS,
  getBduPosterPreset,
  getTodayInVietnam,
  GOLDEN_SLOTS,
  STATUS_LABELS,
  type PosterPresetId,
} from '@/lib/bdu-rules';
import { usePersistedDraft } from '@/lib/use-persisted-draft';

interface AiOutput {
  caption_final: string;
  poster_brief: string;
  story_text: string;
  cta_suggestion: string;
  styleSamplesUsed: number;
  model: string;
}

type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
type PosterStyleMode = 'clean' | 'poster';
type PreviewDevice = 'desktop' | 'mobile';

interface GeneratedImageResult {
  dataUrl: string;
  mimeType: string;
  model: string;
  aspectRatio: AspectRatio;
}

const ASPECT_RATIO_OPTIONS: Array<{ value: AspectRatio; label: string }> = [
  { value: '1:1', label: '1:1 Vuông' },
  { value: '4:5', label: '4:5 Dọc' },
  { value: '9:16', label: '9:16 Story' },
  { value: '16:9', label: '16:9 Cover' },
];

interface AiStudioDraft extends Record<string, unknown> {
  editingContentId: string | null;
  method: ContentMethod;
  type: ContentType;
  title: string;
  source_text: string;
  reference_caption: string;
  source_url: string;
  cta_url: string;
  faculty_id: string;
  contact_person: string;
  output: AiOutput | null;
  saveStatus: ContentStatus;
  scheduledDate: string;
  scheduledSlot: GoldenSlot | '';
  imageAspectRatio: AspectRatio;
  imageStyleMode: PosterStyleMode;
  imagePreset: PosterPresetId;
  imageCustomPrompt: string;
}

const INITIAL_DRAFT: AiStudioDraft = {
  editingContentId: null,
  method: 'event',
  type: 'post',
  title: '',
  source_text: '',
  reference_caption: '',
  source_url: '',
  cta_url: '',
  faculty_id: '',
  contact_person: '',
  output: null,
  saveStatus: 'editing',
  scheduledDate: '',
  scheduledSlot: '',
  imageAspectRatio: '1:1',
  imageStyleMode: 'clean',
  imagePreset: 'admissions',
  imageCustomPrompt: '',
};

const STORAGE_KEY = 'hangtr_draft_ai_studio_v1';

type CopyField = 'caption' | 'poster' | 'story' | 'cta';

const SAVE_STATUS_OPTIONS: ContentStatus[] = ['editing', 'design', 'idea', 'scheduled'];

function renderCaptionWithHashtags(text: string) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/gu);
  return parts.map((part, idx) =>
    part.startsWith('#') ? (
      <span key={idx} className="font-medium text-[#1877F2]">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function AiStudioClient() {
  const {
    value: draft,
    updateDraft,
    clearDraft,
    hydrated,
    lastSavedAt,
  } = usePersistedDraft<AiStudioDraft>(STORAGE_KEY, INITIAL_DRAFT, { debounceMs: 300 });

  const {
    editingContentId,
    method,
    type,
    title,
    source_text: sourceText,
    reference_caption: referenceCaption,
    source_url: sourceUrl,
    cta_url: ctaUrl,
    faculty_id: facultyId,
    contact_person: contactPerson,
    output,
    saveStatus,
    scheduledDate,
    scheduledSlot,
    imageAspectRatio,
    imageStyleMode,
    imagePreset,
    imageCustomPrompt,
  } = draft;

  const activePreset = getBduPosterPreset(imagePreset);

  // Faculties & resumable contents from Neon
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loadingFaculties, setLoadingFaculties] = useState(false);
  const [resumableContents, setResumableContents] = useState<Content[]>([]);
  const [loadingContents, setLoadingContents] = useState(false);

  // Generation & save state
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<CopyField | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // UI toggles (Meta Business Suite style)
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [sourcePanelOpen, setSourcePanelOpen] = useState(true);
  const [aiImagePanelOpen, setAiImagePanelOpen] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [expandPreviewCaption, setExpandPreviewCaption] = useState(false);

  // Image state (local upload or AI-generated, kept in memory to protect localStorage quota)
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageErrorMsg, setImageErrorMsg] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<GeneratedImageResult | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadResumableContents = useCallback(async () => {
    setLoadingContents(true);
    try {
      const res = await fetch('/api/contents', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { contents?: Content[] };
      if (Array.isArray(data.contents)) {
        const filtered = data.contents.filter(
          (c) => c.status === 'editing' || c.status === 'idea' || c.status === 'design'
        );
        setResumableContents(filtered);
      }
    } catch {
      // Bỏ qua lỗi tải danh sách bản ghi
    } finally {
      setLoadingContents(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadFaculties() {
      setLoadingFaculties(true);
      try {
        const res = await fetch('/api/faculties', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { faculties?: Faculty[] };
        if (mounted && Array.isArray(data.faculties)) {
          setFaculties(data.faculties);
        }
      } catch {
        // Bỏ qua lỗi tải danh sách Khoa
      } finally {
        if (mounted) setLoadingFaculties(false);
      }
    }
    loadFaculties();
    loadResumableContents();
    return () => {
      mounted = false;
    };
  }, [loadResumableContents]);

  const applyContentToDraft = useCallback(
    (item: Content) => {
      const hasExistingOutput = Boolean(item.caption_final || item.poster_brief);
      updateDraft({
        editingContentId: String(item.id),
        method: item.method,
        type: item.type,
        title: item.title,
        source_text: item.source_text ?? '',
        reference_caption: '',
        source_url: item.source_url ?? '',
        cta_url: item.cta_url ?? '',
        faculty_id: item.faculty_id != null ? String(item.faculty_id) : '',
        contact_person: item.contact_person ?? '',
        output: hasExistingOutput
          ? {
              caption_final: item.caption_final ?? '',
              poster_brief: item.poster_brief ?? '',
              story_text: '',
              cta_suggestion: item.cta_url ? `Xem thêm: ${item.cta_url}` : '',
              styleSamplesUsed: 0,
              model: 'neon-saved',
            }
          : null,
        saveStatus: item.status === 'published' ? 'editing' : item.status,
        scheduledDate: item.scheduled_date ?? '',
        scheduledSlot: item.scheduled_slot ?? '',
        imageAspectRatio: item.type === 'story' ? '9:16' : '1:1',
      });
      setErrorMsg(null);
      setSavedNotice(`Đã nạp bản ghi "${item.title}" từ Neon để tiếp tục biên tập.`);
    },
    [updateDraft]
  );

  // Xử lý query params khi điều hướng từ Sổ tay Khoa, Kho văn phong hoặc Takenote
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetContentId = params.get('contentId');
    const targetMethod = params.get('method');
    const targetFacultyId = params.get('faculty_id');
    const targetStyleSampleId = params.get('style_sample_id');

    if (targetContentId && resumableContents.length > 0) {
      const found = resumableContents.find((c) => String(c.id) === targetContentId);
      if (found) {
        applyContentToDraft(found);
        window.history.replaceState({}, '', '/ai-studio');
      }
      return;
    }

    if (targetMethod === 'faculty' || targetFacultyId) {
      if (targetFacultyId && loadingFaculties) return;
      const fac = targetFacultyId
        ? faculties.find((f) => String(f.id) === targetFacultyId)
        : null;
      const facContact = fac
        ? [fac.contact_name, fac.contact_phone].filter(Boolean).join(' · ')
        : '';
      updateDraft({
        method: 'faculty',
        faculty_id: targetFacultyId ?? '',
        ...(facContact ? { contact_person: facContact } : {}),
      });
      if (fac) {
        setSavedNotice(`Đã chọn sẵn tab "Từ Fanpage Khoa" — ${fac.name}.`);
      }
      window.history.replaceState({}, '', '/ai-studio');
      return;
    }

    if (targetStyleSampleId) {
      let cancelled = false;
      (async () => {
        try {
          const res = await fetch('/api/style-samples', { cache: 'no-store' });
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as { samples?: StyleSample[] };
          const sample = data.samples?.find((s) => String(s.id) === targetStyleSampleId);
          if (sample && !cancelled) {
            updateDraft({
              method: 'event',
              reference_caption: sample.content,
            });
            setSavedNotice(`Đã nạp bài hay "${sample.title}" vào ô Caption tham khảo.`);
            window.history.replaceState({}, '', '/ai-studio');
          }
        } catch {
          // Bỏ qua lỗi nạp mẫu
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [
    hydrated,
    resumableContents,
    faculties,
    loadingFaculties,
    applyContentToDraft,
    updateDraft,
  ]);

  const selectedFaculty = faculties.find((f) => String(f.id) === facultyId) ?? null;
  const activeMediaUrl = generatedImage?.dataUrl || uploadedPreviewUrl || null;
  const liveCaption = output?.caption_final ?? '';
  const liveStoryText = output?.story_text ?? '';

  const hasAnyDraftContent = Boolean(
    title.trim() ||
      sourceText.trim() ||
      referenceCaption.trim() ||
      sourceUrl.trim() ||
      ctaUrl.trim() ||
      contactPerson.trim() ||
      output ||
      editingContentId
  );

  function handleSelectType(nextType: ContentType) {
    updateDraft({
      type: nextType,
      cta_url: nextType === 'story' && !ctaUrl.trim() ? BDU_ADMISSIONS_URL : ctaUrl,
      imageAspectRatio: nextType === 'story' ? '9:16' : '1:1',
    });
  }

  function handleFacultyChange(nextId: string) {
    const fac = faculties.find((f) => String(f.id) === nextId);
    let nextContact = contactPerson;
    if (fac && !contactPerson.trim()) {
      const contact = [fac.contact_name, fac.contact_phone].filter(Boolean).join(' · ');
      if (contact) nextContact = contact;
    }
    updateDraft({ faculty_id: nextId, contact_person: nextContact });
  }

  function handleClearDraft() {
    clearDraft();
    setErrorMsg(null);
    setSavedNotice(null);
    setGeneratedImage(null);
    setUploadedPreviewUrl(null);
    setImageErrorMsg(null);
    setSourcePanelOpen(true);
  }

  function handleLocalFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPreviewUrl(reader.result);
        setGeneratedImage(null);
        setImageErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function updateCaptionDirect(nextText: string) {
    updateDraft({
      output: output
        ? { ...output, caption_final: nextText }
        : {
            caption_final: nextText,
            poster_brief: '',
            story_text: '',
            cta_suggestion: ctaUrl ? `Xem thêm: ${ctaUrl}` : '',
            styleSamplesUsed: 0,
            model: 'manual',
          },
    });
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceText.trim() && !title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề hoặc nội dung nguồn.');
      return;
    }

    setGenerating(true);
    setErrorMsg(null);
    setSavedNotice(null);

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          type,
          title: title.trim(),
          source_text: sourceText.trim(),
          source_url: sourceUrl.trim() || null,
          cta_url: ctaUrl.trim() || null,
          faculty_id: method === 'faculty' && facultyId ? facultyId : null,
          contact_person: contactPerson.trim() || null,
          reference_caption: method === 'event' ? referenceCaption.trim() || null : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể biên tập bằng AI.');
        return;
      }

      updateDraft({
        output: data as AiOutput,
        saveStatus: method === 'faculty' ? 'design' : 'editing',
      });
      setSourcePanelOpen(false);
    } catch {
      setErrorMsg('Lỗi kết nối tới server AI.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerateImage() {
    const brief = output?.poster_brief?.trim() || '';
    if (!brief && !title.trim() && !imageCustomPrompt.trim()) {
      setImageErrorMsg('Vui lòng nhập tiêu đề, tạo Brief poster hoặc ghi mô tả ảnh.');
      return;
    }

    setGeneratingImage(true);
    setImageErrorMsg(null);

    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          poster_brief: brief,
          custom_prompt: imageCustomPrompt.trim(),
          aspect_ratio: imageAspectRatio,
          style_mode: imageStyleMode,
          preset: imagePreset,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImageErrorMsg(data.error || 'Không thể tạo ảnh bằng AI.');
        return;
      }
      setGeneratedImage(data as GeneratedImageResult);
      setUploadedPreviewUrl(null);
    } catch {
      setImageErrorMsg('Lỗi kết nối tới server tạo ảnh AI.');
    } finally {
      setGeneratingImage(false);
    }
  }

  function handleDownloadImage() {
    if (!generatedImage) return;
    const ext = generatedImage.mimeType.includes('jpeg') ? 'jpg' : 'png';
    const slug = (title.trim() || 'poster-bdu')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    const link = document.createElement('a');
    link.href = generatedImage.dataUrl;
    link.download = `bdu-${slug || 'poster'}-${generatedImage.aspectRatio.replace(':', 'x')}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleCopy(field: CopyField, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      // Ignore clipboard error
    }
  }

  async function handleSaveToContents(overrideStatus?: ContentStatus) {
    if (saving) return;
    const captionToSave = output?.caption_final?.trim() || '';
    if (!captionToSave && !title.trim() && !sourceText.trim()) {
      setErrorMsg('Vui lòng nhập nội dung hoặc biên tập bằng AI trước khi lưu.');
      return;
    }

    const finalStatus = overrideStatus ?? saveStatus;
    const finalTitle =
      title.trim() ||
      captionToSave.split('\n')[0]?.replace(/[#*]/g, '').trim().slice(0, 120) ||
      'Nội dung từ AI Studio';

    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);

    const payload = {
      title: finalTitle,
      type,
      method,
      faculty_id: method === 'faculty' && facultyId ? facultyId : null,
      source_text: sourceText.trim() || null,
      source_url: sourceUrl.trim() || null,
      cta_url: ctaUrl.trim() || null,
      caption_final:
        type === 'story' && output?.story_text
          ? `${captionToSave}\n\n[Story]\n${output.story_text}`.trim()
          : captionToSave || null,
      poster_brief: output?.poster_brief || null,
      contact_person: contactPerson.trim() || null,
      status: finalStatus,
      scheduled_date: scheduledDate || null,
      scheduled_slot: scheduledDate && scheduledSlot ? scheduledSlot : null,
    };

    try {
      const isUpdating = Boolean(editingContentId);
      const endpoint = isUpdating ? `/api/contents/${editingContentId}` : '/api/contents';
      const httpMethod = isUpdating ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method: httpMethod,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu vào Takenote / Lịch.');
        return;
      }

      if (!isUpdating && data.content?.id != null) {
        updateDraft({ editingContentId: String(data.content.id) });
      }

      await loadResumableContents();

      setSavedNotice(
        data.warningMessage ||
          (isUpdating
            ? `Đã cập nhật "${finalTitle}" (${STATUS_LABELS[finalStatus]}) trên Neon.`
            : `Đã lưu "${finalTitle}" (${STATUS_LABELS[finalStatus]}) vào Neon.`)
      );
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu vào Neon.');
    } finally {
      setSaving(false);
    }
  }

  const previewLines = liveCaption.split('\n');
  const isCaptionLong = liveCaption.length > 280 || previewLines.length > 5;
  const displayedPreviewCaption =
    !expandPreviewCaption && isCaptionLong
      ? `${previewLines.slice(0, 5).join('\n').slice(0, 260).trimEnd()}...`
      : liveCaption;

  return (
    <div className="space-y-4">
      {/* Header gọn kiểu Meta Business Suite */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2D2328]">Tạo bài viết · AI Studio</h1>
            {hydrated && hasAnyDraftContent ? (
              <p className="text-[11px] text-[#7A636E]">
                {lastSavedAt
                  ? 'Đã tự lưu nháp trên trình duyệt'
                  : 'Đã khôi phục bản nháp gần nhất'}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {output && output.styleSamplesUsed > 0 ? (
            <span className="rounded-full bg-[#FCEAF0] px-3 py-1 text-xs font-medium text-[#B83B6E] ring-1 ring-[#F5DDE5]">
              Học {output.styleSamplesUsed} mẫu văn phong BDU
            </span>
          ) : null}

          {hasAnyDraftContent ? (
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#7A636E] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Xóa nháp</span>
            </button>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {savedNotice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-2.5 text-xs font-medium text-[#1E7A45]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E7A45] ring-1 ring-[#C5EBD5]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Làm bài mới</span>
            </button>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1 font-semibold text-[#1E7A45] underline"
            >
              <span>Sang Takenote &amp; Lịch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}

      {/* Bố cục 2 cột kiểu Meta Business Suite: Trái = Trình soạn thảo, Phải = Xem trước Facebook */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        {/* CỘT TRÁI: Các thẻ soạn thảo xếp dọc */}
        <div className="space-y-4 xl:col-span-7">
          {/* THẺ 1: Đăng lên / Nguồn biên tập AI */}
          <section className="overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5DDE5] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FCEAF0] text-[11px] font-bold text-[#B83B6E]">
                  BDU
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#2D2328]">Đăng lên · Đại học Bình Dương</h2>
                  <p className="text-[11px] text-[#7A636E]">
                    {editingContentId
                      ? `Đang sửa tiếp bản ghi #${editingContentId}`
                      : 'Chọn nguồn bài & biên tập bằng AI'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSelectType('post')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      type === 'post' ? 'bg-[#E87AA4] text-white' : 'text-[#7A636E]'
                    }`}
                  >
                    Post
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectType('story')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      type === 'story' ? 'bg-[#E87AA4] text-white' : 'text-[#7A636E]'
                    }`}
                  >
                    Story
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSourcePanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-[11px] font-semibold text-[#7A636E] hover:bg-[#FCEAF0]"
                >
                  {sourcePanelOpen ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Thu gọn nguồn</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Mở nguồn AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {sourcePanelOpen ? (
              <form onSubmit={handleGenerate} className="space-y-3 p-4">
                {/* Chọn bản ghi có sẵn từ Neon */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2">
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#E87AA4]" />
                  <select
                    aria-label="Chọn bản ghi từ Neon để sửa tiếp"
                    value={editingContentId ?? ''}
                    onChange={(e) => {
                      const id = e.target.value;
                      if (!id) {
                        updateDraft({ editingContentId: null });
                        return;
                      }
                      const found = resumableContents.find((c) => String(c.id) === id);
                      if (found) applyContentToDraft(found);
                    }}
                    className="flex-1 bg-transparent text-xs font-medium text-[#2D2328] focus:outline-none"
                  >
                    <option value="">
                      {loadingContents
                        ? 'Đang tải danh sách Neon...'
                        : `-- Tạo bài mới hoặc mở tiếp từ Neon (${resumableContents.length} bài) --`}
                    </option>
                    {resumableContents.map((item) => (
                      <option key={String(item.id)} value={String(item.id)}>
                        [{STATUS_LABELS[item.status]}] {item.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={loadResumableContents}
                    disabled={loadingContents}
                    title="Tải lại danh sách từ Neon"
                    className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingContents ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Tab 2 phương thức */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
                  <button
                    type="button"
                    onClick={() => updateDraft({ method: 'event' })}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      method === 'event'
                        ? 'bg-[#E87AA4] text-white shadow-sm'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Sự kiện / Thông báo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateDraft({ method: 'faculty' })}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      method === 'faculty'
                        ? 'bg-[#E87AA4] text-white shadow-sm'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>Từ Fanpage Khoa</span>
                  </button>
                </div>

                {method === 'faculty' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="ai-faculty"
                      value={facultyId}
                      onChange={(e) => handleFacultyChange(e.target.value)}
                      className="flex-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                    >
                      <option value="">
                        {loadingFaculties ? 'Đang tải danh sách Khoa...' : '-- Chọn Khoa trực thuộc --'}
                      </option>
                      {faculties.map((fac) => (
                        <option key={String(fac.id)} value={String(fac.id)}>
                          {fac.name}
                        </option>
                      ))}
                    </select>
                    {selectedFaculty?.fanpage_url ? (
                      <a
                        href={selectedFaculty.fanpage_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FCEAF0] px-3 py-2 text-xs font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                      >
                        <span>Mở Fanpage</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                ) : null}

                <input
                  id="ai-title"
                  type="text"
                  value={title}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  placeholder={
                    method === 'faculty'
                      ? 'Tiêu đề bài viết (VD: Tuyển sinh ngành Logistics — Khoa Kinh tế)'
                      : 'Tiêu đề bài viết / Thông báo sự kiện...'
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />

                <textarea
                  id="ai-source"
                  rows={4}
                  value={sourceText}
                  onChange={(e) => updateDraft({ source_text: e.target.value })}
                  placeholder={
                    method === 'faculty'
                      ? 'Dán nội dung bài viết gốc từ Fanpage Khoa vào đây...'
                      : 'Dán nội dung thông báo, thời gian, địa điểm, đối tượng tham gia...'
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />

                {method === 'event' ? (
                  <textarea
                    id="ai-ref"
                    rows={2}
                    value={referenceCaption}
                    onChange={(e) => updateDraft({ reference_caption: e.target.value })}
                    placeholder="Caption tham khảo từ đầu mối / Kho văn phong (tuỳ chọn)..."
                    className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                ) : null}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    id="ai-url"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => updateDraft({ source_url: e.target.value })}
                    placeholder="Link bài gốc (tuỳ chọn)"
                    className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                  <input
                    id="ai-contact"
                    type="text"
                    value={contactPerson}
                    onChange={(e) => updateDraft({ contact_person: e.target.value })}
                    placeholder="Đầu mối liên hệ"
                    className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                  <div className="flex items-center gap-1">
                    <input
                      id="ai-cta"
                      type="url"
                      value={ctaUrl}
                      onChange={(e) => updateDraft({ cta_url: e.target.value })}
                      placeholder="Link CTA Xem thêm"
                      className="min-w-0 flex-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      title="Dùng link Tuyển sinh BDU"
                      onClick={() => updateDraft({ cta_url: BDU_ADMISSIONS_URL })}
                      className="rounded-xl border border-[#F5DDE5] bg-[#FCEAF0] px-2 py-1.5 text-[11px] font-semibold text-[#B83B6E]"
                    >
                      BDU
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={generating || (!sourceText.trim() && !title.trim())}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:opacity-50"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang biên tập bằng AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Biên tập bằng AI</span>
                    </>
                  )}
                </button>
              </form>
            ) : null}
          </section>

          {/* THẺ 2: File phương tiện (giống Meta Business Suite: Tải ảnh lên hoặc Tạo ảnh AI) */}
          <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#2D2328]">File phương tiện</h2>
                <p className="text-[11px] text-[#7A636E]">
                  Tải ảnh poster từ máy để xem trước hoặc tạo ảnh bằng AI chuẩn BDU.
                </p>
              </div>
              {activeMediaUrl ? (
                <div className="flex items-center gap-1.5">
                  {generatedImage ? (
                    <button
                      type="button"
                      onClick={handleDownloadImage}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-2.5 py-1.5 text-xs font-semibold text-[#B83B6E]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải PNG</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setGeneratedImage(null);
                      setUploadedPreviewUrl(null);
                    }}
                    className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1.5 text-[#7A636E] hover:text-red-600"
                    title="Gỡ ảnh xem trước"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLocalFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs font-semibold text-[#2D2328] transition hover:bg-[#FCEAF0]"
              >
                <Upload className="h-3.5 w-3.5 text-[#E87AA4]" />
                <span>Thêm ảnh từ máy</span>
              </button>

              <button
                type="button"
                onClick={() => setAiImagePanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  aiImagePanelOpen
                    ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                    : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#2D2328] hover:bg-[#FCEAF0]'
                }`}
              >
                <Wand2 className="h-3.5 w-3.5 text-[#E87AA4]" />
                <span>Tạo ảnh Poster bằng AI</span>
                {aiImagePanelOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {aiImagePanelOpen ? (
              <div className="mt-3 space-y-2.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3">
                <div className="flex flex-wrap gap-1.5">
                  {BDU_POSTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateDraft({ imagePreset: preset.id })}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        imagePreset === preset.id
                          ? 'border-[#E87AA4] bg-[#E87AA4] text-white'
                          : 'border-[#F5DDE5] bg-white text-[#7A636E] hover:text-[#2D2328]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#7A636E]">
                  {activePreset.paletteSummary} · Chừa 15% trên logo BDU &amp; 10% đáy footer (
                  {BDU_ADDRESS}).
                </p>

                <div className="flex flex-wrap items-center gap-1.5">
                  {ASPECT_RATIO_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateDraft({ imageAspectRatio: opt.value })}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        imageAspectRatio === opt.value
                          ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                          : 'border-[#F5DDE5] bg-white text-[#7A636E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                  <div className="ml-auto inline-flex rounded-lg border border-[#F5DDE5] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => updateDraft({ imageStyleMode: 'clean' })}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        imageStyleMode === 'clean' ? 'bg-[#E87AA4] text-white' : 'text-[#7A636E]'
                      }`}
                    >
                      Nền sạch
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ imageStyleMode: 'poster' })}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        imageStyleMode === 'poster' ? 'bg-[#E87AA4] text-white' : 'text-[#7A636E]'
                      }`}
                    >
                      Poster
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={imageCustomPrompt}
                    onChange={(e) => updateDraft({ imageCustomPrompt: e.target.value })}
                    placeholder="Mô tả phong cách thêm (VD: 3D hoạt hình, sinh viên năng động...)"
                    className="flex-1 rounded-xl border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generatingImage}
                    onClick={handleGenerateImage}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592] disabled:opacity-60"
                  >
                    {generatingImage ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Đang vẽ...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-3.5 w-3.5" />
                        <span>Tạo ảnh</span>
                      </>
                    )}
                  </button>
                </div>

                {imageErrorMsg ? (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {imageErrorMsg}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* THẺ 3: Chi tiết bài viết — Văn bản (Caption) + Dropdown Brief/Story/CTA */}
          <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#2D2328]">Chi tiết bài viết · Văn bản</h2>
              <button
                type="button"
                disabled={!liveCaption}
                onClick={() => handleCopy('caption', liveCaption)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0] disabled:opacity-40"
              >
                {copiedField === 'caption' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#1E7A45]" />
                    <span>Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Caption</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              rows={8}
              value={liveCaption}
              onChange={(e) => updateCaptionDirect(e.target.value)}
              placeholder="Gõ trực tiếp caption hoặc bấm 'Biên tập bằng AI' ở trên — nội dung sẽ hiện ngay trên khung Xem trước Facebook bên phải..."
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-sm leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />

            {/* Dropdown Brief Poster + Text Story + CTA (thu gọn cho đỡ chiếm chỗ) */}
            {output ? (
              <div className="mt-3 border-t border-[#F5DDE5] pt-3">
                <button
                  type="button"
                  onClick={() => setExtrasOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] hover:bg-[#FCEAF0]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-[#E87AA4]" />
                    <span>Brief thiết kế Poster · Text Story · Gợi ý CTA</span>
                  </span>
                  {extrasOpen ? (
                    <ChevronUp className="h-4 w-4 text-[#7A636E]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#7A636E]" />
                  )}
                </button>

                {extrasOpen ? (
                  <div className="mt-3 space-y-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#2D2328]">
                          Brief thiết kế Poster
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('poster', output.poster_brief)}
                          className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                        >
                          {copiedField === 'poster' ? 'Đã copy' : 'Copy'}
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        value={output.poster_brief}
                        onChange={(e) =>
                          updateDraft({ output: { ...output, poster_brief: e.target.value } })
                        }
                        className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#2D2328]">Text Story</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('story', output.story_text)}
                            className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                          >
                            {copiedField === 'story' ? 'Đã copy' : 'Copy'}
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={output.story_text}
                          onChange={(e) =>
                            updateDraft({ output: { ...output, story_text: e.target.value } })
                          }
                          className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#2D2328]">Gợi ý CTA</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('cta', output.cta_suggestion)}
                            className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                          >
                            {copiedField === 'cta' ? 'Đã copy' : 'Copy'}
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={output.cta_suggestion}
                          onChange={(e) =>
                            updateDraft({ output: { ...output, cta_suggestion: e.target.value } })
                          }
                          className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* THANH HÀNH ĐỘNG ĐÁY (kiểu Hủy | Hoàn tất sau | Lưu vào Lịch của Meta) */}
          <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[11px] font-semibold text-[#7A636E]">
                  Trạng thái lưu
                </label>
                <select
                  value={saveStatus}
                  onChange={(e) => updateDraft({ saveStatus: e.target.value as ContentStatus })}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-2 text-xs font-semibold text-[#2D2328]"
                >
                  {SAVE_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-5">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#7A636E]">Ngày đăng</label>
                  {!scheduledDate ? (
                    <button
                      type="button"
                      onClick={() => updateDraft({ scheduledDate: getTodayInVietnam() })}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B83B6E] hover:underline"
                    >
                      <Calendar className="h-3 w-3" />
                      <span>Hôm nay</span>
                    </button>
                  ) : null}
                </div>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => updateDraft({ scheduledDate: e.target.value })}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs text-[#2D2328]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-semibold text-[#7A636E]">
                  Giờ vàng
                </label>
                <select
                  value={scheduledSlot}
                  disabled={!scheduledDate}
                  onChange={(e) =>
                    updateDraft({ scheduledSlot: e.target.value as GoldenSlot | '' })
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-2 text-xs text-[#2D2328] disabled:opacity-50"
                >
                  <option value="">Để sau</option>
                  {GOLDEN_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#F5DDE5] pt-3">
              <button
                type="button"
                onClick={handleClearDraft}
                className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveToContents('idea')}
                className="rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#2D2328] hover:bg-[#FFF8FA] disabled:opacity-50"
              >
                Hoàn tất sau
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveToContents()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{editingContentId ? 'Cập nhật Neon' : 'Lưu vào Lịch'}</span>
              </button>
            </div>
          </section>
        </div>

        {/* CỘT PHẢI (Sticky): Xem trước trên Bảng feed Facebook / Story */}
        <aside className="xl:sticky xl:top-6 xl:col-span-5">
          <div className="rounded-3xl border border-[#F5DDE5] bg-gradient-to-b from-[#FCEAF0]/45 via-[#FFF8FA] to-[#FFFFFF] p-4 shadow-soft">
            {/* Thanh tiêu đề Preview + nút Desktop/Mobile */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#2D2328]">
                {type === 'story'
                  ? 'Xem trước Story Facebook'
                  : 'Xem trước trên Bảng feed Facebook'}
              </h2>
              <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Xem bản máy tính"
                  className={`rounded-lg p-1.5 transition ${
                    previewDevice === 'desktop'
                      ? 'bg-[#FCEAF0] text-[#B83B6E]'
                      : 'text-[#7A636E] hover:text-[#2D2328]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Xem bản điện thoại"
                  className={`rounded-lg p-1.5 transition ${
                    previewDevice === 'mobile'
                      ? 'bg-[#FCEAF0] text-[#B83B6E]'
                      : 'text-[#7A636E] hover:text-[#2D2328]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Khung Preview */}
            <div
              className={`mx-auto transition-all duration-200 ${
                previewDevice === 'mobile' ? 'max-w-[330px]' : 'w-full'
              }`}
            >
              {type === 'story' ? (
                /* PREVIEW FACEBOOK STORY 9:16 */
                <div className="relative mx-auto flex aspect-[9/16] max-h-[560px] w-full max-w-[315px] flex-col justify-between overflow-hidden rounded-3xl border border-[#F5DDE5] bg-[#1D2432] p-4 text-white shadow-md">
                  {activeMediaUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={activeMediaUrl}
                      alt="Story preview"
                      className="absolute inset-0 h-full w-full object-cover opacity-85"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/75" />

                  <div className="relative z-10 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B3B8C] ring-2 ring-[#E87AA4]">
                      BDU
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight">Đại học Bình Dương</p>
                      <p className="text-[10px] text-white/80">
                        {scheduledDate
                          ? `${scheduledDate}${scheduledSlot ? ` · ${scheduledSlot}` : ''}`
                          : 'Vừa xong'}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 space-y-3">
                    <div className="rounded-2xl bg-black/45 p-3 text-center text-xs leading-relaxed backdrop-blur-sm">
                      {liveStoryText ||
                        liveCaption.slice(0, 160) ||
                        'Text Story ngắn gọn (2–4 dòng) sẽ hiển thị tại đây...'}
                    </div>
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#2D2328] shadow">
                        <Link2 className="h-3 w-3 text-[#E87AA4]" />
                        <span>Xem thêm</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* PREVIEW FACEBOOK FEED POST */
                <div className="overflow-hidden rounded-2xl border border-[#E6DCE0] bg-[#FFFFFF] shadow-sm">
                  {/* Header bài đăng FB */}
                  <div className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B3B8C] to-[#1D5FD1] text-xs font-bold text-white ring-2 ring-[#F5DDE5]">
                      BDU
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1C1E21]">
                        Đại học Bình Dương
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-[#65676B]">
                        <span>
                          {scheduledDate
                            ? `Dự kiến ${scheduledDate}${scheduledSlot ? ` lúc ${scheduledSlot}` : ''}`
                            : 'Vừa xong'}
                        </span>
                        <span>·</span>
                        <Globe className="h-3 w-3" />
                      </p>
                    </div>
                  </div>

                  {/* Nội dung Caption FB */}
                  <div className="px-4 pb-3">
                    {liveCaption ? (
                      <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#1C1E21]">
                        {renderCaptionWithHashtags(displayedPreviewCaption)}
                        {isCaptionLong ? (
                          <button
                            type="button"
                            onClick={() => setExpandPreviewCaption((prev) => !prev)}
                            className="ml-1 font-semibold text-[#65676B] hover:underline"
                          >
                            {expandPreviewCaption ? 'Thu gọn' : 'Xem thêm'}
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-1.5 py-1">
                        <div className="h-2.5 w-11/12 rounded-full bg-[#F2ECEF]" />
                        <div className="h-2.5 w-7/12 rounded-full bg-[#F2ECEF]" />
                      </div>
                    )}
                  </div>

                  {/* Khu vực Ảnh / Poster */}
                  <div className="relative bg-[#F5F2F4]">
                    {generatingImage ? (
                      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 text-xs text-[#7A636E]">
                        <Loader2 className="h-7 w-7 animate-spin text-[#E87AA4]" />
                        <span>Đang tạo ảnh Poster BDU...</span>
                      </div>
                    ) : activeMediaUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={activeMediaUrl}
                        alt={title || 'Xem trước ảnh bài đăng BDU'}
                        className="max-h-[420px] w-full object-contain bg-[#FAF7F8]"
                      />
                    ) : (
                      <div className="flex aspect-square max-h-[300px] w-full flex-col items-center justify-center gap-2 text-[#B8A6AF]">
                        <ImageIcon className="h-12 w-12 stroke-[1.3]" />
                        <span className="text-[11px] font-medium">
                          Chưa có ảnh — tải ảnh lên hoặc tạo ảnh bằng AI
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Thanh tương tác Facebook */}
                  <div className="grid grid-cols-3 border-t border-[#EFE8EB] px-2 py-2 text-xs font-semibold text-[#65676B]">
                    <div className="flex items-center justify-center gap-1.5 rounded-lg py-1">
                      <ThumbsUp className="h-4 w-4" />
                      <span>Thích</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 rounded-lg py-1">
                      <MessageCircle className="h-4 w-4" />
                      <span>Bình luận</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 rounded-lg py-1">
                      <Share2 className="h-4 w-4" />
                      <span>Chia sẻ</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
