'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Share2,
  SlidersHorizontal,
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
  BDU_ADMISSIONS_URL,
  BDU_POSTER_PRESETS,
  getBduPosterPreset,
  getTodayInVietnam,
  GOLDEN_SLOTS,
  STATUS_LABELS,
  type PosterPresetId,
} from '@/lib/bdu-rules';
import { usePersistedDraft } from '@/lib/use-persisted-draft';
import { emitRemindersUpdated, ReminderModal } from './ReminderModal';
import { BduStoryBuilder } from './BduStoryBuilder';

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

interface AiOutput {
  caption_final: string;
  caption_options?: CaptionOption[];
  editorial_review?: EditorialReview;
  poster_brief: string;
  story_text: string;
  cta_suggestion: string;
  styleSamplesUsed: number;
  model: string;
}

interface AiIdeaItem {
  title: string;
  angle: string;
  type: 'post' | 'story';
  outline: string;
}

type OutputFormatMode = 'post' | 'story' | 'campaign';
type PreviewTab = 'post' | 'story';
type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
type PosterStyleMode = 'clean' | 'poster';
type ExtraTab = 'poster' | 'story' | 'cta';

interface GeneratedImageResult {
  dataUrl: string;
  mimeType: string;
  model: string;
  aspectRatio: AspectRatio;
}

const ASPECT_RATIO_OPTIONS: Array<{ value: AspectRatio; label: string }> = [
  { value: '1:1', label: '1:1 (Post vuông)' },
  { value: '4:5', label: '4:5 (Post dọc)' },
  { value: '9:16', label: '9:16 (Story)' },
  { value: '16:9', label: '16:9 (Cover)' },
];

interface AiStudioDraft extends Record<string, unknown> {
  editingContentId: string | null;
  editingOriginTitle: string | null;
  method: ContentMethod;
  formatMode: OutputFormatMode;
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
  editingOriginTitle: null,
  method: 'event',
  formatMode: 'post',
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
  const router = useRouter();
  const {
    value: draft,
    updateDraft,
    clearDraft,
    hydrated,
    lastSavedAt,
  } = usePersistedDraft<AiStudioDraft>(STORAGE_KEY, INITIAL_DRAFT, { debounceMs: 300 });

  const {
    editingContentId,
    editingOriginTitle,
    method,
    formatMode,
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

  const effectiveType: ContentType = formatMode === 'story' ? 'story' : 'post';
  const activePreset = getBduPosterPreset(imagePreset);

  // Faculties & resumable contents from Neon
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loadingFaculties, setLoadingFaculties] = useState(false);
  const [resumableContents, setResumableContents] = useState<Content[]>([]);
  const [loadingContents, setLoadingContents] = useState(false);

  // AI Idea Generator state
  const [ideaPanelOpen, setIdeaPanelOpen] = useState(false);
  const [ideaTopic, setIdeaTopic] = useState('');
  const [generatingIdeas, setGeneratingIdeas] = useState(false);
  const [ideas, setIdeas] = useState<AiIdeaItem[]>([]);

  // Generation & save state
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<CopyField | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Schedule Modal state ("Lưu & Gán Lịch")
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>(getTodayInVietnam());
  const [modalSlot, setModalSlot] = useState<GoldenSlot>('10:00');
  const [redirectAfterSchedule, setRedirectAfterSchedule] = useState<'stay' | 'dashboard' | 'schedule'>('dashboard');
  const [reminderModalOpen, setReminderModalOpen] = useState(false);

  // Progressive disclosure UI states
  const [sourcePanelOpen, setSourcePanelOpen] = useState(true);
  const [advancedFieldsOpen, setAdvancedFieldsOpen] = useState(false);
  const [aiImagePanelOpen, setAiImagePanelOpen] = useState(false);
  const [storyBuilderOpen, setStoryBuilderOpen] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(true);
  const [selectedOptionId, setSelectedOptionId] = useState<string>('standard');
  const [activeExtraTab, setActiveExtraTab] = useState<ExtraTab>('poster');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('post');
  const [expandPreviewCaption, setExpandPreviewCaption] = useState(false);

  // Image state (local upload or AI-generated)
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageErrorMsg, setImageErrorMsg] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<GeneratedImageResult | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (formatMode === 'story') {
      setPreviewTab('story');
    } else if (formatMode === 'post') {
      setPreviewTab('post');
    }
  }, [formatMode]);

  // Tự ẩn toast thông báo góc phải sau 3 giây
  useEffect(() => {
    if (!savedNotice) return;
    const timer = setTimeout(() => setSavedNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [savedNotice]);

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
      // Ignore load errors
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
        // Ignore load errors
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
        editingOriginTitle: item.title,
        method: item.method,
        formatMode: item.type === 'story' ? 'story' : 'post',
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
              model: 'saved',
            }
          : null,
        saveStatus: item.status === 'published' ? 'editing' : item.status,
        scheduledDate: item.scheduled_date ?? '',
        scheduledSlot: item.scheduled_slot ?? '',
        imageAspectRatio: item.type === 'story' ? '9:16' : '1:1',
      });
      setSourcePanelOpen(!hasExistingOutput);
      setErrorMsg(null);
      setSavedNotice(`Đã chuyển ý tưởng "${item.title}" sang AI Studio.`);
    },
    [updateDraft]
  );

  // Seamless deep-linking qua URL Query Params (?id=, ?contentId=, ?method=faculty&faculty_id=&source_url=, ?style_sample_id=)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetContentId = params.get('id') || params.get('contentId');
    const targetMethod = params.get('method');
    const targetFacultyId = params.get('faculty_id');
    const targetSourceUrl = params.get('source_url');
    const targetTitle = params.get('title');
    const targetSourceText = params.get('source_text');
    const targetStyleSampleId = params.get('style_sample_id');

    if (targetContentId && resumableContents.length > 0) {
      const found = resumableContents.find((c) => String(c.id) === targetContentId);
      if (found) {
        applyContentToDraft(found);
        window.history.replaceState({}, '', '/ai-studio');
      }
      return;
    }

    if (targetMethod === 'faculty' || targetFacultyId || targetSourceUrl || targetSourceText) {
      if (targetFacultyId && loadingFaculties) return;
      const fac = targetFacultyId
        ? faculties.find((f) => String(f.id) === targetFacultyId)
        : null;
      const facContact = fac
        ? [fac.contact_name, fac.contact_phone].filter(Boolean).join(' · ')
        : '';
      updateDraft({
        editingContentId: null,
        editingOriginTitle: fac ? `Khai thác từ ${fac.name}` : null,
        method: targetMethod === 'faculty' || targetFacultyId ? 'faculty' : 'event',
        faculty_id: targetFacultyId ?? '',
        ...(targetTitle ? { title: targetTitle } : {}),
        ...(targetSourceText ? { source_text: targetSourceText } : {}),
        ...(targetSourceUrl ? { source_url: targetSourceUrl } : {}),
        ...(facContact ? { contact_person: facContact } : {}),
      });
      setSourcePanelOpen(true);
      if (targetSourceUrl) setAdvancedFieldsOpen(true);
      setSavedNotice(
        fac
          ? `Đã nạp nguồn khai thác từ ${fac.name} sang AI Studio.`
          : 'Đã nạp dữ liệu nguồn sang AI Studio.'
      );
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
            setSourcePanelOpen(true);
            setAdvancedFieldsOpen(true);
            setSavedNotice(`Đã nạp bài hay "${sample.title}" làm mẫu tham khảo.`);
            window.history.replaceState({}, '', '/ai-studio');
          }
        } catch {
          // Ignore error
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

  const hasAdvancedValues = Boolean(
    sourceUrl.trim() || contactPerson.trim() || ctaUrl.trim() || referenceCaption.trim()
  );

  function handleSelectFormatMode(nextMode: OutputFormatMode) {
    updateDraft({
      formatMode: nextMode,
      cta_url:
        (nextMode === 'story' || nextMode === 'campaign') && !ctaUrl.trim()
          ? BDU_ADMISSIONS_URL
          : ctaUrl,
      imageAspectRatio: nextMode === 'story' ? '9:16' : '1:1',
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

  function handleResetNewPost() {
    clearDraft();
    setErrorMsg(null);
    setSavedNotice(null);
    setGeneratedImage(null);
    setUploadedPreviewUrl(null);
    setImageErrorMsg(null);
    setSourcePanelOpen(true);
    setAiImagePanelOpen(false);
    setExtrasOpen(false);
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

  async function handleGenerateIdeas(useTodayDefault = false) {
    if (generatingIdeas) return;
    setGeneratingIdeas(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: useTodayDefault ? '' : ideaTopic.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể gợi ý ý tưởng bằng AI.');
        return;
      }
      setIdeas(Array.isArray(data.ideas) ? (data.ideas as AiIdeaItem[]) : []);
    } catch {
      setErrorMsg('Lỗi kết nối khi gọi AI gợi ý ý tưởng.');
    } finally {
      setGeneratingIdeas(false);
    }
  }

  function handlePickIdea(idea: AiIdeaItem) {
    updateDraft({
      editingContentId: null,
      editingOriginTitle: `Ý tưởng AI: ${idea.title}`,
      method: 'event',
      formatMode: idea.type === 'story' ? 'story' : 'post',
      title: idea.title,
      source_text: `${idea.angle}\n\n${idea.outline}`,
      saveStatus: 'idea',
    });
    setSourcePanelOpen(true);
    setIdeaPanelOpen(false);
    setSavedNotice(`Đã nạp ý tưởng "${idea.title}" — bấm "Biên tập bằng AI" để viết ngay.`);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceText.trim() && !title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề hoặc nội dung nguồn để AI biên tập.');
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
          type: effectiveType,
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

      const aiData = data as AiOutput;
      updateDraft({
        output: aiData,
        saveStatus: method === 'faculty' ? 'design' : 'editing',
      });
      setSelectedOptionId(aiData.caption_options?.[0]?.id ?? 'standard');
      setReviewOpen(true);
      setSourcePanelOpen(false);
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ AI.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerateImage() {
    const brief = output?.poster_brief?.trim() || '';
    if (!brief && !title.trim() && !imageCustomPrompt.trim()) {
      setImageErrorMsg('Vui lòng có tiêu đề, brief poster hoặc mô tả ảnh trước khi tạo.');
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
      setImageErrorMsg('Lỗi kết nối tới máy chủ tạo ảnh AI.');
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

  async function persistContent(options: {
    targetStatus: ContentStatus;
    date?: string | null;
    slot?: GoldenSlot | null;
    redirectTo?: 'stay' | 'dashboard' | 'schedule';
  }) {
    if (saving) return false;
    const captionToSave = output?.caption_final?.trim() || '';
    if (!captionToSave && !title.trim() && !sourceText.trim()) {
      setErrorMsg('Vui lòng nhập nội dung hoặc biên tập bằng AI trước khi lưu.');
      return false;
    }

    const finalTitle =
      title.trim() ||
      captionToSave.split('\n')[0]?.replace(/[#*]/g, '').trim().slice(0, 120) ||
      'Nội dung từ AI Studio';

    const finalDate = options.date !== undefined ? options.date : scheduledDate || null;
    const finalSlot =
      options.slot !== undefined ? options.slot : finalDate && scheduledSlot ? scheduledSlot : null;

    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);

    const payload = {
      title: finalTitle,
      type: effectiveType,
      method,
      faculty_id: method === 'faculty' && facultyId ? facultyId : null,
      source_text: sourceText.trim() || null,
      source_url: sourceUrl.trim() || null,
      cta_url: ctaUrl.trim() || null,
      caption_final:
        (formatMode === 'story' || formatMode === 'campaign') && output?.story_text
          ? `${captionToSave}\n\n[Story]\n${output.story_text}`.trim()
          : captionToSave || null,
      poster_brief: output?.poster_brief || null,
      contact_person: contactPerson.trim() || null,
      status: options.targetStatus,
      scheduled_date: finalDate,
      scheduled_slot: finalSlot,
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
        setErrorMsg(data.error || 'Không thể lưu bài viết.');
        return false;
      }

      if (!isUpdating && data.content?.id != null) {
        updateDraft({
          editingContentId: String(data.content.id),
          editingOriginTitle: finalTitle,
        });
      }

      updateDraft({
        saveStatus: options.targetStatus,
        scheduledDate: finalDate ?? '',
        scheduledSlot: finalSlot ?? '',
      });

      await loadResumableContents();
      emitRemindersUpdated();

      const successText =
        data.warningMessage ||
        (options.targetStatus === 'scheduled' && finalSlot
          ? `Đã gán bài "${finalTitle}" vào slot ${finalSlot} (${finalDate}).`
          : options.targetStatus === 'design'
            ? `Đã chuyển "${finalTitle}" sang Chờ thiết kế Poster.`
            : options.targetStatus === 'idea'
              ? `Đã lưu nháp "${finalTitle}".`
              : `Đã lưu "${finalTitle}" (${STATUS_LABELS[options.targetStatus]}).`);

      setSavedNotice(successText);
      setScheduleModalOpen(false);

      if (options.redirectTo === 'dashboard') {
        router.push('/');
      } else if (options.redirectTo === 'schedule') {
        router.push('/schedule');
      }

      return true;
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu bài viết.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  const previewLines = liveCaption.split('\n');
  const isCaptionLong = liveCaption.length > 220 || previewLines.length > 4;
  const displayedPreviewCaption =
    !expandPreviewCaption && isCaptionLong
      ? `${previewLines.slice(0, 4).join('\n').slice(0, 210).trimEnd()}...`
      : liveCaption;

  return (
    <div className="space-y-3.5">
      {/* Toast nổi góc phải tự ẩn sau 3 giây */}
      {savedNotice ? (
        <div
          role="status"
          className="fixed top-4 right-4 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-[#C5EBD5] bg-[#E9F8EF] px-4 py-2.5 text-xs font-medium text-[#1E7A45] shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="line-clamp-2">{savedNotice}</span>
          <Link
            href="/schedule"
            className="inline-flex shrink-0 items-center gap-0.5 font-semibold underline"
          >
            <span>Hàng chờ</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            aria-label="Đóng thông báo"
            className="rounded p-0.5 hover:bg-black/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* THANH HEADER 1 HÀNG DUY NHẤT */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] px-3.5 py-2.5 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FCEAF0] text-[#E87AA4]">
            <Sparkles className="h-4 w-4" />
          </div>
          <h1 className="text-base font-bold text-[#2D2328]">AI Studio</h1>
          {hydrated && hasAnyDraftContent ? (
            <span
              title={lastSavedAt ? 'Đã tự lưu nháp trên trình duyệt' : 'Đã khôi phục nháp'}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#7A636E]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="hidden sm:inline">Đã lưu nháp</span>
            </span>
          ) : null}

          <div className="flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1">
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#E87AA4]" />
            <select
              aria-label="Mở bài từ hàng chờ"
              value={editingContentId ?? ''}
              onChange={(e) => {
                const id = e.target.value;
                if (!id) {
                  updateDraft({ editingContentId: null, editingOriginTitle: null });
                  return;
                }
                const found = resumableContents.find((c) => String(c.id) === id);
                if (found) applyContentToDraft(found);
              }}
              className="max-w-[190px] truncate bg-transparent text-xs font-medium text-[#2D2328] focus:outline-none"
            >
              <option value="">
                {loadingContents
                  ? 'Đang tải...'
                  : `Bài đang làm (${resumableContents.length})`}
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
              title="Tải lại hàng chờ"
              className="rounded p-0.5 text-[#7A636E] hover:text-[#2D2328]"
            >
              <RefreshCw className={`h-3 w-3 ${loadingContents ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-0.5">
            {(
              [
                { id: 'post', label: 'Post' },
                { id: 'story', label: 'Story' },
                { id: 'campaign', label: 'Cả hai' },
              ] as Array<{ id: OutputFormatMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectFormatMode(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  formatMode === opt.id
                    ? 'bg-[#E87AA4] text-white'
                    : 'text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            title="Đặt nhắc hẹn & ưu tiên"
            aria-label="Đặt nhắc hẹn"
            onClick={async () => {
              if (!editingContentId) {
                const ok = await persistContent({ targetStatus: saveStatus || 'idea' });
                if (!ok) return;
              }
              setReminderModalOpen(true);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] text-[#E87AA4] hover:bg-[#FCEAF0]"
          >
            <Bell className="h-3.5 w-3.5" />
          </button>

          {hasAnyDraftContent ? (
            <button
              type="button"
              onClick={handleResetNewPost}
              className="inline-flex items-center gap-1 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#7A636E] hover:border-[#E87AA4] hover:text-[#B83B6E]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Bài mới</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Thông báo lỗi (chỉ hiện khi có lỗi) */}
      {errorMsg ? (
        <div className="flex items-start justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} aria-label="Đóng lỗi">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* BỐ CỤC 2 CỘT LIỀN MẠCH */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        {/* CỘT TRÁI: Nguồn + Văn bản + 3 nút hành động luồng */}
        <div className="space-y-4 xl:col-span-7">
          {/* THẺ 1: Nguồn nội dung & Biên tập AI (gắn nút Gợi ý ý tưởng gọn góc phải) */}
          <section className="overflow-hidden rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] shadow-soft">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <button
                type="button"
                onClick={() => setSourcePanelOpen((prev) => !prev)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-[#2D2328]">Nguồn bài &amp; Biên tập AI</h2>
                  {sourceText.trim().length > 0 ? (
                    <span className="rounded-full bg-[#FFF8FA] px-2 py-0.5 text-[10px] font-semibold text-[#7A636E] ring-1 ring-[#F5DDE5]">
                      Gốc: {sourceText.trim().length} ký tự
                    </span>
                  ) : null}
                  {editingOriginTitle ? (
                    <span className="hidden max-w-[200px] truncate rounded-full bg-[#FCEAF0] px-2 py-0.5 text-[10px] font-semibold text-[#B83B6E] sm:inline-block">
                      {editingOriginTitle}
                    </span>
                  ) : null}
                </div>
                {!sourcePanelOpen && title ? (
                  <p className="truncate text-xs text-[#7A636E]">{title}</p>
                ) : null}
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIdeaPanelOpen((prev) => !prev);
                    setSourcePanelOpen(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    ideaPanelOpen
                      ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                      : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:text-[#B83B6E]'
                  }`}
                >
                  <Lightbulb className="h-3 w-3 text-[#E87AA4]" />
                  <span>Gợi ý ý tưởng</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSourcePanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#B83B6E]"
                >
                  <span>{sourcePanelOpen ? 'Thu gọn' : 'Mở'}</span>
                  {sourcePanelOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Khung Gợi ý ý tưởng nhanh đặt gọn ngay trong thẻ Nguồn bài */}
            {ideaPanelOpen ? (
              <div className="space-y-2.5 border-t border-[#F5DDE5] bg-[#FFF8FA] px-4 py-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={ideaTopic}
                    onChange={(e) => setIdeaTopic(e.target.value)}
                    placeholder="Chủ đề ngắn (VD: Tuyển sinh CLB, Lễ ra quân, Khen thưởng SV)..."
                    className="flex-1 rounded-xl border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generatingIdeas}
                    onClick={() => handleGenerateIdeas(false)}
                    className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl bg-[#E87AA4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592] disabled:opacity-60"
                  >
                    {generatingIdeas ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>Gợi ý 3 góc</span>
                  </button>
                  <button
                    type="button"
                    disabled={generatingIdeas}
                    onClick={() => handleGenerateIdeas(true)}
                    className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#B83B6E] hover:bg-[#FCEAF0] disabled:opacity-60"
                  >
                    Đề xuất hôm nay
                  </button>
                </div>

                {ideas.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {ideas.map((idea, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handlePickIdea(idea)}
                        className="rounded-xl border border-[#F5DDE5] bg-white p-2.5 text-left transition hover:border-[#E87AA4]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="rounded bg-[#FCEAF0] px-1.5 py-0.5 text-[10px] font-semibold text-[#B83B6E]">
                            {idea.type === 'story' ? 'Story' : 'Post'}
                          </span>
                          <span className="text-[10px] font-semibold text-[#E87AA4]">Chọn →</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-bold text-[#2D2328]">
                          {idea.title}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {sourcePanelOpen ? (
              <form
                onSubmit={handleGenerate}
                className="space-y-3 border-t border-[#F5DDE5] p-4"
              >
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
                  <button
                    type="button"
                    onClick={() => updateDraft({ method: 'event' })}
                    className={`flex flex-col items-center justify-center rounded-lg px-2.5 py-2 text-center transition ${
                      method === 'event'
                        ? 'bg-[#E87AA4] text-white shadow-sm'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <Megaphone className="h-3.5 w-3.5 shrink-0" />
                      <span>Viết mới từ thông tin gốc</span>
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-normal ${
                        method === 'event' ? 'text-white/85' : 'text-[#7A636E]'
                      }`}
                    >
                      Tờ trình, thông báo, sự kiện Trường
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateDraft({ method: 'faculty' })}
                    className={`flex flex-col items-center justify-center rounded-lg px-2.5 py-2 text-center transition ${
                      method === 'faculty'
                        ? 'bg-[#E87AA4] text-white shadow-sm'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Biên tập lại bài của Khoa</span>
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-normal ${
                        method === 'faculty' ? 'text-white/85' : 'text-[#7A636E]'
                      }`}
                    >
                      Rà lỗi &amp; rút gọn bài Fanpage Khoa
                    </span>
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
                        {loadingFaculties ? 'Đang tải Khoa...' : '-- Chọn Khoa trực thuộc --'}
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
                      ? 'Dán nội dung bài gốc từ Fanpage Khoa vào đây...'
                      : 'Dán nội dung thông báo, thời gian, địa điểm, đối tượng tham gia...'
                  }
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-xs leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />

                <div>
                  <button
                    type="button"
                    onClick={() => setAdvancedFieldsOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A636E] hover:text-[#B83B6E]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>
                      Thông tin bổ sung (Link gốc · Đầu mối · Link CTA
                      {method === 'event' ? ' · Mẫu tham khảo' : ''})
                    </span>
                    {hasAdvancedValues ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E87AA4]" />
                    ) : null}
                  </button>

                  {advancedFieldsOpen ? (
                    <div className="mt-2.5 space-y-2 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          id="ai-url"
                          type="url"
                          value={sourceUrl}
                          onChange={(e) => updateDraft({ source_url: e.target.value })}
                          placeholder="Link bài gốc (tuỳ chọn)"
                          className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                        />
                        <input
                          id="ai-contact"
                          type="text"
                          value={contactPerson}
                          onChange={(e) => updateDraft({ contact_person: e.target.value })}
                          placeholder="Đầu mối liên hệ (Khoa / Phòng / SĐT)"
                          className="rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          id="ai-cta"
                          type="url"
                          value={ctaUrl}
                          onChange={(e) => updateDraft({ cta_url: e.target.value })}
                          placeholder="Link CTA nút Xem thêm"
                          className="min-w-0 flex-1 rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateDraft({ cta_url: BDU_ADMISSIONS_URL })}
                          className="rounded-lg border border-[#F5DDE5] bg-[#FCEAF0] px-2.5 py-1.5 text-[11px] font-semibold text-[#B83B6E]"
                        >
                          Tuyển sinh BDU
                        </button>
                      </div>

                      {method === 'event' ? (
                        <textarea
                          id="ai-ref"
                          rows={2}
                          value={referenceCaption}
                          onChange={(e) => updateDraft({ reference_caption: e.target.value })}
                          placeholder="Caption tham khảo từ đầu mối / Kho văn phong..."
                          className="w-full rounded-lg border border-[#F5DDE5] bg-white px-3 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:outline-none"
                        />
                      ) : null}
                    </div>
                  ) : null}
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
                      <span>{output ? 'Biên tập lại bằng AI' : 'Biên tập bằng AI'}</span>
                    </>
                  )}
                </button>
              </form>
            ) : null}
          </section>

          {/* THẺ 2: Nội dung bài viết (3 Option + Rà soát câu từ + Caption) */}
          <section className="rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#2D2328]">Nội dung bài viết (Caption)</h2>

              <div className="flex flex-wrap items-center gap-2">
                {liveCaption ? (
                  <span className="text-[11px] text-[#7A636E]">
                    {liveCaption.length} ký tự
                    {sourceText.trim().length > 0 ? (
                      <>
                        {' '}
                        · Gốc {sourceText.trim().length}{' '}
                        {(() => {
                          const srcLen = sourceText.trim().length;
                          const pct = Math.round(((liveCaption.length - srcLen) / srcLen) * 100);
                          const sign = pct > 0 ? '+' : '';
                          return (
                            <span
                              className={
                                pct <= 0
                                  ? 'font-semibold text-[#1E7A45]'
                                  : 'font-semibold text-amber-700'
                              }
                            >
                              ({sign}
                              {pct}%)
                            </span>
                          );
                        })()}
                      </>
                    ) : null}
                  </span>
                ) : null}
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
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Góc Rà soát câu từ & Rút ý chính (thu gọn được) */}
            {output?.editorial_review &&
            (output.editorial_review.key_points.length > 0 ||
              output.editorial_review.wording_fixes.length > 0 ||
              output.editorial_review.missing_checks.length > 0) ? (
              <div className="mb-3 overflow-hidden rounded-xl border border-[#F5C6D7] bg-[#FFF8FA]">
                <button
                  type="button"
                  onClick={() => setReviewOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-bold text-[#B83B6E] hover:bg-[#FCEAF0]/60"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardCheck className="h-3.5 w-3.5 text-[#E87AA4]" />
                    <span>
                      Rà soát câu từ &amp; Rút ý chính (
                      {output.editorial_review.wording_fixes.length} gợi ý sửa)
                    </span>
                  </span>
                  {reviewOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {reviewOpen ? (
                  <div className="space-y-2.5 border-t border-[#F5DDE5] px-3 py-2.5 text-xs">
                    {output.editorial_review.key_points.length > 0 ? (
                      <div>
                        <p className="font-semibold text-[#2D2328]">Ý cốt lõi đã rút gọn:</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#7A636E]">
                          {output.editorial_review.key_points.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {output.editorial_review.wording_fixes.length > 0 ? (
                      <div>
                        <p className="font-semibold text-[#2D2328]">
                          Câu từ / Lỗi hành chính đã chuẩn hóa:
                        </p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#7A636E]">
                          {output.editorial_review.wording_fixes.map((fix, i) => (
                            <li key={i}>{fix}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {output.editorial_review.missing_checks.length > 0 ? (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        <span className="font-semibold">Cần kiểm tra thêm: </span>
                        {output.editorial_review.missing_checks.join(' · ')}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Thanh chọn nhanh 3 Option Caption */}
            {output?.caption_options && output.caption_options.length > 1 ? (
              <div className="mb-3 space-y-1.5">
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {output.caption_options.map((opt, idx) => {
                    const isSelected =
                      selectedOptionId === opt.id ||
                      (!selectedOptionId && idx === 0);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOptionId(opt.id);
                          updateDraft({
                            output: { ...output, caption_final: opt.content },
                          });
                        }}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          isSelected
                            ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E] shadow-sm'
                            : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#2D2328] hover:border-[#E87AA4]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">
                            {idx + 1}. {opt.label}
                          </span>
                          {isSelected ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                        </div>
                        {opt.description ? (
                          <p className="mt-0.5 line-clamp-1 text-[10px] text-[#7A636E]">
                            {opt.description}
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <textarea
              rows={8}
              value={liveCaption}
              onChange={(e) => updateCaptionDirect(e.target.value)}
              placeholder="Nội dung caption sau khi AI biên tập sẽ hiện ở đây (hoặc gõ trực tiếp — khung Xem trước Facebook bên phải sẽ cập nhật ngay)..."
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-sm leading-relaxed text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />

            {output ? (
              <div className="mt-3 border-t border-[#F5DDE5] pt-3">
                <button
                  type="button"
                  onClick={() => setExtrasOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs font-semibold text-[#2D2328] hover:bg-[#FCEAF0]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-[#E87AA4]" />
                    <span>Brief Poster · Text Story · Gợi ý CTA</span>
                  </span>
                  {extrasOpen ? (
                    <ChevronUp className="h-4 w-4 text-[#7A636E]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#7A636E]" />
                  )}
                </button>

                {extrasOpen ? (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-0.5">
                        {(
                          [
                            { id: 'poster', label: 'Brief Poster' },
                            { id: 'story', label: 'Text Story' },
                            { id: 'cta', label: 'Gợi ý CTA' },
                          ] as Array<{ id: ExtraTab; label: string }>
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveExtraTab(tab.id)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              activeExtraTab === tab.id
                                ? 'bg-[#E87AA4] text-white'
                                : 'text-[#7A636E] hover:text-[#2D2328]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            activeExtraTab,
                            activeExtraTab === 'poster'
                              ? output.poster_brief
                              : activeExtraTab === 'story'
                                ? output.story_text
                                : output.cta_suggestion
                          )
                        }
                        className="text-[11px] font-semibold text-[#B83B6E] hover:underline"
                      >
                        {copiedField === activeExtraTab ? 'Đã copy' : 'Copy mục này'}
                      </button>
                    </div>

                    {activeExtraTab === 'poster' ? (
                      <textarea
                        rows={4}
                        value={output.poster_brief}
                        onChange={(e) =>
                          updateDraft({ output: { ...output, poster_brief: e.target.value } })
                        }
                        className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                      />
                    ) : activeExtraTab === 'story' ? (
                      <textarea
                        rows={3}
                        value={output.story_text}
                        onChange={(e) =>
                          updateDraft({ output: { ...output, story_text: e.target.value } })
                        }
                        className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                      />
                    ) : (
                      <textarea
                        rows={3}
                        value={output.cta_suggestion}
                        onChange={(e) =>
                          updateDraft({ output: { ...output, cta_suggestion: e.target.value } })
                        }
                        className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-2.5 text-xs leading-relaxed text-[#2D2328]"
                      />
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* 3 NÚT HÀNH ĐỘNG TRỰC QUAN THEO PIPELINE */}
          <section className="rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/45 p-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => persistContent({ targetStatus: 'idea' })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2328] transition hover:bg-[#FFF8FA] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#7A636E]" />
                <span>Lưu nháp (Ý tưởng)</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => persistContent({ targetStatus: 'design' })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2D6FA] bg-[#F3EEFF] px-3 py-2.5 text-xs font-semibold text-[#6B46C1] transition hover:bg-[#E9E0FF] disabled:opacity-50"
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Gửi thiết kế Poster</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setModalDate(scheduledDate || getTodayInVietnam());
                  setModalSlot((scheduledSlot as GoldenSlot) || '10:00');
                  setScheduleModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E87AA4] px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:opacity-50"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Lưu &amp; Gán Lịch</span>
              </button>
            </div>
          </section>
        </div>

        {/* CỘT PHẢI (Sticky): Xem trước trực tiếp trên Facebook + Tab Post/Story + Tải/Tạo ảnh trực tiếp */}
        <aside className="xl:sticky xl:top-6 xl:col-span-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleLocalFileUpload}
            className="hidden"
          />

          <div className="rounded-3xl border border-[#F5DDE5] bg-gradient-to-b from-[#FCEAF0]/40 via-[#FFF8FA] to-[#FFFFFF] p-4 shadow-soft">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#2D2328]">
                {previewTab === 'story' ? 'Xem trước Story Facebook' : 'Xem trước Bảng feed Facebook'}
              </h2>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setStoryBuilderOpen((prev) => !prev);
                    setAiImagePanelOpen(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                    storyBuilderOpen
                      ? 'border-[#E87AA4] bg-[#E87AA4] text-white'
                      : 'border-[#F5C6D7] bg-white text-[#B83B6E] hover:bg-[#FCEAF0]'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  <span>Ghép khung Story BDU</span>
                </button>

                <div className="inline-flex rounded-xl border border-[#F5DDE5] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('post')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      previewTab === 'post'
                        ? 'bg-[#FCEAF0] text-[#B83B6E]'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    Post
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('story')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      previewTab === 'story'
                        ? 'bg-[#FCEAF0] text-[#B83B6E]'
                        : 'text-[#7A636E] hover:text-[#2D2328]'
                    }`}
                  >
                    Story
                  </button>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full">
              {previewTab === 'story' ? (
                <div className="relative mx-auto flex aspect-[9/16] max-h-[540px] w-full max-w-[305px] flex-col justify-between overflow-hidden rounded-3xl border border-[#F5DDE5] bg-[#1D2432] p-4 text-white shadow-md">
                  {activeMediaUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={activeMediaUrl}
                      alt="Story preview"
                      className="absolute inset-0 h-full w-full object-cover opacity-85"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/75" />

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/bdu-logo.jpg"
                        alt="Logo Đại học Bình Dương"
                        className="h-8 w-8 shrink-0 rounded-full bg-white object-cover ring-2 ring-[#E87AA4]"
                      />
                      <div>
                        <p className="text-xs font-bold leading-tight">Đại học Bình Dương</p>
                        <p className="text-[10px] text-white/80">
                          {scheduledDate
                            ? `${scheduledDate}${scheduledSlot ? ` · ${scheduledSlot}` : ''}`
                            : 'Vừa xong'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Tải ảnh nền Story"
                        className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-sm hover:bg-black/65"
                      >
                        <Upload className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiImagePanelOpen((prev) => !prev)}
                        title="Tạo ảnh nền bằng AI"
                        className="rounded-full bg-[#E87AA4] p-1.5 text-white shadow hover:bg-[#D96592]"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                      </button>
                      {activeMediaUrl ? (
                        <button
                          type="button"
                          onClick={() => {
                            setGeneratedImage(null);
                            setUploadedPreviewUrl(null);
                          }}
                          title="Gỡ ảnh"
                          className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-sm hover:bg-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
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
                <div className="overflow-hidden rounded-2xl border border-[#E6DCE0] bg-[#FFFFFF] shadow-sm">
                  <div className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/bdu-logo.jpg"
                      alt="Logo Đại học Bình Dương"
                      className="h-9 w-9 shrink-0 rounded-full bg-white object-cover ring-2 ring-[#F5DDE5]"
                    />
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

                  <div className="group relative bg-[#F5F2F4]">
                    {generatingImage ? (
                      <div className="flex aspect-square max-h-[340px] w-full flex-col items-center justify-center gap-2 text-xs text-[#7A636E]">
                        <Loader2 className="h-7 w-7 animate-spin text-[#E87AA4]" />
                        <span>Đang tạo ảnh Poster BDU...</span>
                      </div>
                    ) : activeMediaUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activeMediaUrl}
                          alt={title || 'Xem trước ảnh bài đăng BDU'}
                          className="max-h-[380px] w-full bg-[#FAF7F8] object-contain"
                        />
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 rounded-xl bg-[#2D2328]/75 p-1 text-white backdrop-blur-sm">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-white/15"
                          >
                            <Upload className="h-3 w-3" />
                            <span>Đổi ảnh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAiImagePanelOpen((prev) => !prev)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-white/15"
                          >
                            <Wand2 className="h-3 w-3" />
                            <span>AI</span>
                          </button>
                          {generatedImage ? (
                            <button
                              type="button"
                              onClick={handleDownloadImage}
                              title="Tải ảnh PNG"
                              className="rounded-lg p-1 hover:bg-white/15"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setGeneratedImage(null);
                              setUploadedPreviewUrl(null);
                            }}
                            title="Gỡ ảnh"
                            className="rounded-lg p-1 hover:bg-red-500/80"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex aspect-[4/3] max-h-[270px] w-full flex-col items-center justify-center gap-3 px-4 text-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#E87AA4] shadow-sm ring-1 ring-[#F5DDE5]">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-medium text-[#7A636E]">
                          Thêm ảnh minh họa hoặc tạo Poster trực tiếp tại đây
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#2D2328] shadow-sm transition hover:bg-[#FCEAF0]"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#E87AA4]" />
                            <span>Tải ảnh lên</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAiImagePanelOpen((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592]"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            <span>Tạo ảnh bằng AI</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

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

            {storyBuilderOpen ? (
              <BduStoryBuilder
                defaultTitle={title}
                defaultStoryText={output?.story_text}
                defaultUnit={selectedFaculty?.name}
                defaultDate={scheduledDate}
                onExportDataUrl={(dataUrl) => {
                  setUploadedPreviewUrl(dataUrl);
                  setGeneratedImage(null);
                  setPreviewTab('story');
                }}
                onClose={() => setStoryBuilderOpen(false)}
              />
            ) : null}

            {aiImagePanelOpen ? (
              <div className="mt-3 space-y-2.5 rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D2328]">
                    <Wand2 className="h-3.5 w-3.5 text-[#E87AA4]" />
                    <span>Tạo ảnh Poster chuẩn BDU</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAiImagePanelOpen(false)}
                    aria-label="Đóng khung tạo ảnh"
                    className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    aria-label="Phong cách BDU"
                    value={imagePreset}
                    onChange={(e) =>
                      updateDraft({ imagePreset: e.target.value as PosterPresetId })
                    }
                    className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-[11px] font-semibold text-[#2D2328]"
                  >
                    {BDU_POSTER_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Tỉ lệ ảnh"
                    value={imageAspectRatio}
                    onChange={(e) =>
                      updateDraft({ imageAspectRatio: e.target.value as AspectRatio })
                    }
                    className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-[11px] font-semibold text-[#2D2328]"
                  >
                    {ASPECT_RATIO_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Chế độ chữ trên ảnh"
                    value={imageStyleMode}
                    onChange={(e) =>
                      updateDraft({ imageStyleMode: e.target.value as PosterStyleMode })
                    }
                    className="rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2 py-1.5 text-[11px] font-semibold text-[#2D2328]"
                  >
                    <option value="clean">Nền sạch (Canva)</option>
                    <option value="poster">Bố cục Poster</option>
                  </select>
                </div>

                <p className="text-[11px] text-[#7A636E]">{activePreset.paletteSummary}</p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageCustomPrompt}
                    onChange={(e) => updateDraft({ imageCustomPrompt: e.target.value })}
                    placeholder="Gợi ý thêm (VD: 3D hoạt hình, sinh viên năng động...)"
                    className="min-w-0 flex-1 rounded-lg border border-[#F5DDE5] bg-[#FFF8FA] px-2.5 py-1.5 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generatingImage}
                    onClick={handleGenerateImage}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#E87AA4] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D96592] disabled:opacity-60"
                  >
                    {generatingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span>Tạo ảnh</span>
                  </button>
                </div>

                {imageErrorMsg ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                    <span className="truncate">{imageErrorMsg}</span>
                    <button
                      type="button"
                      disabled={generatingImage}
                      onClick={handleGenerateImage}
                      className="shrink-0 font-semibold underline hover:opacity-80 disabled:opacity-50"
                    >
                      Thử lại
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* MODAL GÁN LỊCH & KHUNG GIỜ VÀNG */}
      {scheduleModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/45 p-4 backdrop-blur-[1px]"
          onClick={() => setScheduleModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F5DDE5] pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#E87AA4]" />
                <h3 className="text-sm font-bold text-[#2D2328]">Lưu &amp; Gán khung giờ vàng</h3>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="rounded-lg p-1 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                  Chọn ngày đăng
                </label>
                <input
                  type="date"
                  value={modalDate}
                  onChange={(e) => setModalDate(e.target.value)}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2D2328]">
                  Chọn khung giờ vàng BDU
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {GOLDEN_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setModalSlot(slot)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition ${
                        modalSlot === slot
                          ? 'border-[#E87AA4] bg-[#E87AA4] text-white shadow-sm'
                          : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#2D2328] hover:bg-[#FCEAF0]'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      <span>{slot}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2D2328]">
                  Sau khi gán lịch
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-1">
                  {(
                    [
                      { id: 'dashboard', label: 'Về Dashboard' },
                      { id: 'schedule', label: 'Sang Lịch' },
                      { id: 'stay', label: 'Ở lại Studio' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRedirectAfterSchedule(opt.id)}
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                        redirectAfterSchedule === opt.id
                          ? 'bg-[#FCEAF0] text-[#B83B6E]'
                          : 'text-[#7A636E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#F5DDE5] pt-3">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-4 py-2 text-xs font-semibold text-[#7A636E]"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  disabled={saving || !modalDate}
                  onClick={() =>
                    persistContent({
                      targetStatus: 'scheduled',
                      date: modalDate,
                      slot: modalSlot,
                      redirectTo: redirectAfterSchedule,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#D96592] disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>Xác nhận gán {modalSlot}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <ReminderModal
        open={reminderModalOpen && Boolean(editingContentId)}
        content={
          editingContentId
            ? (() => {
                const matched = resumableContents.find(
                  (c) => String(c.id) === editingContentId
                );
                return {
                  id: editingContentId,
                  title: title.trim() || matched?.title || 'Nội dung AI Studio',
                  priority: matched?.priority ?? 'normal',
                  reminder_at: matched?.reminder_at ?? null,
                  deadline_at: matched?.deadline_at ?? null,
                  reminder_note: matched?.reminder_note ?? null,
                };
              })()
            : null
        }
        onClose={() => setReminderModalOpen(false)}
        onSaved={async (msg) => {
          await loadResumableContents();
          setSavedNotice(msg);
        }}
      />
    </div>
  );
}
