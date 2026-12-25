'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  ExternalLink,
  FileText,
  FolderPlus,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type { Content, GoldenSlot } from '@/lib/db';
import {
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type GoldenSlotSummary,
} from '@/lib/bdu-rules';

interface GoldenSlotsGridProps {
  slots: GoldenSlotSummary[];
  availableItems?: Content[];
  onAssignSlot: (slot: GoldenSlot) => void;
  onQuickAssignExisting?: (item: Content, slot: GoldenSlot) => Promise<void> | void;
}

export function GoldenSlotsGrid({
  slots,
  availableItems = [],
  onAssignSlot,
  onQuickAssignExisting,
}: GoldenSlotsGridProps) {
  const [pickingSlot, setPickingSlot] = useState<GoldenSlot | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  async function handlePickExisting(item: Content, slot: GoldenSlot) {
    if (!onQuickAssignExisting || assigningId) return;
    setAssigningId(String(item.id));
    try {
      await onQuickAssignExisting(item, slot);
      setPickingSlot(null);
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#2D2328]">4 Khung giờ vàng</h2>
        <span className="text-xs text-[#7A636E]">
          Gán nhanh bài từ hàng chờ hoặc tạo mới ngay tại khung giờ
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {slots.map((slotData) => {
          const isPickingHere = pickingSlot === slotData.slot;

          return (
            <div
              key={slotData.slot}
              className="flex flex-col justify-between rounded-2xl border border-[#F5DDE5] bg-[#FFFFFF] p-4 shadow-soft transition hover:border-[#E87AA4]/60"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-[#FCEAF0] px-2.5 py-1 text-sm font-bold text-[#B83B6E]">
                    <Clock className="h-3.5 w-3.5 text-[#E87AA4]" />
                    {slotData.slot}
                  </span>

                  {!slotData.isEmpty ? (
                    <span className="rounded-full bg-[#E9F8EF] px-2 py-0.5 text-[11px] font-medium text-[#1E7A45] ring-1 ring-[#C5EBD5]">
                      {slotData.items.length} bài
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#A8929D]">Còn trống</span>
                  )}
                </div>

                {!slotData.isEmpty ? (
                  <div className="mb-3 space-y-2">
                    {slotData.items.map((item) => {
                      const isStory = item.type === 'story';
                      return (
                        <article
                          key={String(item.id)}
                          className="rounded-xl border border-[#F5DDE5] bg-[#FFF8FA]/80 p-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isStory
                                    ? 'bg-[#FCEAF0] text-[#B83B6E]'
                                    : 'bg-[#2D2328] text-white'
                                }`}
                              >
                                {isStory ? (
                                  <Sparkles className="h-2.5 w-2.5" />
                                ) : (
                                  <FileText className="h-2.5 w-2.5" />
                                )}
                                {isStory ? 'Story' : 'Post'}
                              </span>

                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                                  STATUS_BADGE_CLASSES[item.status]
                                }`}
                              >
                                {STATUS_LABELS[item.status]}
                              </span>
                            </div>

                            {item.status !== 'published' ? (
                              <Link
                                href={`/ai-studio?id=${encodeURIComponent(String(item.id))}`}
                                title="Mở trong AI Studio"
                                className="text-[10px] font-semibold text-[#B83B6E] hover:underline"
                              >
                                Sửa AI
                              </Link>
                            ) : null}
                          </div>

                          <h3 className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-[#2D2328]">
                            {item.title}
                          </h3>

                          {item.cta_url ? (
                            <a
                              href={item.cta_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-[#B83B6E] hover:underline"
                            >
                              <span>Xem thêm</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                ) : null}

                {/* Danh sách chọn nhanh bài đang editing/design/idea để gán vào khung giờ này */}
                {isPickingHere ? (
                  <div className="mb-3 rounded-xl border border-[#F5C6D7] bg-[#FFF8FA] p-2.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#B83B6E]">
                        Chọn bài gán vào {slotData.slot}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPickingSlot(null)}
                        className="rounded p-0.5 text-[#7A636E] hover:bg-[#FCEAF0]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    {availableItems.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[#7A636E]">
                        Chưa có bài chờ (Ý tưởng / Biên tập / Thiết kế).
                      </p>
                    ) : (
                      <div className="max-h-40 space-y-1.5 overflow-y-auto">
                        {availableItems.slice(0, 8).map((item) => {
                          const isBusy = assigningId === String(item.id);
                          return (
                            <button
                              key={String(item.id)}
                              type="button"
                              disabled={Boolean(assigningId)}
                              onClick={() => handlePickExisting(item, slotData.slot)}
                              className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#F5DDE5] bg-white px-2 py-1.5 text-left text-[11px] transition hover:border-[#E87AA4] hover:bg-[#FCEAF0]/40 disabled:opacity-50"
                            >
                              <span className="line-clamp-1 font-medium text-[#2D2328]">
                                {item.title}
                              </span>
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#E87AA4]" />
                              ) : (
                                <span className="shrink-0 rounded bg-[#FCEAF0] px-1.5 py-0.5 text-[10px] font-semibold text-[#B83B6E]">
                                  Gán
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {onQuickAssignExisting ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPickingSlot((prev) => (prev === slotData.slot ? null : slotData.slot))
                    }
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                      isPickingHere
                        ? 'border-[#E87AA4] bg-[#E87AA4] text-white'
                        : 'border-[#F5C6D7] bg-[#FCEAF0]/70 text-[#B83B6E] hover:bg-[#FCEAF0]'
                    }`}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Gán bài có sẵn</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => onAssignSlot(slotData.slot)}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl border border-dashed border-[#F5DDE5] bg-[#FFF8FA] px-2 py-2 text-[11px] font-semibold text-[#7A636E] transition hover:border-[#E87AA4] hover:bg-[#FCEAF0] hover:text-[#B83B6E] ${
                    !onQuickAssignExisting ? 'col-span-2' : ''
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tạo mới</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
