'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { ContentMethod, ContentStatus, ContentType, GoldenSlot } from '@/lib/db';
import {
  BDU_ADMISSIONS_URL,
  GOLDEN_SLOTS,
  MAX_DAILY_POSTS,
  METHOD_LABELS,
  STATUS_LABELS,
  STATUS_ORDER,
} from '@/lib/bdu-rules';

interface QuickCreateModalProps {
  open: boolean;
  defaultDate: string;
  defaultSlot: GoldenSlot | null;
  defaultTitle?: string;
  currentDatePostCount: number;
  currentDashboardDate: string;
  onClose: () => void;
  onCreated: (message?: string) => Promise<void> | void;
}

export function QuickCreateModal({
  open,
  defaultDate,
  defaultSlot,
  defaultTitle = '',
  currentDatePostCount,
  currentDashboardDate,
  onClose,
  onCreated,
}: QuickCreateModalProps) {
  const [title, setTitle] = useState(defaultTitle);
  const [type, setType] = useState<ContentType>('post');
  const [method, setMethod] = useState<ContentMethod>('event');
  const [scheduledDate, setScheduledDate] = useState(defaultDate);
  const [scheduledSlot, setScheduledSlot] = useState<GoldenSlot | ''>(defaultSlot ?? '10:00');
  const [status, setStatus] = useState<ContentStatus>('scheduled');
  const [ctaUrl, setCtaUrl] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [captionFinal, setCaptionFinal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle);
      setType('post');
      setMethod('event');
      setScheduledDate(defaultDate);
      setScheduledSlot(defaultSlot ?? '10:00');
      setStatus('scheduled');
      setCtaUrl('');
      setContactPerson('');
      setCaptionFinal('');
      setErrorMsg(null);
      setIsConflict(false);
    }
  }, [open, defaultDate, defaultSlot, defaultTitle]);

  if (!open) return null;

  const sameDateAsDashboard = scheduledDate === currentDashboardDate;
  const localQuotaReached =
    type === 'post' &&
    sameDateAsDashboard &&
    currentDatePostCount >= MAX_DAILY_POSTS &&
    status !== 'idea';

  async function handleSubmit(e: React.SyntheticEvent, overrideStatus?: ContentStatus) {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề nội dung.');
      return;
    }

    const finalStatus = overrideStatus ?? status;
    setSubmitting(true);
    setErrorMsg(null);
    setIsConflict(false);

    try {
      const res = await fetch('/api/contents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          type,
          method,
          scheduled_date: scheduledDate || null,
          scheduled_slot: scheduledSlot || null,
          status: finalStatus,
          cta_url: ctaUrl.trim() || null,
          contact_person: contactPerson.trim() || null,
          caption_final: captionFinal.trim() || null,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setIsConflict(true);
        setErrorMsg(
          data.error ||
            `Ngày ${scheduledDate} đã đủ ${MAX_DAILY_POSTS} Bài viết (Post)/ngày.`
        );
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu nội dung mới.');
        return;
      }

      await onCreated(
        data.warningMessage ||
          `Đã tạo ${type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'} thành công.`
      );
      onClose();
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/40 p-4 backdrop-blur-[1px]">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#F5DDE5] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#E87AA4]">
              Tạo nhanh lịch đăng
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#2D2328]">
              Gán nội dung vào khung giờ vàng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng modal"
            className="rounded-xl p-1.5 text-[#7A636E] hover:bg-[#FCEAF0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e)} className="mt-4 space-y-4">
          {/* Chọn loại: Post hoặc Story */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#2D2328]">
              Loại nội dung
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setType('post')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  type === 'post'
                    ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                    : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Bài viết (Post · tối đa 3/ngày)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('story');
                  setIsConflict(false);
                  setErrorMsg(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  type === 'story'
                    ? 'border-[#E87AA4] bg-[#FCEAF0] text-[#B83B6E]'
                    : 'border-[#F5DDE5] bg-[#FFF8FA] text-[#7A636E] hover:text-[#2D2328]'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>Tin (Story · không giới hạn)</span>
              </button>
            </div>
          </div>

          {/* Cảnh báo sớm khi chạm ngưỡng 3 Post/ngày */}
          {localQuotaReached || isConflict ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-2">
                  <p className="font-semibold">
                    {errorMsg ||
                      `Ngày ${scheduledDate} đã đủ ${currentDatePostCount}/${MAX_DAILY_POSTS} Bài viết (Post).`}
                  </p>
                  <p className="text-amber-800">
                    Theo quy định Fanpage BDU, bạn có thể chuyển sang đăng Tin (Story) hoặc lưu ở
                    trạng thái Ý tưởng (nháp) để dời ngày sau.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setType('story');
                        setIsConflict(false);
                        setErrorMsg(null);
                      }}
                      className="rounded-lg bg-white px-2.5 py-1.5 font-semibold text-[#B83B6E] ring-1 ring-amber-300 hover:bg-[#FCEAF0]"
                    >
                      Chuyển sang Tin (Story)
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={(e) => {
                        setStatus('idea');
                        handleSubmit(e, 'idea');
                      }}
                      className="rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      Lưu nháp Ý tưởng (idea)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          ) : null}

          {/* Tiêu đề */}
          <div>
            <label htmlFor="qc-title" className="mb-1 block text-xs font-semibold text-[#2D2328]">
              Tiêu đề bài viết / Tin <span className="text-[#E87AA4]">*</span>
            </label>
            <input
              id="qc-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thông báo tuyển sinh đợt 1 ngành CNTT — Khoa CNTT"
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2.5 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Ngày + Khung giờ vàng */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="qc-date" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Ngày dự kiến đăng
              </label>
              <input
                id="qc-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  setScheduledDate(e.target.value);
                  setIsConflict(false);
                }}
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="qc-slot" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Khung giờ vàng
              </label>
              <select
                id="qc-slot"
                value={scheduledSlot}
                onChange={(e) => setScheduledSlot(e.target.value as GoldenSlot | '')}
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              >
                <option value="">Chưa gắn khung giờ</option>
                {GOLDEN_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Phương thức biên tập + Trạng thái */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="qc-method" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Phương thức biên tập
              </label>
              <select
                id="qc-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as ContentMethod)}
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              >
                <option value="event">{METHOD_LABELS.event}</option>
                <option value="faculty">{METHOD_LABELS.faculty}</option>
              </select>
            </div>

            <div>
              <label htmlFor="qc-status" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Trạng thái Kanban
              </label>
              <select
                id="qc-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ContentStatus)}
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              >
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Link nút Xem thêm (đặc biệt hữu ích cho Story) */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="qc-cta" className="text-xs font-semibold text-[#2D2328]">
                Link nút &ldquo;Xem thêm&rdquo; {type === 'story' ? '(khuyên dùng cho Story)' : '(tuỳ chọn)'}
              </label>
              <button
                type="button"
                onClick={() => setCtaUrl(BDU_ADMISSIONS_URL)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B83B6E] hover:underline"
              >
                <Link2 className="h-3 w-3" />
                <span>Dùng link Tuyển sinh BDU</span>
              </button>
            </div>
            <input
              id="qc-cta"
              type="url"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="https://tuyensinh.bdu.edu.vn hoặc link bài gốc Khoa"
              className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Đầu mối + Caption nhanh */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="qc-contact" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Đầu mối cung cấp thông tin (tuỳ chọn)
              </label>
              <input
                id="qc-contact"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="VD: Phòng CTSV, Đoàn Thanh niên, Khoa Kinh tế..."
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="qc-caption" className="mb-1 block text-xs font-semibold text-[#2D2328]">
                Ghi chú / Caption nháp (tuỳ chọn)
              </label>
              <textarea
                id="qc-caption"
                rows={3}
                value={captionFinal}
                onChange={(e) => setCaptionFinal(e.target.value)}
                placeholder="Ghi chú nhanh nội dung chính hoặc bản nháp caption..."
                className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3.5 py-2 text-sm text-[#2D2328] placeholder:text-[#A8929D] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#F5DDE5] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-4 py-2 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0] hover:text-[#2D2328]"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={submitting || localQuotaReached}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              <span>Lưu vào lịch</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
