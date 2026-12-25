'use client';

import { useState } from 'react';
import {
  Gift,
  Pencil,
  X,
  Calendar,
  Clock,
  Loader2,
  Plus,
} from 'lucide-react';
import type { Content, ContentStatus, GoldenSlot } from '@/lib/db';
import {
  GOLDEN_SLOTS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
} from '@/lib/bdu-rules';

interface TetCampaignCardProps {
  campaign: Content | null;
  onStatusUpdated: (msg?: string) => Promise<void> | void;
  onCreateFallback: () => void;
}

export function TetCampaignCard({
  campaign,
  onStatusUpdated,
  onCreateFallback,
}: TetCampaignCardProps) {
  const [updating, setUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<ContentStatus>('idea');
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState<GoldenSlot | ''>('');
  const [editNotes, setEditNotes] = useState('');

  function openEditModal() {
    if (!campaign) return;
    setEditTitle(campaign.title);
    setEditStatus(campaign.status);
    setEditDate(campaign.scheduled_date ?? '');
    setEditSlot(campaign.scheduled_slot ?? '');
    setEditNotes(campaign.caption_final ?? campaign.source_text ?? '');
    setErrorMsg(null);
    setEditOpen(true);
  }

  async function handleQuickStatus(nextStatus: ContentStatus) {
    if (!campaign || updating) return;
    setUpdating(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${campaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể cập nhật trạng thái.');
        return;
      }
      await onStatusUpdated(`Đã chuyển sang "${STATUS_LABELS[nextStatus]}".`);
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật.');
    } finally {
      setUpdating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!campaign || updating) return;
    setUpdating(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${campaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim() || campaign.title,
          status: editStatus,
          scheduled_date: editDate || null,
          scheduled_slot: editSlot || null,
          caption_final: editNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu thay đổi.');
        return;
      }
      setEditOpen(false);
      await onStatusUpdated('Đã cập nhật Kế hoạch Đợt 1/1.');
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu.');
    } finally {
      setUpdating(false);
    }
  }

  if (!campaign) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5DDE5] bg-[#FCEAF0]/45 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E87AA4] text-white">
            <Gift className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#2D2328]">
            Kế hoạch Đợt 1/1: Lì xì đầu năm mới
          </span>
        </div>
        <button
          type="button"
          onClick={onCreateFallback}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E87AA4] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D96592]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tạo thẻ</span>
        </button>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-2xl border border-[#F5DDE5] bg-gradient-to-r from-[#FCEAF0]/70 via-[#FFF8FA] to-[#FFFFFF] px-4 py-3.5 shadow-soft">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E87AA4] text-white">
              <Gift className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#2D2328] sm:text-base">
                {campaign.title}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#7A636E]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#E87AA4]" />
                  {campaign.scheduled_date ?? 'Chưa ấn định ngày'}
                </span>
                {campaign.scheduled_slot ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
                    {campaign.scheduled_slot}
                  </span>
                ) : null}
              </div>
              {errorMsg ? (
                <p className="mt-1 text-xs font-medium text-red-600">{errorMsg}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <select
              aria-label="Cập nhật trạng thái Đợt 1/1"
              value={campaign.status}
              disabled={updating}
              onChange={(e) => handleQuickStatus(e.target.value as ContentStatus)}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                STATUS_BADGE_CLASSES[campaign.status]
              }`}
            >
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#2D2328] transition hover:bg-[#FCEAF0]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#E87AA4]" />
              <span>Sửa</span>
            </button>
          </div>
        </div>
      </section>

      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F5DDE5] pb-3">
              <h3 className="text-base font-bold text-[#2D2328]">Cập nhật Kế hoạch Đợt 1/1</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Đóng"
                className="rounded-xl p-1.5 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
              {errorMsg ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </p>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2D2328]">Tiêu đề</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                    Ngày dự kiến
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                    Khung giờ
                  </label>
                  <select
                    value={editSlot}
                    onChange={(e) => setEditSlot(e.target.value as GoldenSlot | '')}
                    className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  >
                    <option value="">Chưa chọn</option>
                    {GOLDEN_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                    Trạng thái
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ContentStatus)}
                    className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-xs text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                  >
                    {STATUS_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2D2328]">
                  Nội dung / Ghi chú
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-3 py-2 text-sm text-[#2D2328] focus:border-[#E87AA4] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-4 py-2 text-xs font-semibold text-[#7A636E] hover:bg-[#FCEAF0]"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D96592] disabled:opacity-60"
                >
                  {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>Lưu</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
