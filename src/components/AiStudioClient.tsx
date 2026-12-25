'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  Save,
  Sparkles,
} from 'lucide-react';
import type {
  ContentMethod,
  ContentStatus,
  ContentType,
  Faculty,
  GoldenSlot,
} from '@/lib/db';
import {
  BDU_ADMISSIONS_URL,
  getTodayInVietnam,
  GOLDEN_SLOTS,
  STATUS_LABELS,
} from '@/lib/bdu-rules';

interface AiOutput {
  caption_final: string;
  poster_brief: string;
  story_text: string;
  cta_suggestion: string;
  styleSamplesUsed: number;
  model: string;
}

type CopyField = 'caption' | 'poster' | 'story' | 'cta';

const SAVE_STATUS_OPTIONS: ContentStatus[] = ['editing', 'design', 'idea', 'scheduled'];

export function AiStudioClient() {
  // Input state
  const [method, setMethod] = useState<ContentMethod>('event');
  const [type, setType] = useState<ContentType>('post');
  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [referenceCaption, setReferenceCaption] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [facultyId, setFacultyId] = useState<string>('');
  const [contactPerson, setContactPerson] = useState('');

  // Faculties list from Neon
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loadingFaculties, setLoadingFaculties] = useState(false);

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [output, setOutput] = useState<AiOutput | null>(null);
  const [copiedField, setCopiedField] = useState<CopyField | null>(null);

  // Save state
  const [saveStatus, setSaveStatus] = useState<ContentStatus>('editing');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledSlot, setScheduledSlot] = useState<GoldenSlot | ''>('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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
    return () => {
      mounted = false;
    };
  }, []);

  const selectedFaculty = faculties.find((f) => String(f.id) === facultyId) ?? null;

  function handleSelectType(nextType: ContentType) {
    setType(nextType);
    if (nextType === 'story' && !ctaUrl.trim()) {
      setCtaUrl(BDU_ADMISSIONS_URL);
    }
  }

  function handleFacultyChange(nextId: string) {
    setFacultyId(nextId);
    const fac = faculties.find((f) => String(f.id) === nextId);
    if (fac && !contactPerson.trim()) {
      const contact = [fac.contact_name, fac.contact_phone].filter(Boolean).join(' · ');
      if (contact) setContactPerson(contact);
    }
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

      setOutput(data as AiOutput);
      // Nếu là Phương thức 2 (có poster brief), mặc định gợi ý trạng thái 'design' hoặc 'editing'
      if (method === 'faculty') {
        setSaveStatus('design');
      } else {
        setSaveStatus('editing');
      }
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

    try {
      const res = await fetch('/api/contents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu vào Takenote / Lịch.');
        return;
      }

      setSavedNotice(
        data.warningMessage ||
          `Đã lưu "${finalTitle}" (${STATUS_LABELS[saveStatus]}) vào Neon.`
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#E87AA4] ring-1 ring-[#F5DDE5]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-[#2D2328]">AI Studio biên tập</h1>
        </div>

        {output ? (
          <span className="rounded-full bg-[#FCEAF0] px-3 py-1 text-xs font-medium text-[#B83B6E] ring-1 ring-[#F5DDE5]">
            {output.styleSamplesUsed > 0
              ? `Áp dụng ${output.styleSamplesUsed} mẫu văn phong BDU`
              : 'Chuẩn giọng điệu BDU'}
          </span>
        ) : null}
      </div>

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
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-semibold text-[#1E7A45] underline"
          >
            <span>Về Dashboard gán khung giờ vàng</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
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
              onClick={() => setMethod('event')}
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
              onClick={() => setMethod('faculty')}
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
              onChange={(e) => setTitle(e.target.value)}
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
              onChange={(e) => setSourceText(e.target.value)}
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
                onChange={(e) => setReferenceCaption(e.target.value)}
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
                onChange={(e) => setSourceUrl(e.target.value)}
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
                onChange={(e) => setContactPerson(e.target.value)}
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
                  onClick={() => setCtaUrl(BDU_ADMISSIONS_URL)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B83B6E] hover:underline"
                >
                  <Link2 className="h-3 w-3" />
                  <span>tuyensinh.bdu.edu.vn</span>
                </button>
                {sourceUrl.trim() ? (
                  <button
                    type="button"
                    onClick={() => setCtaUrl(sourceUrl.trim())}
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
              onChange={(e) => setCtaUrl(e.target.value)}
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
                  onChange={(e) => setOutput({ ...output, caption_final: e.target.value })}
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
                  onChange={(e) => setOutput({ ...output, poster_brief: e.target.value })}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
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
                    onChange={(e) => setOutput({ ...output, story_text: e.target.value })}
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
                      onChange={(e) => setOutput({ ...output, cta_suggestion: e.target.value })}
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
                      onChange={(e) => setSaveStatus(e.target.value as ContentStatus)}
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
                          onClick={() => setScheduledDate(getTodayInVietnam())}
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
                      onChange={(e) => setScheduledDate(e.target.value)}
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
                      onChange={(e) => setScheduledSlot(e.target.value as GoldenSlot | '')}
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
                      <span>Lưu vào Takenote / Lịch</span>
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
