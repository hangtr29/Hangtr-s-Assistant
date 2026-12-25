'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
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

interface GeneratedImageResult {
  dataUrl: string;
  mimeType: string;
  model: string;
  aspectRatio: AspectRatio;
}

const ASPECT_RATIO_OPTIONS: Array<{ value: AspectRatio; label: string }> = [
  { value: '1:1', label: '1:1 Post vuông' },
  { value: '4:5', label: '4:5 Post dọc' },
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

  // Image generation state (không lưu base64 vào localStorage để tránh đầy bộ nhớ)
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageErrorMsg, setImageErrorMsg] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<GeneratedImageResult | null>(null);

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
    setImageErrorMsg(null);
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
    } catch {
      setErrorMsg('Lỗi kết nối tới server AI.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy(field: CopyField, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      // Fallback không cần thiết
    }
  }

  async function handleSaveToContents() {
    if (!output || saving) return;

    const finalTitle =
      title.trim() ||
      output.caption_final.split('\n')[0]?.replace(/[#*]/g, '').trim().slice(0, 120) ||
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
        type === 'story' && output.story_text
          ? `${output.caption_final}\n\n[Story]\n${output.story_text}`.trim()
          : output.caption_final,
      poster_brief: output.poster_brief || null,
      contact_person: contactPerson.trim() || null,
      status: saveStatus,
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
            ? `Đã cập nhật "${finalTitle}" (${STATUS_LABELS[saveStatus]}) trên Neon.`
            : `Đã lưu "${finalTitle}" (${STATUS_LABELS[saveStatus]}) vào Neon.`)
      );
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu vào Neon.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header gọn */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2D2328]">AI Studio biên tập</h1>
            {hydrated && hasAnyDraftContent ? (
              <p className="text-[11px] text-[#7A636E]">
                {lastSavedAt
                  ? 'Đã tự lưu nháp trên trình duyệt (an toàn khi chuyển tab)'
                  : 'Đã khôi phục bản nháp gần nhất'}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {output ? (
            <span className="rounded-full bg-[#FCEAF0] px-3 py-1 text-xs font-medium text-[#B83B6E] ring-1 ring-[#F5DDE5]">
              {output.styleSamplesUsed > 0
                ? `Áp dụng ${output.styleSamplesUsed} mẫu văn phong BDU`
                : 'Chuẩn giọng điệu BDU'}
            </span>
          ) : null}

          {hasAnyDraftContent ? (
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#7A636E] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Xóa nháp</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Thanh chọn lại bản ghi Ý tưởng / Đang biên tập từ Neon */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] px-4 py-3 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#2D2328]">
          <FolderOpen className="h-4 w-4 shrink-0 text-[#E87AA4]" />
          <span>Tiếp tục từ Neon (Ý tưởng / Đang biên tập):</span>
        </div>

        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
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
            className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
          >
            <option value="">
              {loadingContents
                ? 'Đang tải danh sách từ Neon...'
                : `-- Tạo mới hoặc chọn (${resumableContents.length} bản ghi) --`}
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingContents ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {editingContentId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F5C6D7] bg-[#FCEAF0]/60 px-4 py-2.5 text-xs text-[#B83B6E]">
          <span>
            Đang biên tập tiếp bản ghi <strong>#{editingContentId}</strong> — bấm &ldquo;Lưu vào
            Takenote / Lịch&rdquo; sẽ cập nhật trực tiếp bản ghi này trên Neon.
          </span>
          <button
            type="button"
            onClick={() => updateDraft({ editingContentId: null })}
            className="inline-flex items-center gap-1 font-semibold underline hover:text-[#2D2328]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Chuyển sang tạo mới</span>
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {savedNotice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-3 text-xs font-medium text-[#1E7A45]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E7A45] ring-1 ring-[#C5EBD5] hover:bg-[#F3FBF6]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Xóa nháp &amp; làm bài mới</span>
            </button>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1 font-semibold text-[#1E7A45] underline"
            >
              <span>Xem Takenote &amp; Lịch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Cột trái: Form đầu vào */}
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-soft xl:col-span-5"
        >
          {/* Tab 2 phương thức */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
            <button
              type="button"
              onClick={() => updateDraft({ method: 'event' })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                method === 'faculty'
                  ? 'bg-[#E87AA4] text-white shadow-sm'
                  : 'text-[#7A636E] hover:text-[#2D2328]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Từ Fanpage Khoa</span>
            </button>
          </div>

          {/* Dropdown Khoa khi ở Phương thức 2 */}
          {method === 'faculty' ? (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="ai-faculty" className="text-xs font-semibold text-[#2D2328]">
                  Chọn Khoa trực thuộc
                </label>
                {selectedFaculty?.fanpage_url ? (
                  <a
                    href={selectedFaculty.fanpage_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B83B6E] hover:underline"
                  >
                    <span>Mở Fanpage Khoa</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
              <select
                id="ai-faculty"
                value={facultyId}
                onChange={(e) => handleFacultyChange(e.target.value)}
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              >
                <option value="">
                  {loadingFaculties ? 'Đang tải danh sách Khoa...' : '-- Chọn Khoa (tuỳ chọn) --'}
                </option>
                {faculties.map((fac) => (
                  <option key={String(fac.id)} value={String(fac.id)}>
                    {fac.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* Tiêu đề */}
          <div>
            <label htmlFor="ai-title" className="mb-1 block text-xs font-semibold text-[#2D2328]">
              Tiêu đề bài viết / Tin
            </label>
            <input
              id="ai-title"
              type="text"
              value={title}
              onChange={(e) => updateDraft({ title: e.target.value })}
              placeholder={
                method === 'faculty'
                  ? 'VD: Tuyển sinh ngành Logistics — Khoa Kinh tế'
                  : 'VD: Thông báo nghỉ lễ / Hội thảo khoa học cấp Trường'
              }
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Nội dung nguồn */}
          <div>
            <label htmlFor="ai-source" className="mb-1 block text-xs font-semibold text-[#2D2328]">
              {method === 'faculty'
                ? 'Dán nội dung bài viết từ Fanpage Khoa'
                : 'Nội dung thông báo / thông tin sự kiện'}{' '}
              <span className="text-[#E87AA4]">*</span>
            </label>
            <textarea
              id="ai-source"
              rows={6}
              required={!title.trim()}
              value={sourceText}
              onChange={(e) => updateDraft({ source_text: e.target.value })}
              placeholder={
                method === 'faculty'
                  ? 'Copy-paste toàn bộ nội dung bài gốc từ Fanpage Khoa vào đây...'
                  : 'Dán văn bản thông báo, thời gian, địa điểm, đối tượng tham gia...'
              }
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2.5 text-sm leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Caption tham khảo từ đầu mối (Phương thức 1) */}
          {method === 'event' ? (
            <div>
              <label htmlFor="ai-ref" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Caption tham khảo từ đầu mối (tuỳ chọn)
              </label>
              <textarea
                id="ai-ref"
                rows={3}
                value={referenceCaption}
                onChange={(e) => updateDraft({ reference_caption: e.target.value })}
                placeholder="Dán bài viết trên trang cá nhân/kênh riêng của đầu mối để tham chiếu format..."
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>
          ) : null}

          {/* Link bài gốc + Đầu mối */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ai-url" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                {method === 'faculty' ? 'Link bài gốc Khoa' : 'Link nguồn (tuỳ chọn)'}
              </label>
              <input
                id="ai-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => updateDraft({ source_url: e.target.value })}
                placeholder="https://facebook.com/..."
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ai-contact"
                className="mb-1 block text-xs font-semibold text-[#2D2328]"
              >
                Đầu mối liên hệ
              </label>
              <input
                id="ai-contact"
                type="text"
                value={contactPerson}
                onChange={(e) => updateDraft({ contact_person: e.target.value })}
                placeholder="Phòng / Khoa / Tên đầu mối"
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Loại đầu ra: Post / Story */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#2D2328]">
              Loại đầu ra
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectType('post')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  type === 'post'
                    ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                    : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Post</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectType('story')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  type === 'story'
                    ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                    : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Story</span>
              </button>
            </div>
          </div>

          {/* Link CTA */}
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
              <label htmlFor="ai-cta" className="text-xs font-semibold text-[#2D2328]">
                Link CTA nút &ldquo;Xem thêm&rdquo;
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateDraft({ cta_url: BDU_ADMISSIONS_URL })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B83B6E] hover:underline"
                >
                  <Link2 className="h-3 w-3" />
                  <span>tuyensinh.bdu.edu.vn</span>
                </button>
                {sourceUrl.trim() ? (
                  <button
                    type="button"
                    onClick={() => updateDraft({ cta_url: sourceUrl.trim() })}
                    className="text-[11px] font-semibold text-[#7A636E] hover:text-[#2D2328] hover:underline"
                  >
                    Dùng link gốc
                  </button>
                ) : null}
              </div>
            </div>
            <input
              id="ai-cta"
              type="url"
              value={ctaUrl}
              onChange={(e) => updateDraft({ cta_url: e.target.value })}
              placeholder={type === 'story' ? BDU_ADMISSIONS_URL : 'Để trống hoặc nhập link đích'}
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={generating || (!sourceText.trim() && !title.trim())}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E87AA4] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:cursor-not-allowed disabled:opacity-50"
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

        {/* Cột phải: Kết quả AI + Lưu vào Takenote / Lịch */}
        <div className="space-y-4 xl:col-span-7">
          {!output && !generating ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-dashed border-[#F5DDE5] bg-[#FFFFFF] p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCEAF0] text-[#E87AA4]">
                <Sparkles className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#2D2328]">
                Kết quả biên tập sẽ hiển thị tại đây
              </p>
              <p className="mt-1 text-xs text-[#7A636E]">
                Caption chuẩn BDU • Brief thiết kế poster • Text Story • Gợi ý CTA
              </p>
            </div>
          ) : null}

          {generating ? (
            <div className="space-y-3">
              <div className="h-44 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF]" />
              <div className="h-32 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF]" />
              <div className="h-24 animate-pulse rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF]" />
            </div>
          ) : null}

          {output && !generating ? (
            <>
              {/* 1. Caption chuẩn BDU */}
              <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#E87AA4]" />
                    <h2 className="text-sm font-bold text-[#2D2328]">Caption chuẩn BDU</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('caption', output.caption_final)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                  >
                    {copiedField === 'caption' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1E7A45]" />
                        <span>Đã copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={output.caption_final}
                  onChange={(e) =>
                    updateDraft({ output: { ...output, caption_final: e.target.value } })
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-sm leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 2. Brief thiết kế poster */}
              <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-[#E87AA4]" />
                    <h2 className="text-sm font-bold text-[#2D2328]">Brief thiết kế poster</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('poster', output.poster_brief)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                  >
                    {copiedField === 'poster' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1E7A45]" />
                        <span>Đã copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={output.poster_brief}
                  onChange={(e) =>
                    updateDraft({ output: { ...output, poster_brief: e.target.value } })
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 2b. Tạo ảnh Poster trực tiếp bằng AI */}
              <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wand2 className="h-4 w-4 text-[#E87AA4]" />
                    <h2 className="text-sm font-bold text-[#2D2328]">Tạo ảnh Poster bằng AI</h2>
                  </div>
                  {generatedImage ? (
                    <span className="rounded-full bg-[#FCEAF0] px-2.5 py-0.5 text-[11px] font-medium text-[#B83B6E]">
                      {generatedImage.aspectRatio} · {generatedImage.model}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {/* Chọn 5 Preset phong cách chuẩn Fanpage BDU */}
                  <div>
                    <span className="mb-1.5 block text-[11px] font-semibold text-[#7A636E]">
                      Phong cách chuẩn Fanpage BDU:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {BDU_POSTER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => updateDraft({ imagePreset: preset.id })}
                          className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                            imagePreset === preset.id
                              ? 'border-[#E87AA4] bg-[#E87AA4] text-white shadow-sm'
                              : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#7A636E]">
                      {activePreset.paletteSummary} · Tự động chừa 15% trên ghép logo BDU &amp; 10%
                      đáy ghép footer ({BDU_ADDRESS}).
                    </p>
                  </div>

                  {/* Chọn tỉ lệ & chế độ chữ */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {ASPECT_RATIO_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateDraft({ imageAspectRatio: opt.value })}
                          className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                            imageAspectRatio === opt.value
                              ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                              : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:text-[#2D2328]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="ml-auto inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-0.5">
                      <button
                        type="button"
                        onClick={() => updateDraft({ imageStyleMode: 'clean' })}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          imageStyleMode === 'clean'
                            ? 'bg-[#E87AA4] text-white'
                            : 'text-[#7A636E] hover:text-[#2D2328]'
                        }`}
                      >
                        Nền sạch (ghép Canva)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDraft({ imageStyleMode: 'poster' })}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          imageStyleMode === 'poster'
                            ? 'bg-[#E87AA4] text-white'
                            : 'text-[#7A636E] hover:text-[#2D2328]'
                        }`}
                      >
                        Bố cục Poster
                      </button>
                    </div>
                  </div>

                  {/* Ghi chú thêm cho ảnh + nút tạo */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={imageCustomPrompt}
                      onChange={(e) => updateDraft({ imageCustomPrompt: e.target.value })}
                      placeholder="Gợi ý thêm (tuỳ chọn): VD phong cách 3D tươi trẻ, tông xanh dương BDU, sinh viên năng động..."
                      className="flex-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={generatingImage}
                      onClick={handleGenerateImage}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:opacity-60"
                    >
                      {generatingImage ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Đang vẽ ảnh...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="h-3.5 w-3.5" />
                          <span>{generatedImage ? 'Tạo ảnh khác' : 'Tạo ảnh Poster'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {imageErrorMsg ? (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{imageErrorMsg}</span>
                    </div>
                  ) : null}

                  {generatingImage ? (
                    <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#F5DDE5] bg-[#FFF8FA] text-xs text-[#7A636E]">
                      <Loader2 className="h-6 w-6 animate-spin text-[#E87AA4]" />
                      <span>AI đang thiết kế ảnh poster theo brief BDU...</span>
                    </div>
                  ) : generatedImage ? (
                    <div className="space-y-2.5">
                      <div className="overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={generatedImage.dataUrl}
                          alt={title || 'Poster BDU tạo bởi AI'}
                          className="mx-auto max-h-[420px] w-auto rounded-xl object-contain"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadImage}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C6D7] bg-[#FCEAF0] px-3.5 py-1.5 text-xs font-semibold text-[#B83B6E] hover:bg-[#F7DCE6]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Tải ảnh về máy</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* 3. Text Story + Gợi ý CTA */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#E87AA4]" />
                      <h2 className="text-sm font-bold text-[#2D2328]">Text Story</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('story', output.story_text)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                    >
                      {copiedField === 'story' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#1E7A45]" />
                          <span>Đã copy</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={output.story_text}
                    onChange={(e) =>
                      updateDraft({ output: { ...output, story_text: e.target.value } })
                    }
                    className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link2 className="h-4 w-4 text-[#E87AA4]" />
                        <h2 className="text-sm font-bold text-[#2D2328]">Gợi ý CTA</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('cta', output.cta_suggestion)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0]"
                      >
                        {copiedField === 'cta' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#1E7A45]" />
                            <span>Đã copy</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={output.cta_suggestion}
                      onChange={(e) =>
                        updateDraft({ output: { ...output, cta_suggestion: e.target.value } })
                      }
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Thanh Lưu vào Takenote / Lịch */}
              <div className="rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/45 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                      Trạng thái lưu
                    </label>
                    <select
                      value={saveStatus}
                      onChange={(e) =>
                        updateDraft({ saveStatus: e.target.value as ContentStatus })
                      }
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                    >
                      {SAVE_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#2D2328]">
                        Ngày đăng (tuỳ chọn)
                      </label>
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
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                      Giờ vàng
                    </label>
                    <select
                      value={scheduledSlot}
                      disabled={!scheduledDate}
                      onChange={(e) =>
                        updateDraft({ scheduledSlot: e.target.value as GoldenSlot | '' })
                      }
                      className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#2D2328] disabled:opacity-50"
                    >
                      <option value="">Để sau</option>
                      {GOLDEN_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveToContents}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {editingContentId ? 'Cập nhật Neon' : 'Lưu vào Takenote / Lịch'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
