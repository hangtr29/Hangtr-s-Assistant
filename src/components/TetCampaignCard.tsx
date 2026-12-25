'use client';

import { useState } from 'react';
import {
  Gift,
  ArrowRight,
  Eye,
  X,
  CheckCircle2,
  Calendar,
  Clock,
  User,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import type { Content } from '@/lib/db';
import {
  formatDateVietnamese,
  METHOD_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
} from '@/lib/bdu-rules';

interface TetCampaignCardProps {
  campaign: Content | null;
  onStatusUpdated: () => Promise<void> | void;
  onCreateFallback: () => void;
}

export function TetCampaignCard({
  campaign,
  onStatusUpdated,
  onCreateFallback,
}: TetCampaignCardProps) {
  const [updating, setUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  async function handleMoveToEditing() {
    if (!campaign || updating) return;
    setUpdating(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/contents/${campaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'editing' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể cập nhật trạng thái.');
        return;
      }
      await onStatusUpdated();
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật trạng thái.');
    } finally {
      setUpdating(false);
    }
  }

  if (!campaign) {
    return (
      <section className="rounded-3xl border border-[#F5DDE5] bg-gradient-to-r from-[#FCEAF0] via-[#FFF8FA] to-[#FFFFFF] p-5 shadow-soft">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E87AA4] text-white">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5DDE5]">
                Kế hoạch đặc biệt · Đợt 1/1
              </span>
              <h2 className="mt-1 text-base font-bold text-[#2D2328]">
                Chưa tìm thấy thẻ Kế hoạch Đợt 1/1: Lì xì đầu năm mới
              </h2>
              <p className="mt-0.5 text-xs text-[#7A636E]">
                Gợi ý từ JD: Hoạt động &ldquo;Lì xì cho các cô chú lao công, bảo vệ tại trường&rdquo;.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateFallback}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D96592]"
          >
            <span>Tạo thẻ Đợt 1/1</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    );
  }

  const alreadyEditingOrBeyond = campaign.status !== 'idea';

  return (
    <>
      <section className="rounded-3xl border border-[#F5DDE5] bg-gradient-to-r from-[#FCEAF0] via-[#FFF8FA] to-[#FFFFFF] p-5 shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E87AA4] text-white shadow-sm">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#B83B6E] ring-1 ring-[#F5DDE5]">
                  Chiến dịch ưu tiên · Đợt 1/1
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    STATUS_BADGE_CLASSES[campaign.status]
                  }`}
                >
                  {STATUS_LABELS[campaign.status]}
                </span>
              </div>

              <h2 className="mt-1.5 text-base font-bold text-[#2D2328] sm:text-lg">
                {campaign.title}
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-[#7A636E]">
                Gợi ý ưu tiên từ JD: <strong>&ldquo;Lì xì cho các cô chú lao công, bảo vệ tại trường&rdquo;</strong>
                {campaign.scheduled_date ? (
                  <>
                    {' '}
                    · Dự kiến đăng:{' '}
                    <span className="font-medium text-[#2D2328]">
                      {campaign.scheduled_date}
                      {campaign.scheduled_slot ? ` (${campaign.scheduled_slot})` : ''}
                    </span>
                  </>
                ) : null}
              </p>

              {errorMsg ? (
                <p className="mt-2 text-xs font-medium text-red-600">{errorMsg}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <button
              type="button"
              onClick={() => setDetailOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5DDE5] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#2D2328] transition hover:bg-[#FFF8FA]"
            >
              <Eye className="h-3.5 w-3.5 text-[#E87AA4]" />
              <span>Xem chi tiết</span>
            </button>

            {alreadyEditingOrBeyond ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5EBD5] bg-[#E9F8EF] px-3.5 py-2 text-xs font-semibold text-[#1E7A45]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Đã vào quy trình ({STATUS_LABELS[campaign.status]})</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleMoveToEditing}
                disabled={updating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D96592] disabled:opacity-60"
              >
                {updating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                <span>Chuyển sang Đang biên tập</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Modal chi tiết Kế hoạch Đợt 1/1 */}
      {detailOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2328]/40 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#F5DDE5] bg-[#FFFFFF] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#F5DDE5] pb-4">
              <div>
                <span className="inline-block rounded-full bg-[#FCEAF0] px-2.5 py-0.5 text-[11px] font-semibold text-[#B83B6E]">
                  Kế hoạch đặc biệt · Đợt 1/1
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#2D2328]">{campaign.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Đóng chi tiết"
                className="rounded-xl p-1.5 text-[#7A636E] hover:bg-[#FCEAF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    STATUS_BADGE_CLASSES[campaign.status]
                  }`}
                >
                  {STATUS_LABELS[campaign.status]}
                </span>
                <span className="rounded-full bg-[#FFF8FA] px-2.5 py-0.5 text-xs font-medium text-[#7A636E] ring-1 ring-[#F5DDE5]">
                  {campaign.type === 'story' ? 'Tin (Story)' : 'Bài viết (Post)'}
                </span>
                <span className="rounded-full bg-[#FFF8FA] px-2.5 py-0.5 text-xs font-medium text-[#7A636E] ring-1 ring-[#F5DDE5]">
                  {METHOD_LABELS[campaign.method]}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3.5 text-xs text-[#7A636E] sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#E87AA4]" />
                  <span>
                    Ngày đăng:{' '}
                    <strong className="text-[#2D2328]">
                      {campaign.scheduled_date
                        ? formatDateVietnamese(campaign.scheduled_date)
                        : 'Chưa ấn định'}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
                  <span>
                    Khung giờ:{' '}
                    <strong className="text-[#2D2328]">
                      {campaign.scheduled_slot ?? 'Chưa chọn'}
                    </strong>
                  </span>
                </div>
                {campaign.contact_person ? (
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <User className="h-3.5 w-3.5 text-[#E87AA4]" />
                    <span>
                      Đầu mối: <strong className="text-[#2D2328]">{campaign.contact_person}</strong>
                    </span>
                  </div>
                ) : null}
              </div>

              {campaign.caption_final ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A636E]">
                    Caption hiện tại
                  </p>
                  <p className="mt-1 whitespace-pre-wrap rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328]">
                    {campaign.caption_final}
                  </p>
                </div>
              ) : null}

              {campaign.poster_brief ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A636E]">
                    Brief thiết kế / Ghi chú
                  </p>
                  <p className="mt-1 whitespace-pre-wrap rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328]">
                    {campaign.poster_brief}
                  </p>
                </div>
              ) : null}

              {campaign.source_text ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A636E]">
                    Thông tin nguồn / Ghi chú JD
                  </p>
                  <p className="mt-1 whitespace-pre-wrap rounded-2xl border border-[#F5DDE5] bg-[#FFF8FA] p-3 text-xs leading-relaxed text-[#2D2328]">
                    {campaign.source_text}
                  </p>
                </div>
              ) : null}

              {campaign.cta_url ? (
                <a
                  href={campaign.cta_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B83B6E] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{campaign.cta_url}</span>
                </a>
              ) : null}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#F5DDE5] pt-4">
              {!alreadyEditingOrBeyond ? (
                <button
                  type="button"
                  onClick={async () => {
                    await handleMoveToEditing();
                    setDetailOpen(false);
                  }}
                  disabled={updating}
                  className="rounded-xl bg-[#E87AA4] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D96592] disabled:opacity-60"
                >
                  Chuyển sang Đang biên tập
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA] px-4 py-2 text-xs font-semibold text-[#2D2328] hover:bg-[#FCEAF0]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
